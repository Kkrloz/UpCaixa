const test = require('node:test');
const assert = require('node:assert/strict');

const { montarRelatorio } = require('../src/lib/relatorio');
const { gerarPdfRelatorio, moeda, pct } = require('../src/lib/pdfRelatorio');

const TZ = 'America/Fortaleza';

function venda(id, total, forma, criadoEm, itens) {
  return { id, total, formaPagamento: forma, criadoEm: new Date(criadoEm), itens };
}

function saida(id, descricao, categoria, valor, data, forma, criadoEm) {
  return {
    id,
    descricao,
    categoria,
    valor,
    data: new Date(`${data}T00:00:00.000Z`),
    formaPagamento: forma,
    observacao: 'observação de teste',
    criadoEm: new Date(criadoEm)
  };
}

function contarPaginas(pdf) {
  const texto = pdf.toString('latin1');
  const match = texto.match(/\/Type\s*\/Pages[\s\S]*?\/Count\s+(\d+)/);
  return match ? Number(match[1]) : 0;
}

function validarPdfBasico(pdf) {
  assert.ok(Buffer.isBuffer(pdf), 'PDF deve ser um Buffer');
  assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.match(pdf.subarray(-32).toString('latin1'), /%%EOF\s*$/);
  assert.ok(pdf.length > 1000, 'PDF deve ter conteúdo');
  assert.equal(contarPaginas(pdf) >= 1, true, 'PDF deve informar ao menos uma página');
}

test('gera PDF de fechamento do dia com vendas e saídas', async () => {
  const rel = montarRelatorio({
    vendas: [
      venda(1, '45.50', 'Dinheiro', '2026-12-23T14:20:00Z', [
        { id: 1, itemId: 1, itemNome: 'Prato feito com frango grelhado e arroz', itemPreco: '25.00', qtd: 1, observacao: 'Sem cebola' },
        { id: 2, itemId: 2, itemNome: 'Refrigerante lata', itemPreco: '6.50', qtd: 2, observacao: null }
      ]),
      venda(2, '82.00', 'PIX', '2026-12-23T17:05:00Z', [
        { id: 3, itemId: 3, itemNome: 'Feijoada completa', itemPreco: '41.00', qtd: 2, observacao: null }
      ])
    ],
    saidas: [
      saida(1, 'Compra de hortifruti na feira', 'Insumos', '30.00', '2026-12-23', 'Dinheiro', '2026-12-23T12:00:00Z'),
      saida(2, 'Gás de cozinha', 'Gás', '120.00', '2026-12-23', 'PIX', '2026-12-23T13:00:00Z')
    ],
    inicio: '2026-12-23',
    fim: '2026-12-23',
    timezone: TZ,
    geradoEm: new Date('2026-12-23T20:00:00Z')
  });

  const pdf = await gerarPdfRelatorio(rel, { restaurante: 'Self Service Regional' });
  validarPdfBasico(pdf);
});

test('gera PDF de período com resumo por dia', async () => {
  const rel = montarRelatorio({
    vendas: [
      venda(1, '100.00', 'Dinheiro', '2026-12-20T15:00:00Z', [
        { id: 1, itemId: 1, itemNome: 'Almoço', itemPreco: '25.00', qtd: 4, observacao: null }
      ]),
      venda(2, '60.00', 'Débito', '2026-12-22T16:00:00Z', [
        { id: 2, itemId: 2, itemNome: 'Executivo', itemPreco: '30.00', qtd: 2, observacao: null }
      ])
    ],
    saidas: [],
    inicio: '2026-12-20',
    fim: '2026-12-23',
    timezone: TZ,
    geradoEm: new Date('2026-12-23T20:00:00Z')
  });

  const pdf = await gerarPdfRelatorio(rel, { restaurante: 'Self Service Regional' });
  validarPdfBasico(pdf);
});

test('gera PDF sem movimentação e com restaurante padrão', async () => {
  const rel = montarRelatorio({
    vendas: [],
    saidas: [],
    inicio: '2026-12-23',
    fim: '2026-12-23',
    timezone: TZ,
    geradoEm: new Date('2026-12-23T20:00:00Z')
  });

  const pdf = await gerarPdfRelatorio(rel, {});
  validarPdfBasico(pdf);
});

test('gera PDF de período longo com muitas vendas, saídas e itens (múltiplas páginas)', async () => {
  const vendas = [];
  const saidas = [];
  for (let i = 1; i <= 60; i++) {
    const dia = String(((i - 1) % 28) + 1).padStart(2, '0');
    const hora = String((i % 12) + 8).padStart(2, '0');
    vendas.push(venda(i, '38.90', ['Dinheiro', 'Crédito', 'Débito', 'PIX'][i % 4], `2026-11-${dia}T${hora}:15:00Z`, [
      { id: i * 2 - 1, itemId: 1, itemNome: `Prato executivo número ${i} com acompanhamento`, itemPreco: '28.90', qtd: 1, observacao: i % 5 === 0 ? 'Sem cebola e sem tomate' : null },
      { id: i * 2, itemId: 2, itemNome: 'Refrigerante lata', itemPreco: '10.00', qtd: 1, observacao: null }
    ]));
    if (i <= 20) {
      saidas.push(saida(i, `Despesa operacional número ${i}`, ['Insumos', 'Gás', 'Manutenção', 'Outros'][i % 4], '19.90', `2026-11-${dia}`, ['Dinheiro', 'PIX'][i % 2], `2026-11-${dia}T12:00:00Z`));
    }
  }

  const rel = montarRelatorio({
    vendas,
    saidas,
    inicio: '2026-11-01',
    fim: '2026-11-28',
    timezone: TZ,
    geradoEm: new Date('2026-11-28T22:00:00Z')
  });

  const pdf = await gerarPdfRelatorio(rel, { restaurante: 'Self Service Regional' });
  validarPdfBasico(pdf);
  assert.ok(contarPaginas(pdf) >= 2, 'relatório longo deve ocupar mais de uma página');
});

test('helpers de formatação do PDF', () => {
  assert.equal(moeda(1234.5), 'R$ 1.234,50');
  assert.equal(moeda(0), 'R$ 0,00');
  assert.equal(moeda(-22.5), '- R$ 22,50');
  assert.equal(moeda('abc'), 'R$ 0,00');
  assert.equal(pct(17.68), '17,7%');
  assert.equal(pct('x'), '0,0%');
});
