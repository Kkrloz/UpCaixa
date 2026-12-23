const test = require('node:test');
const assert = require('node:assert/strict');

const {
  MAX_ITENS,
  MAX_TAMANHO_ITEM,
  normalizarLista,
  validarCardapioDia,
  serializarCardapioDia
} = require('../src/lib/cardapioDia');

test('normalizarLista aceita texto multilinha, vírgula e array, limpando vazios e duplicados', () => {
  assert.deepEqual(normalizarLista('Frango grelhado\n  Bife  acebolado \n\nfrango grelhado\n').dados, [
    'Frango grelhado',
    'Bife acebolado'
  ]);
  assert.deepEqual(normalizarLista('Arroz, Feijão ,  Macarrão').dados, ['Arroz', 'Feijão', 'Macarrão']);
  assert.deepEqual(normalizarLista(['Salada', ' ', 'SALADA', 'Purê']).dados, ['Salada', 'Purê']);
  assert.deepEqual(normalizarLista('').dados, []);
  assert.deepEqual(normalizarLista(null).dados, []);
  assert.deepEqual(normalizarLista(undefined).dados, []);
});

test('normalizarLista rejeita item longo, lista longa e tipo inválido', () => {
  assert.equal(normalizarLista('x'.repeat(MAX_TAMANHO_ITEM + 1)).ok, false);
  assert.equal(normalizarLista('x'.repeat(MAX_TAMANHO_ITEM)).ok, true);
  const muitos = Array.from({ length: MAX_ITENS + 1 }, (_, i) => 'Item ' + i).join('\n');
  assert.equal(normalizarLista(muitos).ok, false);
  assert.equal(normalizarLista(123).ok, false);
  assert.equal(normalizarLista([1, null]).ok, false);
});

test('validarCardapioDia normaliza carnes e acompanhamentos', () => {
  const r = validarCardapioDia({
    data: '2026-12-23',
    carnes: 'Frango grelhado\nCarne de panela',
    acompanhamentos: ['Arroz', 'Feijão', 'Macarrão']
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.dados, {
    data: '2026-12-23',
    carnes: ['Frango grelhado', 'Carne de panela'],
    acompanhamentos: ['Arroz', 'Feijão', 'Macarrão']
  });
});

test('validarCardapioDia aceita listas vazias e rejeita data ou lista inválida', () => {
  const vazio = validarCardapioDia({ data: '2026-12-23', carnes: '', acompanhamentos: '' });
  assert.equal(vazio.ok, true);
  assert.deepEqual(vazio.dados.carnes, []);
  assert.deepEqual(vazio.dados.acompanhamentos, []);

  assert.equal(validarCardapioDia({ data: '2026-02-31' }).ok, false);
  assert.equal(validarCardapioDia({ data: '23/12/2026' }).ok, false);
  assert.equal(validarCardapioDia({ data: '' }).ok, false);
  assert.equal(validarCardapioDia({ data: '2026-12-23', carnes: 'x'.repeat(61) }).ok, false);
  assert.equal(validarCardapioDia({ data: '2026-12-23', acompanhamentos: 42 }).ok, false);
  assert.equal(validarCardapioDia(null).ok, false);
});

test('serializarCardapioDia devolve estrutura padrão com ou sem registro', () => {
  assert.deepEqual(serializarCardapioDia(null, '2026-12-23'), {
    data: '2026-12-23',
    carnes: [],
    acompanhamentos: [],
    atualizadoEm: null
  });

  const out = serializarCardapioDia(
    {
      data: new Date('2026-12-23T00:00:00.000Z'),
      carnes: ['Frango'],
      acompanhamentos: ['Arroz', 'Feijão'],
      atualizadoEm: new Date('2026-12-23T12:00:00.000Z')
    },
    '2026-12-23'
  );
  assert.deepEqual(out, {
    data: '2026-12-23',
    carnes: ['Frango'],
    acompanhamentos: ['Arroz', 'Feijão'],
    atualizadoEm: '2026-12-23T12:00:00.000Z'
  });
});
