const { validarData } = require('./datas');

const MAX_ITENS = 40;
const MAX_TAMANHO_ITEM = 60;

function limparTexto(valor) {
  if (typeof valor !== 'string') return '';
  return valor.trim().replace(/\s+/g, ' ');
}

/**
 * Aceita array de strings ou texto com um item por linha (ou separado por vírgula).
 * Remove vazios, espaços extras e duplicados (sem diferenciar maiúsculas).
 */
function normalizarLista(raw) {
  let partes = [];
  if (Array.isArray(raw)) {
    partes = raw;
  } else if (typeof raw === 'string') {
    partes = raw.split(/\r?\n|,/);
  } else if (raw === null || raw === undefined) {
    partes = [];
  } else {
    return { ok: false, erro: 'Lista inválida.' };
  }

  const itens = [];
  const vistos = new Set();
  for (const parte of partes) {
    if (typeof parte !== 'string' && typeof parte !== 'number') {
      return { ok: false, erro: 'Lista inválida.' };
    }
    const texto = limparTexto(String(parte));
    if (!texto) continue;
    if (texto.length > MAX_TAMANHO_ITEM) {
      return { ok: false, erro: `Cada item deve ter no máximo ${MAX_TAMANHO_ITEM} caracteres.` };
    }
    const chave = texto.toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    itens.push(texto);
    if (itens.length > MAX_ITENS) {
      return { ok: false, erro: `Informe no máximo ${MAX_ITENS} itens por lista.` };
    }
  }
  return { ok: true, dados: itens };
}

function validarCardapioDia(body) {
  const b = body && typeof body === 'object' ? body : {};
  const data = typeof b.data === 'string' ? b.data.trim() : '';
  if (!validarData(data)) {
    return { ok: false, erro: 'Informe uma data válida (AAAA-MM-DD).' };
  }

  const carnes = normalizarLista(b.carnes);
  if (!carnes.ok) return { ok: false, erro: 'Carnes do dia: ' + carnes.erro };

  const acompanhamentos = normalizarLista(b.acompanhamentos);
  if (!acompanhamentos.ok) return { ok: false, erro: 'Acompanhamentos: ' + acompanhamentos.erro };

  return {
    ok: true,
    dados: {
      data,
      carnes: carnes.dados,
      acompanhamentos: acompanhamentos.dados
    }
  };
}

function serializarCardapioDia(row, dataStr) {
  if (!row) {
    return {
      data: dataStr,
      carnes: [],
      acompanhamentos: [],
      atualizadoEm: null
    };
  }
  const data = row.data instanceof Date
    ? row.data.toISOString().slice(0, 10)
    : String(row.data || dataStr).slice(0, 10);
  const atualizadoEm = row.atualizadoEm
    ? (row.atualizadoEm instanceof Date ? row.atualizadoEm.toISOString() : new Date(row.atualizadoEm).toISOString())
    : null;
  return {
    data,
    carnes: Array.isArray(row.carnes) ? row.carnes : [],
    acompanhamentos: Array.isArray(row.acompanhamentos) ? row.acompanhamentos : [],
    atualizadoEm
  };
}

module.exports = {
  MAX_ITENS,
  MAX_TAMANHO_ITEM,
  normalizarLista,
  validarCardapioDia,
  serializarCardapioDia
};
