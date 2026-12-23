const test = require('node:test');
const assert = require('node:assert/strict');
const { gerarHashSenha, verificarSenha } = require('../src/lib/senha');

test('gerarHashSenha cria hash scrypt com sal aleatório e não guarda a senha pura', () => {
  const h1 = gerarHashSenha('250875');
  const h2 = gerarHashSenha('250875');
  assert.match(h1, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.notEqual(h1, h2, 'o sal deve mudar o hash da mesma senha');
  assert.ok(!h1.includes('250875'));
});

test('verificarSenha aceita a senha certa e rejeita a errada', () => {
  const hash = gerarHashSenha('250875');
  assert.equal(verificarSenha('250875', hash), true);
  assert.equal(verificarSenha('250876', hash), false);
  assert.equal(verificarSenha('', hash), false);
  assert.equal(verificarSenha('250875 ', hash), false);
});

test('verificarSenha rejeita hash malformado sem lançar erro', () => {
  assert.equal(verificarSenha('250875', ''), false);
  assert.equal(verificarSenha('250875', 'texto-qualquer'), false);
  assert.equal(verificarSenha('250875', 'scrypt$xyz$abc'), false);
  assert.equal(verificarSenha('250875', 'md5$00$00'), false);
  assert.equal(verificarSenha('250875', null), false);
  assert.equal(verificarSenha(null, gerarHashSenha('250875')), false);
});

test('gerarHashSenha rejeita senha vazia ou inválida', () => {
  assert.throws(() => gerarHashSenha(''));
  assert.throws(() => gerarHashSenha(null));
});
