const test = require('node:test');
const assert = require('node:assert/strict');

const { montarRelatorio, montarRelatorioLegado } = require('../src/lib/relatorio');

const TZ = 'America/Fortaleza';

function venda(id, total, forma, criadoEm, itens) {
  return { id, total, formaPagamento: forma, criadoEm: new Date(criadoEm), itens };
}

function item(id, itemId, nome, preco, qtd, observacao = null) {
  return { id, itemId, itemNome: nome, itemPreco: preco, qtd, observacao };
}

function saida(id, descricao, categoria, valor, data, forma, criadoEm) {
  return {
    id,
    descricao,
    categoria,
    valor,
    data: new Date(`${data}T00:00:00.000Z`),
    formaPagamento: forma,
    observacao: null,
    criadoEm: new Date(criadoEm)
  };
}

const vendasDia = [
  // 21:30 no horário de Fortaleza do dia 22 — não pode cair no dia 23.
  venda(1, '50.00', 'Dinheiro', '2026-12-23T00:30:00.000Z', [
    item(11, 1, 'Hambúrguer', '20.00', 2),
    item(12, 2, 'Suco', '10.00', 1)
  ]),
  venda(2, '30.00', 'PIX', '2026-12-22T15:00:00.000Z', [
    item(13, 1, 'Hambúrguer', '20.00', 1),
    item(14, 2, 'Suco', '10.00', 1)
  ]),
  venda(3, 20, 'Crédito', '2026-12-22T18:00:00.000Z', [item(15, 1, 'Hambúrguer', 20, 1)])
];

const saidasDia = [
  saida(1, 'Compra de hortifruti', 'Insumos', '40.00', '2026-12-22', 'Dinheiro', '2026-12-22T14:00:00.000Z'),
  saida(2, 'Recarga de gás', 'Gás', '20.00', '2026-12-22', 'PIX', '2026-12-22T16:00:00.000Z')
];

test('fechamento de dia único calcula resumo, formas, saídas e dinheiro esperado', () => {
  const rel = montarRelatorio({
    vendas: vendasDia,
    saidas: saidasDia,
    inicio: '2026-12-22',
    fim: '2026-12-22',
    timezone: TZ,
    geradoEm: new Date('2026-12-22T20:15:00.000Z')
  });

  assert.equal(rel.ehDiaUnico, true);
  assert.equal(rel.timezone, TZ);
  assert.equal(rel.geradoEm, '2026-12-22T20:15:00.000Z');
  assert.deepEqual(rel.resumo, {
    faturamento: 100,
    saidas: 60,
    resultado: 40,
    margem: 40,
    quantidadeVendas: 3,
    ticketMedio: 33.33,
    quantidadeSaidas: 2,
    dinheiroVendas: 50,
    saidasDinheiro: 40,
    dinheiroEsperado: 10
  });

  assert.deepEqual(rel.porForma, [
    { forma: 'Dinheiro', total: 50, quantidade: 1, percentual: 50 },
    { forma: 'Crédito', total: 20, quantidade: 1, percentual: 20 },
    { forma: 'Débito', total: 0, quantidade: 0, percentual: 0 },
    { forma: 'PIX', total: 30, quantidade: 1, percentual: 30 }
  ]);

  assert.deepEqual(rel.saidasPorForma, [
    { forma: 'Dinheiro', total: 40, quantidade: 1, percentual: 66.7 },
    { forma: 'PIX', total: 20, quantidade: 1, percentual: 33.3 }
  ]);

  assert.deepEqual(rel.saidasPorCategoria, [
    { categoria: 'Insumos', total: 40, quantidade: 1, percentual: 66.7 },
    { categoria: 'Gás', total: 20, quantidade: 1, percentual: 33.3 }
  ]);

  assert.deepEqual(rel.porItem, [
    { nome: 'Hambúrguer', quantidade: 4, total: 80, percentual: 80 },
    { nome: 'Suco', quantidade: 2, total: 20, percentual: 20 }
  ]);
  assert.equal(rel.topItem, 'Hambúrguer');

  // A venda da noite (21:30 local) pertence ao dia 22.
  const vendaNoite = rel.vendas.find((v) => v.id === 1);
  assert.equal(vendaNoite.dataLocal, '2026-12-22');
  assert.equal(vendaNoite.horaLocal, '21:30');
  assert.equal(vendaNoite.criadoEmFormatado, '22/12/2026 21:30');
  assert.deepEqual(vendaNoite.itens[0], {
    id: 11,
    itemId: 1,
    itemNome: 'Hambúrguer',
    itemPreco: 20,
    qtd: 2,
    subtotal: 40,
    observacao: null
  });

  // Ordenação: criadoEm desc, id desc.
  assert.deepEqual(rel.vendas.map((v) => v.id), [1, 3, 2]);

  assert.equal(rel.saidas.length, 2);
  // Ordenação: data desc, criadoEm desc, id desc.
  assert.deepEqual(rel.saidas.map((s) => s.id), [2, 1]);
  assert.equal(rel.saidas[0].data, '2026-12-22');
  assert.equal(rel.saidas[0].dataFormatada, '22/12/2026');
  assert.equal(rel.saidas[1].valor, 40);

  assert.deepEqual(rel.porDia, [
    { data: '2026-12-22', vendas: 100, saidas: 60, resultado: 40, quantidadeVendas: 3 }
  ]);
});

test('resultado negativo e margem negativa', () => {
  const rel = montarRelatorio({
    vendas: [venda(1, 10, 'PIX', '2026-12-22T15:00:00.000Z', [])],
    saidas: [saida(1, 'Compra', 'Insumos', 25, '2026-12-22', 'PIX', '2026-12-22T15:00:00.000Z')],
    inicio: '2026-12-22',
    fim: '2026-12-22',
    timezone: TZ
  });
  assert.equal(rel.resumo.resultado, -15);
  assert.equal(rel.resumo.margem, -150);
  assert.equal(rel.resumo.dinheiroEsperado, 0);
});

test('saída em dinheiro reduz o dinheiro esperado na gaveta', () => {
  const rel = montarRelatorio({
    vendas: [venda(1, 80, 'Dinheiro', '2026-12-22T15:00:00.000Z', [])],
    saidas: [
      saida(1, 'Compra 1', 'Insumos', 30, '2026-12-22', 'Dinheiro', '2026-12-22T15:00:00.000Z'),
      saida(2, 'Compra 2', 'Insumos', 10.5, '2026-12-22', 'Dinheiro', '2026-12-22T16:00:00.000Z')
    ],
    inicio: '2026-12-22',
    fim: '2026-12-22',
    timezone: TZ
  });
  assert.equal(rel.resumo.dinheiroVendas, 80);
  assert.equal(rel.resumo.saidasDinheiro, 40.5);
  assert.equal(rel.resumo.dinheiroEsperado, 39.5);
});

test('período com vários dias inclui dias vazios em ordem crescente', () => {
  const rel = montarRelatorio({
    vendas: [venda(1, 50, 'Dinheiro', '2026-12-22T15:00:00.000Z', [])],
    saidas: [saida(1, 'Compra', 'Insumos', 10, '2026-12-23', 'PIX', '2026-12-23T12:00:00.000Z')],
    inicio: '2026-12-21',
    fim: '2026-12-23',
    timezone: TZ
  });
  assert.equal(rel.ehDiaUnico, false);
  assert.deepEqual(rel.porDia, [
    { data: '2026-12-21', vendas: 0, saidas: 0, resultado: 0, quantidadeVendas: 0 },
    { data: '2026-12-22', vendas: 50, saidas: 0, resultado: 50, quantidadeVendas: 1 },
    { data: '2026-12-23', vendas: 0, saidas: 10, resultado: -10, quantidadeVendas: 0 }
  ]);
  assert.equal(rel.resumo.faturamento, 50);
  assert.equal(rel.resumo.saidas, 10);
  assert.equal(rel.resumo.resultado, 40);
});

test('período sem movimento retorna totais zerados e quatro formas', () => {
  const rel = montarRelatorio({
    vendas: [],
    saidas: [],
    inicio: '2026-12-22',
    fim: '2026-12-23',
    timezone: TZ
  });
  assert.deepEqual(rel.resumo, {
    faturamento: 0,
    saidas: 0,
    resultado: 0,
    margem: 0,
    quantidadeVendas: 0,
    ticketMedio: 0,
    quantidadeSaidas: 0,
    dinheiroVendas: 0,
    saidasDinheiro: 0,
    dinheiroEsperado: 0
  });
  assert.deepEqual(rel.porForma, [
    { forma: 'Dinheiro', total: 0, quantidade: 0, percentual: 0 },
    { forma: 'Crédito', total: 0, quantidade: 0, percentual: 0 },
    { forma: 'Débito', total: 0, quantidade: 0, percentual: 0 },
    { forma: 'PIX', total: 0, quantidade: 0, percentual: 0 }
  ]);
  assert.deepEqual(rel.saidasPorForma, []);
  assert.deepEqual(rel.saidasPorCategoria, []);
  assert.deepEqual(rel.porItem, []);
  assert.equal(rel.topItem, null);
  assert.deepEqual(rel.vendas, []);
  assert.deepEqual(rel.saidas, []);
  assert.deepEqual(rel.porDia, [
    { data: '2026-12-22', vendas: 0, saidas: 0, resultado: 0, quantidadeVendas: 0 },
    { data: '2026-12-23', vendas: 0, saidas: 0, resultado: 0, quantidadeVendas: 0 }
  ]);
});

test('itens desempalam por quantidade (unidades), total e nome', () => {
  const rel = montarRelatorio({
    vendas: [
      venda(1, 30, 'PIX', '2026-12-22T15:00:00.000Z', [
        item(1, 1, 'Bolo', '10.00', 2),
        item(2, 2, 'Café', '5.00', 2)
      ]),
      venda(2, 10, 'PIX', '2026-12-22T16:00:00.000Z', [item(3, 3, 'Água', '10.00', 1)])
    ],
    saidas: [],
    inicio: '2026-12-22',
    fim: '2026-12-22',
    timezone: TZ
  });
  // Bolo 2 un. (R$ 20), Café 2 un. (R$ 10), Água 1 un. (R$ 10): quantidade decide e o total desempata.
  assert.deepEqual(rel.porItem.map((i) => i.nome), ['Bolo', 'Café', 'Água']);
  assert.equal(rel.topItem, 'Bolo');
});

test('item mais vendido é o de maior quantidade de unidades, mesmo com total menor', () => {
  const rel = montarRelatorio({
    vendas: [
      venda(1, 100, 'PIX', '2026-12-22T15:00:00.000Z', [item(1, 1, 'Prato caro', '100.00', 1)]),
      venda(2, 15, 'PIX', '2026-12-22T16:00:00.000Z', [item(2, 2, 'Água', '5.00', 3)])
    ],
    saidas: [],
    inicio: '2026-12-22',
    fim: '2026-12-22',
    timezone: TZ
  });
  assert.deepEqual(rel.porItem.map((i) => i.nome), ['Água', 'Prato caro']);
  assert.equal(rel.topItem, 'Água');
  assert.deepEqual(rel.porItem.map((i) => i.quantidade), [3, 1]);
});

test('montarRelatorioLegado mantém o formato antigo', () => {
  const rel = montarRelatorio({
    vendas: vendasDia,
    saidas: saidasDia,
    inicio: '2026-12-22',
    fim: '2026-12-22',
    timezone: TZ
  });
  const legado = montarRelatorioLegado(rel);
  assert.equal(legado.totalPeriodo, 100);
  assert.equal(legado.totalVendas, 3);
  assert.equal(legado.ticketMedio, 33.33);
  assert.equal(legado.topItem, 'Hambúrguer');
  assert.deepEqual(legado.porForma, { Dinheiro: 50, Crédito: 20, Débito: 0, PIX: 30 });
  assert.deepEqual(legado.porItem, [
    { nome: 'Hambúrguer', qtd: 4, total: 80 },
    { nome: 'Suco', qtd: 2, total: 20 }
  ]);
  assert.equal(legado.vendas.length, 3);
  assert.deepEqual(Object.keys(legado).sort(), [
    'porForma',
    'porItem',
    'ticketMedio',
    'topItem',
    'totalPeriodo',
    'totalVendas',
    'vendas'
  ]);
});
