const { Router } = require('express');
const prisma = require('../db');

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const { itens: itensData, formaPagamento } = req.body;

    const ids = itensData.map(i => i.itemId);
    const itens = await prisma.item.findMany({
      where: { id: { in: ids } }
    });

    const total = itens.reduce((sum, item) => {
      const qtd = itensData.find(i => i.itemId === item.id).qtd;
      return sum + Number(item.preco) * qtd;
    }, 0);

    const venda = await prisma.venda.create({
      data: {
        total,
        formaPagamento,
        itens: {
          create: itensData.map(i => ({
            itemId: i.itemId,
            itemNome: itens.find(item => item.id === i.itemId).nome,
            itemPreco: itens.find(item => item.id === i.itemId).preco,
            qtd: i.qtd,
            observacao: i.observacao || null
          }))
        }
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
    const where = {};
    if (inicio || fim) {
      where.criadoEm = {};
      if (inicio) where.criadoEm.gte = new Date(inicio);
      if (fim) where.criadoEm.lte = new Date(fim + 'T23:59:59');
    }

    const vendas = await prisma.venda.findMany({
      where,
      include: { itens: true },
      orderBy: { criadoEm: 'desc' }
    });

    const totalVendas = vendas.length;
    const totalPeriodo = vendas.reduce((s, v) => s + Number(v.total), 0);
    const ticketMedio = totalVendas > 0 ? totalPeriodo / totalVendas : 0;

    const porForma = {};
    const porItem = {};
    for (const v of vendas) {
      const forma = v.formaPagamento;
      porForma[forma] = (porForma[forma] || 0) + Number(v.total);
      for (const i of v.itens) {
        if (!porItem[i.itemNome]) {
          porItem[i.itemNome] = { qtd: 0, total: 0 };
        }
        porItem[i.itemNome].qtd += i.qtd;
        porItem[i.itemNome].total += Number(i.itemPreco) * i.qtd;
      }
    }

    const resumoItens = Object.entries(porItem)
      .map(([nome, dados]) => ({ nome, ...dados }))
      .sort((a, b) => b.total - a.total);

    const topItem = resumoItens.length > 0 ? resumoItens[0].nome : null;

    res.json({
      vendas,
      totalPeriodo,
      totalVendas,
      ticketMedio,
      topItem,
      porForma,
      porItem: resumoItens
    });
  } catch (err) {
    next(err);
  }
});

router.get('/ultima', async (req, res, next) => {
  try {
    const venda = await prisma.venda.findFirst({
      orderBy: { criadoEm: 'desc' },
      include: { itens: true }
    });
    res.json(venda || null);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const venda = await prisma.venda.findUnique({ where: { id } });
    if (!venda) return res.status(404).json({ erro: 'Venda não encontrada' });
    await prisma.vendaItem.deleteMany({ where: { vendaId: id } });
    await prisma.venda.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
