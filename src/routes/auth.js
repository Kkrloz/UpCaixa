const { Router } = require('express');
const {
  timingSafeEqualStr,
  gerarTokenCsrf,
  estaAutenticado,
  validarCsrf,
  redirectSeguro
} = require('../middleware/auth');
const { loginEmail, loginSenha, normalizarEmail } = require('../lib/config');

const router = Router();

const JANELA_MS = 15 * 60 * 1000;
const MAX_FALHAS = 10;
const tentativas = new Map();

function ipDe(req) {
  return req.ip || (req.socket && req.socket.remoteAddress) || 'desconhecido';
}

function estadoRateLimit(ip) {
  const agora = Date.now();
  const registro = tentativas.get(ip);
  if (!registro) return { bloqueado: false, falhas: 0 };
  // Descarta falhas fora da janela.
  registro.falhas = registro.falhas.filter((t) => agora - t < JANELA_MS);
  if (registro.falhas.length === 0) {
    tentativas.delete(ip);
    return { bloqueado: false, falhas: 0 };
  }
  const bloqueadoAte = registro.bloqueadoAte || 0;
  if (bloqueadoAte > agora) {
    return {
      bloqueado: true,
      falhas: registro.falhas.length,
      segundos: Math.ceil((bloqueadoAte - agora) / 1000)
    };
  }
  return { bloqueado: false, falhas: registro.falhas.length };
}

function registrarFalha(ip) {
  const agora = Date.now();
  const registro = tentativas.get(ip) || { falhas: [], bloqueadoAte: 0 };
  registro.falhas = registro.falhas.filter((t) => agora - t < JANELA_MS);
  registro.falhas.push(agora);
  if (registro.falhas.length >= MAX_FALHAS) {
    registro.bloqueadoAte = agora + JANELA_MS;
  }
  tentativas.set(ip, registro);
  // Limpeza simples para não crescer indefinidamente.
  if (tentativas.size > 5000) {
    const limite = agora - JANELA_MS;
    for (const [chave, valor] of tentativas) {
      const ultima = valor.falhas[valor.falhas.length - 1] || 0;
      if (ultima < limite && (valor.bloqueadoAte || 0) < agora) tentativas.delete(chave);
    }
  }
}

function limparFalhas(ip) {
  tentativas.delete(ip);
}

function renderLogin(req, res, status, dados) {
  res.status(status).render('login', {
    erro: dados.erro || null,
    info: dados.info || null,
    redirect: dados.redirect || '/',
    lembrar: Boolean(dados.lembrar),
    email: dados.email || '',
    restaurante: res.locals.restaurante
  });
}

router.get('/login', (req, res) => {
  const destino = redirectSeguro(req.query.redirect);
  if (estaAutenticado(req)) return res.redirect(destino);
  const info = req.query.logout === '1' ? 'Você saiu com segurança.' : null;
  renderLogin(req, res, 200, { info, redirect: destino, lembrar: false, email: '' });
});

router.post('/login', (req, res) => {
  const body = req.body || {};
  const destino = redirectSeguro(body.redirect);
  const lembrar = body.lembrar === '1' || body.lembrar === 'on' || body.lembrar === true;
  const ip = ipDe(req);
  const emailInformado = normalizarEmail(body.email);

  if (!validarCsrf(req)) {
    return renderLogin(req, res, 403, {
      erro: 'Sessão expirada. Recarregue a página e tente novamente.',
      redirect: destino,
      lembrar,
      email: emailInformado
    });
  }

  const limite = estadoRateLimit(ip);
  if (limite.bloqueado) {
    const minutos = Math.max(1, Math.ceil((limite.segundos || 60) / 60));
    return renderLogin(req, res, 429, {
      erro: `Muitas tentativas de login. Tente novamente em ${minutos} minuto(s).`,
      redirect: destino,
      lembrar,
      email: emailInformado
    });
  }

  const emailCorreto = loginEmail();
  const senhaCorreta = loginSenha();
  if (!emailCorreto || !senhaCorreta) {
    console.error('LOGIN_EMAIL/LOGIN_SENHA não configurados.');
    return renderLogin(req, res, 500, {
      erro: 'Erro de configuração do servidor. Tente novamente mais tarde.',
      redirect: destino,
      lembrar,
      email: emailInformado
    });
  }

  const senhaInformada = typeof body.senha === 'string' ? body.senha : '';
  // As duas comparações são sempre executadas para não revelar qual campo falhou pelo tempo de resposta.
  const emailOk = timingSafeEqualStr(emailInformado, emailCorreto);
  const senhaOk = timingSafeEqualStr(senhaInformada, senhaCorreta);
  if (!(emailOk && senhaOk)) {
    registrarFalha(ip);
    return renderLogin(req, res, 401, {
      erro: 'E-mail ou senha incorretos. Confira e tente novamente.',
      redirect: destino,
      lembrar,
      email: emailInformado
    });
  }

  limparFalhas(ip);
  req.session.autenticado = true;
  req.session.csrf = gerarTokenCsrf();
  req.sessionOptions.maxAge = lembrar ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  // O cookie-session grava o cookie assinado ao final da resposta.
  return res.redirect(destino);
});

router.post('/logout', (req, res) => {
  if (!validarCsrf(req)) {
    return renderLogin(req, res, 403, {
      erro: 'Sessão expirada. Recarregue a página e tente novamente.',
      redirect: '/',
      lembrar: false
    });
  }
  req.session = null;
  res.redirect('/login?logout=1');
});

router.get('/logout', (req, res) => {
  res.redirect('/');
});

module.exports = router;
