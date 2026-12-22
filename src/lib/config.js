const RESTAURANTE_PADRAO = 'Self Service Regional';
const TIMEZONE_PADRAO = 'America/Fortaleza';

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
  isProduction,
  restauranteNome,
  timezone,
  sessionSecret
};
