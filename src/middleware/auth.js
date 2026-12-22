const crypto = require('crypto');

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function gerarTokenCsrf() {
  return crypto.randomBytes(32).toString('hex');
}

function estaAutenticado(req) {
  return Boolean(req.session && req.session.autenticado === true);
}

function validarCsrf(req) {
  if (!req.session || !req.session.csrf) return false;
  const header = req.get ? req.get('x-csrf-token') : null;
  const body = req.body && typeof req.body._csrf === 'string' ? req.body._csrf : null;
  const enviado = header || body;
  if (!enviado) return false;
  return timingSafeEqualStr(String(enviado), String(req.session.csrf));
}

function redirectSeguro(valor) {
  if (typeof valor !== 'string') return '/';
  const v = valor.trim();
  if (!v.startsWith('/')) return '/';
  if (v.startsWith('//') || v.startsWith('/\\')) return '/';
  // Rejeita caracteres de controle e quebras de linha.
  if (/[\u0000-\u001f\u007f]/.test(v)) return '/';
  return v;
}

function ensureCsrf(req, res, next) {
  if (req.session) {
    if (!req.session.csrf) {
      req.session.csrf = gerarTokenCsrf();
    }
    res.locals.csrfToken = req.session.csrf;
  } else {
    res.locals.csrfToken = '';
  }
  next();
}

function requireAuth(req, res, next) {
  if (estaAutenticado(req)) return next();
  const destino = req.originalUrl && req.originalUrl !== '/' ? req.originalUrl : '';
  res.redirect('/login' + (destino ? '?redirect=' + encodeURIComponent(destino) : ''));
}

function apiGuard(req, res, next) {
  if (!estaAutenticado(req)) {
    return res.status(401).json({ erro: 'Não autenticado.' });
  }
  const metodo = req.method.toUpperCase();
  if (metodo !== 'GET' && metodo !== 'HEAD' && metodo !== 'OPTIONS') {
    if (!validarCsrf(req)) {
      return res.status(403).json({
        erro: 'Sessão expirada. Recarregue a página e tente novamente.'
      });
    }
  }
  next();
}

module.exports = {
  timingSafeEqualStr,
  gerarTokenCsrf,
  estaAutenticado,
  validarCsrf,
  redirectSeguro,
  ensureCsrf,
  requireAuth,
  apiGuard
};
