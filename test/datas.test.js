const test = require('node:test');
const assert = require('node:assert/strict');

const {
  hojeStr,
  validarData,
  somarDias,
  intervaloDoDia,
  rangeDatas,
  formatarData,
  formatarDataLonga,
  tzDoServidor,
  diferencaEmDias
} = require('../src/lib/datas');

test('validarData aceita datas reais e rejeita inválidas', () => {
  assert.equal(validarData('2026-12-22'), true);
  assert.equal(validarData('2024-02-29'), true);
  assert.equal(validarData('2026-02-29'), false);
  assert.equal(validarData('2026-02-31'), false);
  assert.equal(validarData('2026-13-01'), false);
  assert.equal(validarData('2026-1-1'), false);
  assert.equal(validarData('22/12/2026'), false);
  assert.equal(validarData(''), false);
  assert.equal(validarData(null), false);
  assert.equal(validarData(20261222), false);
});

test('hojeStr retorna YYYY-MM-DD no fuso informado', () => {
  const hoje = hojeStr('America/Fortaleza');
  assert.match(hoje, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(validarData(hoje), true);
  assert.equal(tzDoServidor(), process.env.TIMEZONE || 'America/Fortaleza');
});

test('intervaloDoDia converte o dia local em America/Fortaleza para UTC', () => {
  const { inicioUtc, fimUtcExclusivo } = intervaloDoDia('2026-12-22', 'America/Fortaleza');
  assert.equal(inicioUtc.toISOString(), '2026-12-22T03:00:00.000Z');
  assert.equal(fimUtcExclusivo.toISOString(), '2026-12-23T03:00:00.000Z');
});

test('intervaloDoDia respeita outro fuso (UTC)', () => {
  const { inicioUtc, fimUtcExclusivo } = intervaloDoDia('2026-12-22', 'UTC');
  assert.equal(inicioUtc.toISOString(), '2026-12-22T00:00:00.000Z');
  assert.equal(fimUtcExclusivo.toISOString(), '2026-12-23T00:00:00.000Z');
});

test('somarDias atravessa mês e ano', () => {
  assert.equal(somarDias('2026-12-22', 1), '2026-12-23');
  assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(somarDias('2026-03-01', -1), '2026-02-28');
  assert.equal(somarDias('2026-12-22', 0), '2026-12-22');
  assert.equal(somarDias('2024-02-28', 1), '2024-02-29');
});

test('rangeDatas retorna todos os dias inclusive, em ordem', () => {
  assert.deepEqual(rangeDatas('2026-12-22', '2026-12-22'), ['2026-12-22']);
  assert.deepEqual(rangeDatas('2026-12-30', '2027-01-02'), [
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02'
  ]);
  assert.equal(rangeDatas('2026-01-01', '2026-12-31').length, 365);
});

test('formatarData e formatarDataLonga em pt-BR', () => {
  assert.equal(formatarData('2026-12-22'), '22/12/2026');
  assert.equal(formatarData('2026-02-31'), '');
  assert.equal(formatarDataLonga('2026-12-22'), 'Terça-feira, 22 de dezembro de 2026');
  assert.equal(formatarDataLonga('2026-01-01'), 'Quinta-feira, 1 de janeiro de 2026');
});

test('diferencaEmDias conta dias de calendário', () => {
  assert.equal(diferencaEmDias('2026-12-22', '2026-12-22'), 0);
  assert.equal(diferencaEmDias('2026-12-22', '2026-12-23'), 1);
  assert.equal(diferencaEmDias('2026-01-01', '2026-12-31'), 364);
});
