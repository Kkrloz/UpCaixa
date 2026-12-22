const { validarData, formatarData } = require('./datas');

const FORMAS_PAGAMENTO_SAIDA = ['Dinheiro', 'PIX', 'Crédito', 'Débito', 'Boleto', 'Outro'];
const CATEGORIAS_SUGERIDAS = [
  'Insumos',
  'Bebidas',
  'Embalagens',
  'Gás',
  'Manutenção',
  'Pessoal',
  'Taxas',
  'Outros'
];

const VALOR_MIN = 0.01;
const VALOR_MAX = 999999.99;

function arredondar(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function percentual(parte, total) {
  if (!total || total <= 0) return 0;
  return Math.round((parte / total) * 1000) / 10;
}

/**
 * Aceita número ou string com vírgula/ponto: "150,50", "150.50", "1.234,56", 150.5.
 * Retorna NaN quando inválido.
 */
function parseValor(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return NaN;
    const n = arredondar(raw);
    return n;
  }
  if (typeof raw !== 'string') return NaN;

  let s = raw.trim().replace(/^R\$\s*/i, '').replace(/\s+/g, '');
  if (!s) return NaN;

  if (s.includes(',')) {
    // Formato brasileiro: ponto é separador de milhar, vírgula é decimal.
    if (!/^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(s) && !/^-?\d+(,\d{1,2})?$/.test(s)) {
      return NaN;
    }
    s = s.replace(/\./g, '').replace(',', '.');
  } else {
    if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return NaN;
  }

  const n = Number(s);
  if (!Number.isFinite(n)) return NaN;
  return arredondar(n);
}

function textoLimpo(raw) {
  if (raw === null || raw === undefined) return '';
  if (typeof raw !== 'string') return String(raw);
  return raw.trim();
}

function validarSaida(body) {
  const b = body && typeof body === 'object' ? body : {};

  const descricao = textoLimpo(b.descricao).replace(/\s+/g, ' ');
  if (descricao.length < 2 || descricao.length > 120) {
    return { ok: false, erro: 'A descrição deve ter entre 2 e 120 caracteres.' };
  }

  let categoria = textoLimpo(b.categoria).replace(/\s+/g, ' ');
  if (!categoria) categoria = 'Outros';
  if (categoria.length < 2 || categoria.length > 60) {
    return { ok: false, erro: 'A categoria deve ter entre 2 e 60 caracteres.' };
  }

  const valor = parseValor(b.valor);
  if (!Number.isFinite(valor)) {
    return { ok: false, erro: 'Informe um valor válido (ex.: 150,50).' };
  }
  if (valor < VALOR_MIN || valor > VALOR_MAX) {
    return { ok: false, erro: 'O valor deve estar entre R$ 0,01 e R$ 999.999,99.' };
  }

  const data = typeof b.data === 'string' ? b.data.trim() : '';
  if (!validarData(data)) {
    return { ok: false, erro: 'Informe uma data válida (AAAA-MM-DD).' };
  }

  let formaPagamento = textoLimpo(b.formaPagamento);
  if (!formaPagamento) formaPagamento = 'Dinheiro';
  if (!FORMAS_PAGAMENTO_SAIDA.includes(formaPagamento)) {
    return {
      ok: false,
      erro: 'Forma de pagamento inválida. Use: ' + FORMAS_PAGAMENTO_SAIDA.join(', ') + '.'
    };
  }

  let observacao = textoLimpo(b.observacao);
  if (observacao) {
    if (observacao.length > 200) {
      return { ok: false, erro: 'A observação deve ter no máximo 200 caracteres.' };
    }
  } else {
    observacao = null;
  }

  return {
    ok: true,
    dados: {
      descricao,
      categoria,
      valor,
      data,
      formaPagamento,
      observacao
    }
  };
}

function dataParaISO(data) {
  if (typeof data === 'string') return data.slice(0, 10);
  if (data instanceof Date && !Number.isNaN(data.getTime())) {
    return data.toISOString().slice(0, 10);
  }
  return '';
}

function serializarSaida(row) {
  const data = dataParaISO(row.data);
  const criadoEm = row.criadoEm instanceof Date
    ? row.criadoEm.toISOString()
    : new Date(row.criadoEm).toISOString();

  return {
    id: row.id,
    descricao: row.descricao,
    categoria: row.categoria,
    valor: arredondar(Number(row.valor)),
    data,
    dataFormatada: formatarData(data),
    formaPagamento: row.formaPagamento,
    observacao: row.observacao || null,
    criadoEm
  };
}

function agrupar(rows, chaveCampo, rotuloCampo) {
  const mapa = new Map();
  let totalGeral = 0;

  for (const row of rows) {
    const valor = arredondar(Number(row.valor));
    const chave = row[chaveCampo] || 'Outros';
    totalGeral += valor;

    if (!mapa.has(chave)) {
      mapa.set(chave, { [rotuloCampo]: chave, total: 0, quantidade: 0 });
    }
    const grupo = mapa.get(chave);
    grupo.total += valor;
    grupo.quantidade += 1;
  }

  return Array.from(mapa.values())
    .map((g) => {
      const total = arredondar(g.total);
      return {
        ...g,
        total,
        percentual: percentual(total, arredondar(totalGeral))
      };
    })
    .filter((g) => g.total > 0)
    .sort((a, b) => b.total - a.total || a[rotuloCampo].localeCompare(b[rotuloCampo], 'pt-BR'));
}

function resumirSaidas(rows) {
  const lista = Array.isArray(rows) ? rows : [];
  const total = arredondar(lista.reduce((s, r) => s + Number(r.valor), 0));

  return {
    total,
    quantidade: lista.length,
    porForma: agrupar(lista, 'formaPagamento', 'forma'),
    porCategoria: agrupar(lista, 'categoria', 'categoria')
  };
}

module.exports = {
  FORMAS_PAGAMENTO_SAIDA,
  CATEGORIAS_SUGERIDAS,
  VALOR_MIN,
  VALOR_MAX,
  arredondar,
  percentual,
  parseValor,
  validarSaida,
  dataParaISO,
  serializarSaida,
  resumirSaidas
};
