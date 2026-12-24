const test = require('node:test');
const assert = require('node:assert/strict');

const { NOME_AVULSO_MAX, ehLinhaAvulsa, normalizarLinhaAvulsa } = require('../src/lib/vendas');

test('ehLinhaAvulsa reconhece itemId 0 (produto avulso)', () => {
  assert.equal(ehLinhaAvulsa({ itemId: 0 }), true);
  assert.equal(ehLinhaAvulsa({ itemId: '0' }), true);
  assert.equal(ehLinhaAvulsa({ itemId: 5 }), false);
  assert.equal(ehLinhaAvulsa(null), false);
  assert.equal(ehLinhaAvulsa(undefined), false);
});

test('normalizarLinhaAvulsa aceita nome e valor com vírgula e ponto', () => {
  assert.deepEqual(normalizarLinhaAvulsa({ nome: 'Refrigerante', preco: '12,50', qtd: 1 }), {
    ok: true,
    linha: { itemId: 0, itemNome: 'Refrigerante', itemPreco: 12.5, qtd: 1, observacao: null }
  });
  assert.equal(normalizarLinhaAvulsa({ nome: 'Cesta', preco: '1.234,56', qtd: 2 }).linha.itemPreco, 1234.56);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 30, qtd: '3' }).linha.qtd, 3);
});

test('normalizarLinhaAvulsa limpa o nome e mantém a observação', () => {
  const r = normalizarLinhaAvulsa({ nome: '  Bolo   de   milho  ', preco: 10, qtd: 1, observacao: '  mesa 4 ' });
  assert.equal(r.ok, true);
  assert.equal(r.linha.itemNome, 'Bolo de milho');
  assert.equal(r.linha.observacao, 'mesa 4');
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 10, qtd: 1, observacao: '   ' }).linha.observacao, null);
});

test('normalizarLinhaAvulsa rejeita nome ausente, vazio, inválido ou longo', () => {
  assert.equal(normalizarLinhaAvulsa({ preco: 10, qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: '', preco: 10, qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: '   ', preco: 10, qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 123, preco: 10, qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'x'.repeat(NOME_AVULSO_MAX + 1), preco: 10, qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'x'.repeat(NOME_AVULSO_MAX), preco: 10, qtd: 1 }).ok, true);
});

test('normalizarLinhaAvulsa rejeita valor e quantidade inválidos', () => {
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: '', qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 'abc', qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 0, qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 1000000, qtd: 1 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 10, qtd: 0 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 10, qtd: 2.5 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 10, qtd: 1000 }).ok, false);
  assert.equal(normalizarLinhaAvulsa({ nome: 'Bolo', preco: 10, qtd: 1, observacao: 'x'.repeat(101) }).ok, false);
});
