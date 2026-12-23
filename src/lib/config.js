const RESTAURANTE_PADRAO = 'Self Service Regional';
const TIMEZONE_PADRAO = 'America/Fortaleza';
const LOGIN_EMAIL_PADRAO = 'admin@restaurante.com';

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function restauranteNome() {
  const nome = (process.env.RESTAURANTE_NOME || '').trim();
  return nome || RESTAURANTE_PADRAO;
}

function timezone() {
  const tz = (process.env.TIMEZONE || '').trim();
  return tz || TIMEZONE_PADRAO;
}

function normalizarEmail(valor) {
  return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

function loginEmail() {
  const email = normalizarEmail(process.env.LOGIN_EMAIL);
  return email || LOGIN_EMAIL_PADRAO;
}

function loginEmailConfigurado() {
  return normalizarEmail(process.env.LOGIN_EMAIL) !== '';
}

function loginSenha() {
  // LOGIN_SENHA é a variável oficial; SENHA_CAIXA é aceita como fallback legado.
  return process.env.LOGIN_SENHA || process.env.SENHA_CAIXA || '';
}

function loginSenhas() {
  // Aceita qualquer senha configurada (nova ou legada), sem valores vazios nem repetidos.
  const senhas = [process.env.LOGIN_SENHA, process.env.SENHA_CAIXA]
    .filter((valor) => typeof valor === 'string' && valor !== '');
  return Array.from(new Set(senhas));
}

function sessionSecret() {
  const segredo = (process.env.SESSION_SECRET || '').trim();
  if (!segredo) {
    if (isProduction()) {
      throw new Error('SESSION_SECRET é obrigatório em produção.');
    }
    // Em desenvolvimento/teste usa um segredo local estável (não usar em produção).
    return 'upcaixa-dev-secret-nao-usar-em-producao';
  }
  return segredo;
}

module.exports = {
  RESTAURANTE_PADRAO,
  TIMEZONE_PADRAO,
  LOGIN_EMAIL_PADRAO,
  isProduction,
  restauranteNome,
  timezone,
  normalizarEmail,
  loginEmail,
  loginEmailConfigurado,
  loginSenha,
  loginSenhas,
  sessionSecret
};
