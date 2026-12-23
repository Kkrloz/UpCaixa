const test = require('node:test');
const assert = require('node:assert/strict');
const {
  LOGIN_EMAIL_PADRAO,
  normalizarEmail,
  loginEmail,
  loginEmailConfigurado,
  loginSenha,
  loginSenhas
} = require('../src/lib/config');

function comEnv(nome, valor, fn) {
  const anterior = process.env[nome];
  const tinha = Object.prototype.hasOwnProperty.call(process.env, nome);
  try {
    if (valor === undefined) delete process.env[nome];
    else process.env[nome] = valor;
    return fn();
  } finally {
    if (tinha) process.env[nome] = anterior;
    else delete process.env[nome];
  }
}

test('normalizarEmail remove espaços e converte para minúsculas', () => {
  assert.equal(normalizarEmail('  Admin@Restaurante.COM '), 'admin@restaurante.com');
  assert.equal(normalizarEmail(''), '');
  assert.equal(normalizarEmail(null), '');
  assert.equal(normalizarEmail(123), '');
});

test('loginEmail usa admin@restaurante.com por padrão e aceita LOGIN_EMAIL', () => {
  assert.equal(LOGIN_EMAIL_PADRAO, 'admin@restaurante.com');
  comEnv('LOGIN_EMAIL', undefined, () => {
    assert.equal(loginEmail(), 'admin@restaurante.com');
  });
  comEnv('LOGIN_EMAIL', '  Atendimento@Restaurante.COM  ', () => {
    assert.equal(loginEmail(), 'atendimento@restaurante.com');
  });
});

test('loginSenha prioriza LOGIN_SENHA e aceita SENHA_CAIXA como fallback legado', () => {
  comEnv('LOGIN_SENHA', undefined, () => {
    comEnv('SENHA_CAIXA', undefined, () => assert.equal(loginSenha(), ''));
    comEnv('SENHA_CAIXA', 'senha-antiga', () => assert.equal(loginSenha(), 'senha-antiga'));
  });
  comEnv('LOGIN_SENHA', 'nova-senha', () => {
    comEnv('SENHA_CAIXA', 'senha-antiga', () => assert.equal(loginSenha(), 'nova-senha'));
  });
});

test('loginSenhas aceita qualquer senha configurada, sem vazios nem repetidos', () => {
  comEnv('LOGIN_SENHA', undefined, () => {
    comEnv('SENHA_CAIXA', undefined, () => assert.deepEqual(loginSenhas(), []));
    comEnv('SENHA_CAIXA', 'senha-antiga', () => assert.deepEqual(loginSenhas(), ['senha-antiga']));
  });
  comEnv('LOGIN_SENHA', 'nova-senha', () => {
    comEnv('SENHA_CAIXA', 'senha-antiga', () => assert.deepEqual(loginSenhas(), ['nova-senha', 'senha-antiga']));
  });
  comEnv('LOGIN_SENHA', '', () => {
    comEnv('SENHA_CAIXA', 'mesma', () => assert.deepEqual(loginSenhas(), ['mesma']));
  });
  comEnv('LOGIN_SENHA', 'mesma', () => {
    comEnv('SENHA_CAIXA', 'mesma', () => assert.deepEqual(loginSenhas(), ['mesma']));
  });
});

test('loginEmailConfigurado só exige e-mail quando LOGIN_EMAIL está definido', () => {
  comEnv('LOGIN_EMAIL', undefined, () => assert.equal(loginEmailConfigurado(), false));
  comEnv('LOGIN_EMAIL', '   ', () => assert.equal(loginEmailConfigurado(), false));
  comEnv('LOGIN_EMAIL', 'admin@restaurante.com', () => assert.equal(loginEmailConfigurado(), true));
});
