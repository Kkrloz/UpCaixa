const { DateTime, Interval } = require('luxon');
const { timezone } = require('./config');

const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;

function tzDoServidor() {
  return timezone();
}

function hojeStr(tz = tzDoServidor()) {
  return DateTime.now().setZone(tz).toISODate();
}

function validarData(str) {
  if (typeof str !== 'string' || !FORMATO_DATA.test(str)) return false;
  const [ano, mes, dia] = str.split('-').map(Number);
  if (ano < 1900 || ano > 9999) return false;
  const dt = DateTime.utc(ano, mes, dia);
  return dt.isValid && dt.year === ano && dt.month === mes && dt.day === dia;
}

function somarDias(dataStr, n) {
  const dt = DateTime.fromISO(dataStr, { zone: 'utc' }).plus({ days: n });
  return dt.toISODate();
}

function intervaloDoDia(dataStr, tz = tzDoServidor()) {
  const dt = DateTime.fromISO(dataStr, { zone: tz });
  const inicio = dt.startOf('day');
  const fim = inicio.plus({ days: 1 });
  return {
    inicioUtc: inicio.toUTC().toJSDate(),
    fimUtcExclusivo: fim.toUTC().toJSDate()
  };
}

function rangeDatas(inicio, fim) {
  const ini = DateTime.fromISO(inicio, { zone: 'utc' });
  const fin = DateTime.fromISO(fim, { zone: 'utc' });
  const datas = [];
  let cursor = ini;
  while (cursor <= fin) {
    datas.push(cursor.toISODate());
    cursor = cursor.plus({ days: 1 });
  }
  return datas;
}

function formatarData(str) {
  if (!validarData(str)) return '';
  const dt = DateTime.fromISO(str, { zone: 'utc' }).setLocale('pt-BR');
  return dt.toFormat('dd/MM/yyyy');
}

function capitalizar(texto) {
  if (!texto) return texto;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatarDataLonga(str) {
  if (!validarData(str)) return '';
  const dt = DateTime.fromISO(str, { zone: 'utc' }).setLocale('pt-BR');
  return capitalizar(dt.toFormat("cccc, d 'de' LLLL 'de' yyyy"));
}

function diferencaEmDias(inicio, fim) {
  const ini = DateTime.fromISO(inicio, { zone: 'utc' });
  const fin = DateTime.fromISO(fim, { zone: 'utc' });
  return Math.round(fin.diff(ini, 'days').days);
}

module.exports = {
  tzDoServidor,
  hojeStr,
  validarData,
  somarDias,
  intervaloDoDia,
  rangeDatas,
  formatarData,
  formatarDataLonga,
  diferencaEmDias
};
