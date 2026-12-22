const test = require('node:test');
const assert = require('node:assert/strict');

const {
  FORMAS_PAGAMENTO_SAIDA,
  CATEGORIAS_SUGERIDAS,
  parseValor,
  validarSaida,
  serializarSaida,
  resumirSaidas
} = require('../src/lib/saidas');

const base = {
  descricao: 'Compra de hortifruti',
  categoria: 'Insumos',
  valor: '150,50',
  data: '2026-12-22',
  formaPagamento: 'PIX',
  observacao: ''
};

test('constantes de formas e categorias seguem o plano', () => {
  assert.deepEqual(FORMAS_PAGAMENTO_SAIDA, ['Dinheiro', 'PIX', 'Crédito', 'Débito', 'Boleto', 'Outro']);
  assert.deepEqual(CATEGORIAS_SUGERIDAS, [
    'Insumos',
    'Bebidas',
    'Embalagens',
    'Gás',
    'Manutenção',
    'Pessoal',
    'Taxas',
    'Outros'
  ]);
});

test('parseValor aceita vírgula, ponto, milhar e número', () => {
  assert.equal(parseValor('150,50'), 150.5);
  assert.equal(parseValor('150.50'), 150.5);
  assert.equal(parseValor('1.234,56'), 1234.56);
  assert.equal(parseValor('R$ 1.234,56'), 1234.56);
  assert.equal(parseValor(150.5), 150.5);
  assert.equal(parseValor('0,01'), 0.01);
  assert.equal(parseValor('999999,99'), 999999.99);
  assert.equal(parseValor('10,555'), NaN);
  assert.equal(parseValor('abc'), NaN);
  assert.equal(parseValor(''), NaN);
  assert.equal(parseValor(null), NaN);
  assert.equal(parseValor(NaN), NaN);
  assert.equal(parseValor(Infinity), NaN);
});

test('validarSaida normaliza campos válidos', () => {
  const r = validarSaida(base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.dados, {
    descricao: 'Compra de hortifruti',
    categoria: 'Insumos',
    valor: 150.5,
    data: '2026-12-22',
    formaPagamento: 'PIX',
    observacao: null
  });
});

test('validarSaida aplica padrões de categoria, forma e observação', () => {
  const r = validarSaida({ ...base, categoria: '', formaPagamento: '', observacao: '  ' });
  assert.equal(r.ok, true);
  assert.equal(r.dados.categoria, 'Outros');
  assert.equal(r.dados.formaPagamento, 'Dinheiro');
  assert.equal(r.dados.observacao, null);
});

test('validarSaida aceita categoria personalizada e observação', () => {
  const r = validarSaida({ ...base, categoria: 'Gelo', observacao: 'Compra no atacado' });
  assert.equal(r.ok, true);
  assert.equal(r.dados.categoria, 'Gelo');
  assert.equal(r.dados.observacao, 'Compra no atacado');
});

test('validarSaida rejeita descrição, categoria e observação fora dos limites', () => {
  assert.equal(validarSaida({ ...base, descricao: 'x' }).ok, false);
  assert.equal(validarSaida({ ...base, descricao: 'x'.repeat(121) }).ok, false);
  assert.equal(validarSaida({ ...base, categoria: 'x' }).ok, false);
  assert.equal(validarSaida({ ...base, categoria: 'x'.repeat(61) }).ok, false);
  assert.equal(validarSaida({ ...base, observacao: 'x'.repeat(201) }).ok, false);
  assert.equal(validarSaida({ ...base, observacao: 'x'.repeat(200) }).ok, true);
  assert.equal(validarSaida({}).ok, false);
  assert.equal(validarSaida(null).ok, false);
});

test('validarSaida rejeita valor fora dos limites', () => {
  assert.equal(validarSaida({ ...base, valor: '0' }).ok, false);
  assert.equal(validarSaida({ ...base, valor: '-5' }).ok, false);
  assert.equal(validarSaida({ ...base, valor: '0,001' }).ok, false);
  assert.equal(validarSaida({ ...base, valor: '1000000' }).ok, false);
  assert.equal(validarSaida({ ...base, valor: 'abc' }).ok, false);
  assert.equal(validarSaida({ ...base, valor: 999999.99 }).ok, true);
  assert.equal(validarSaida({ ...base, valor: '0,01' }).ok, true);
});

test('validarSaida rejeita datas e formas inválidas', () => {
  assert.equal(validarSaida({ ...base, data: '2026-02-31' }).ok, false);
  assert.equal(validarSaida({ ...base, data: '22/12/2026' }).ok, false);
  assert.equal(validarSaida({ ...base, data: '' }).ok, false);
  assert.equal(validarSaida({ ...base, formaPagamento: 'Cheque' }).ok, false);
  for (const forma of FORMAS_PAGAMENTO_SAIDA) {
    assert.equal(validarSaida({ ...base, formaPagamento: forma }).ok, true, forma);
  }
});

test('serializarSaida converte data, valor e criadoEm', () => {
  const out = serializarSaida({
    id: 1,
    descricao: 'Compra de hortifruti',
    categoria: 'Insumos',
    valor: '150.50',
    data: new Date('2026-12-22T00:00:00.000Z'),
    formaPagamento: 'PIX',
    observacao: null,
    criadoEm: new Date('2026-12-22T15:00:00.000Z')
  });
  assert.deepEqual(out, {
    id: 1,
    descricao: 'Compra de hortifruti',
    categoria: 'Insumos',
    valor: 150.5,
    data: '2026-12-22',
    dataFormatada: '22/12/2026',
    formaPagamento: 'PIX',
    observacao: null,
    criadoEm: '2026-12-22T15:00:00.000Z'
  });
});

test('resumirSaidas agrega total, forma e categoria com percentuais e ordenação', () => {
  const resumo = resumirSaidas([
    { valor: 100, categoria: 'Insumos', formaPagamento: 'Dinheiro' },
    { valor: 50, categoria: 'Insumos', formaPagamento: 'PIX' },
    { valor: 50, categoria: 'Gás', formaPagamento: 'PIX' }
  ]);
  assert.equal(resumo.total, 200);
  assert.equal(resumo.quantidade, 3);
  assert.deepEqual(resumo.porForma, [
    { forma: 'Dinheiro', total: 100, quantidade: 1, percentual: 50 },
    { forma: 'PIX', total: 100, quantidade: 2, percentual: 50 }
  ]);
  assert.deepEqual(resumo.porCategoria, [
    { categoria: 'Insumos', total: 150, quantidade: 2, percentual: 75 },
    { categoria: 'Gás', total: 50, quantidade: 1, percentual: 25 }
  ]);
});

test('resumirSaidas com lista vazia retorna zeros', () => {
  assert.deepEqual(resumirSaidas([]), {
    total: 0,
    quantidade: 0,
    porForma: [],
    porCategoria: []
  });
});
