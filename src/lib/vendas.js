const { parseValor, arredondar } = require('./saidas');

// Item de valor livre: entra na venda com nome e preço digitados na hora do caixa.
const NOME_AVULSO_MAX = 60;
const PRECO_AVULSO_MIN = 0.01;
const PRECO_AVULSO_MAX = 999999.99;
const MAX_QTD = 999;
const MAX_OBS = 100;

/** Linha de valor livre é identificada por itemId 0 (não existe na tabela de preços). */
function ehLinhaAvulsa(linha) {
  if (!linha || typeof linha !== 'object') return false;
  return String(linha.itemId) === '0';
}

/**
 * Valida uma linha de valor livre e devolve a linha pronta para salvar.
 * O nome e o preço vêm do cliente; a quantidade e a observação seguem as regras dos demais itens.
 */
function normalizarLinhaAvulsa(linha) {
  let nome = linha ? linha.nome : undefined;
  if (typeof nome !== 'string') {
    return { ok: false, erro: 'Informe o nome do produto.' };
  }
  nome = nome.replace(/\s+/g, ' ').trim();
  if (!nome) {
    return { ok: false, erro: 'Informe o nome do produto.' };
  }
  if (nome.length > NOME_AVULSO_MAX) {
    return { ok: false, erro: 'O nome do produto deve ter no máximo 60 caracteres.' };
  }

  const preco = parseValor(linha ? linha.preco : undefined);
  if (!Number.isFinite(preco)) {
    return { ok: false, erro: 'Informe o valor do produto (ex.: 12,50).' };
  }
  if (preco < PRECO_AVULSO_MIN || preco > PRECO_AVULSO_MAX) {
    return { ok: false, erro: 'O valor do produto deve estar entre R$ 0,01 e R$ 999.999,99.' };
  }

  const qtd = typeof linha.qtd === 'number' ? linha.qtd : Number(linha.qtd);
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_QTD) {
    return { ok: false, erro: 'A quantidade deve ser um inteiro entre 1 e 999.' };
  }

  let observacao = linha.observacao;
  if (observacao === null || observacao === undefined) observacao = '';
  if (typeof observacao !== 'string') {
    return { ok: false, erro: 'Observação inválida.' };
  }
  observacao = observacao.trim();
  if (observacao.length > MAX_OBS) {
    return { ok: false, erro: 'A observação deve ter no máximo 100 caracteres.' };
  }

  return {
    ok: true,
    linha: {
      itemId: 0,
      itemNome: nome,
      itemPreco: arredondar(preco),
      qtd,
      observacao: observacao || null
    }
  };
}

module.exports = {
  NOME_AVULSO_MAX,
  PRECO_AVULSO_MIN,
  PRECO_AVULSO_MAX,
  ehLinhaAvulsa,
  normalizarLinhaAvulsa
};
