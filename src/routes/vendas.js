const { Router } = require('express');
const prisma = require('../db');
const { validarData, intervaloDoDia, rangeDatas, tzDoServidor, hojeStr } = require('../lib/datas');
const { FORMAS_VENDA, arredondar, montarRelatorio, montarRelatorioLegado } = require('../lib/relatorio');
const { ehLinhaAvulsa, normalizarLinhaAvulsa } = require('../lib/vendas');

const router = Router();

const MAX_QTD = 999;
const MAX_OBS = 100;

function parseId(valor) {
  if (!/^\d+$/.test(String(valor))) return null;
  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return id;
}

router.post('/', async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { itens: itensData, formaPagamento } = body;

    if (!FORMAS_VENDA.includes(formaPagamento)) {
      return res.status(400).json({
        erro: 'Forma de pagamento inválida. Use: ' + FORMAS_VENDA.join(', ') + '.'
      });
    }
    if (!Array.isArray(itensData) || itensData.length === 0) {
      return res.status(400).json({ erro: 'Adicione pelo menos um item à venda.' });
    }

    // Consolida itens repetidos somando quantidades e valida cada linha.
    const consolidados = new Map();
    const avulsos = [];
    for (const linha of itensData) {
      if (!linha || typeof linha !== 'object') {
        return res.status(400).json({ erro: 'Item da venda inválido.' });
      }

      // Produtos avulsos (nome e valor digitados no caixa) não têm item na tabela de preços.
      if (ehLinhaAvulsa(linha)) {
        const avulso = normalizarLinhaAvulsa(linha);
        if (!avulso.ok) return res.status(400).json({ erro: avulso.erro });
        avulsos.push(avulso.linha);
        continue;
      }

      const itemId = parseId(linha.itemId);
      if (!itemId) {
        return res.status(400).json({ erro: 'Item da venda inválido.' });
      }
      const qtd = typeof linha.qtd === 'number' ? linha.qtd : Number(linha.qtd);
      if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_QTD) {
        return res.status(400).json({ erro: 'A quantidade deve ser um inteiro entre 1 e 999.' });
      }
      let observacao = linha.observacao;
      if (observacao === null || observacao === undefined) {
        observacao = '';
      }
      if (typeof observacao !== 'string') {
        return res.status(400).json({ erro: 'Observação inválida.' });
      }
      observacao = observacao.trim();
      if (observacao.length > MAX_OBS) {
        return res.status(400).json({ erro: 'A observação deve ter no máximo 100 caracteres.' });
      }

      if (!consolidados.has(itemId)) {
        consolidados.set(itemId, { itemId, qtd: 0, observacoes: [] });
      }
      const atual = consolidados.get(itemId);
      atual.qtd += qtd;
      if (atual.qtd > MAX_QTD) {
        return res.status(400).json({ erro: 'A quantidade máxima por item é 999.' });
      }
      if (observacao) atual.observacoes.push(observacao);
    }

    const ids = Array.from(consolidados.keys());
    const itens = await prisma.item.findMany({ where: { id: { in: ids } } });
    const porId = new Map(itens.map((item) => [item.id, item]));

    for (const id of ids) {
      if (!porId.has(id)) {
        return res.status(400).json({ erro: `Item ${id} não encontrado na tabela de preços.` });
      }
    }

    let total = 0;
    const linhas = [];
    for (const { itemId, qtd, observacoes } of consolidados.values()) {
      const item = porId.get(itemId);
      const preco = Number(item.preco);
      total += preco * qtd;
      linhas.push({
        itemId,
        itemNome: item.nome,
        itemPreco: item.preco,
        qtd,
        observacao: observacoes.length > 0 ? observacoes.join('; ') : null
      });
    }
    for (const avulso of avulsos) {
      total += Number(avulso.itemPreco) * avulso.qtd;
      linhas.push(avulso);
    }
    total = arredondar(total);

    const venda = await prisma.venda.create({
      data: {
        total: total.toFixed(2),
        formaPagamento,
        itens: { create: linhas }
      },
      include: { itens: true }
    });

    res.json(venda);
  } catch (err) {
    next(err);
  }
});

router.get('/relatorio', async (req, res, next) => {
  try {
    const { inicio, fim } = req.query;
    const inicioStr = inicio ? String(inicio) : '';
    const fimStr = fim ? String(fim) : '';
    const temFiltro = Boolean(inicioStr || fimStr);

    let vendas;
    let inicioRel;
    let fimRel;

    if (temFiltro) {
      if (inicioStr && !validarData(inicioStr)) {
        return res.status(400).json({ erro: 'Informe uma data inicial válida (AAAA-MM-DD).' });
      }
      if (fimStr && !validarData(fimStr)) {
        return res.status(400).json({ erro: 'Informe uma data final válida (AAAA-MM-DD).' });
      }
      inicioRel = inicioStr || fimStr;
      fimRel = fimStr || inicioStr;
      if (inicioRel > fimRel) {
        return res.status(400).json({ erro: 'A data inicial deve ser anterior ou igual à final.' });
      }
      const { inicioUtc } = intervaloDoDia(inicioRel);
      const { fimUtcExclusivo } = intervaloDoDia(fimRel);
      vendas = await prisma.venda.findMany({
        where: { criadoEm: { gte: inicioUtc, lt: fimUtcExclusivo } },
        include: { itens: true },
        orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }]
      });
    } else {
      // Sem datas: comportamento antigo, retorna todas as vendas.
      vendas = await prisma.venda.findMany({
        include: { itens: true },
        orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }]
      });
      const hoje = hojeStr();
      inicioRel = hoje;
      fimRel = hoje;
      if (vendas.length > 0) {
        const tz = tzDoServidor();
        const { DateTime } = require('luxon');
        const datas = vendas
          .map((v) => DateTime.fromJSDate(v.criadoEm).setZone(tz).toISODate())
          .filter(Boolean)
          .sort();
        inicioRel = datas[0] || hoje;
        fimRel = datas[datas.length - 1] || hoje;
      }
    }

    // Garante que o intervalo não seja absurdo para montar o relatório legado.
    if (rangeDatas(inicioRel, fimRel).length > 366) {
      inicioRel = fimRel;
    }

    const rel = montarRelatorio({
      vendas,
      saidas: [],
      inicio: inicioRel,
      fim: fimRel,
      timezone: tzDoServidor(),
      geradoEm: new Date()
    });

    res.json(montarRelatorioLegado(rel));
  } catch (err) {
    next(err);
  }
});

router.get('/ultima', async (req, res, next) => {
  try {
    const venda = await prisma.venda.findFirst({
      orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
      include: { itens: true }
    });
    res.json(venda || null);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const venda = await prisma.venda.findUnique({ where: { id } });
    if (!venda) return res.status(404).json({ erro: 'Venda não encontrada.' });

    await prisma.$transaction([
      prisma.vendaItem.deleteMany({ where: { vendaId: id } }),
      prisma.venda.delete({ where: { id } })
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
