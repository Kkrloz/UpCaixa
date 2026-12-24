const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

// Mock do Prisma antes de carregar a rota: o teste não precisa de banco.
const dbPath = require.resolve('../src/db');
const item = { id: 5, nome: 'X-Burger', preco: '20.00' };
let ultimaConsultaIds = null;
let ultimaCriacao = null;
let criacoes = 0;

require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    item: {
      findMany: async ({ where }) => {
        ultimaConsultaIds = where.id.in;
        return where.id.in.includes(item.id) ? [item] : [];
      }
    },
    venda: {
      create: async ({ data }) => {
        criacoes += 1;
        ultimaCriacao = data;
        const itens = data.itens.create.map((linha, idx) => ({ id: idx + 1, ...linha }));
        return { id: criacoes, total: data.total, formaPagamento: data.formaPagamento, itens };
      }
    }
  }
};

const router = require('../src/routes/vendas');

let server;
let baseUrl;

test.before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/vendas', router);
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => res.status(500).json({ erro: err.message }));
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => new Promise((resolve) => server.close(resolve)));

test('POST /api/vendas soma produtos avulsos com itens da tabela e calcula o total no servidor', async () => {
  ultimaConsultaIds = null;
  ultimaCriacao = null;
  const res = await fetch(`${baseUrl}/api/vendas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      formaPagamento: 'PIX',
      itens: [
        { itemId: 5, qtd: 2, observacao: 'sem cebola' },
        { itemId: 0, nome: '  Bolo   de milho ', preco: '12,50', qtd: 2, observacao: 'mesa 4' },
        { itemId: 0, nome: 'Refrigerante', preco: 7, qtd: 1 }
      ]
    })
  });
  assert.equal(res.status, 200);
  const venda = await res.json();
  assert.equal(venda.total, '72.00');
  assert.equal(ultimaCriacao.total, '72.00');
  assert.deepEqual(ultimaConsultaIds, [5], 'itemId 0 não deve ser buscado na tabela de preços');
  assert.equal(ultimaCriacao.itens.create.length, 3);
  assert.deepEqual(ultimaCriacao.itens.create[1], {
    itemId: 0,
    itemNome: 'Bolo de milho',
    itemPreco: 12.5,
    qtd: 2,
    observacao: 'mesa 4'
  });
  assert.deepEqual(ultimaCriacao.itens.create[2], {
    itemId: 0,
    itemNome: 'Refrigerante',
    itemPreco: 7,
    qtd: 1,
    observacao: null
  });
});

test('POST /api/vendas rejeita produto avulso sem nome ou com valor inválido', async () => {
  const antes = criacoes;
  for (const avulso of [
    { itemId: 0, preco: 10, qtd: 1 },
    { itemId: 0, nome: '   ', preco: 10, qtd: 1 },
    { itemId: 0, nome: 'Bolo', preco: 0, qtd: 1 },
    { itemId: 0, nome: 'Bolo', preco: 1000000, qtd: 1 },
    { itemId: 0, nome: 'x'.repeat(61), preco: 10, qtd: 1 }
  ]) {
    const res = await fetch(`${baseUrl}/api/vendas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formaPagamento: 'Dinheiro', itens: [avulso] })
    });
    assert.equal(res.status, 400, JSON.stringify(avulso));
    const body = await res.json();
    assert.ok(body.erro);
  }
  assert.equal(criacoes, antes, 'nenhuma venda inválida deve ser gravada');
});
