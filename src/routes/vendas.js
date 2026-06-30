const { Router } = require('express');
const prisma = require('../db');

const router = Router();

router.post('/', async (req, res) => {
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
            qtd: i.qtd
          }))
        }
      },
      include: { itens: true }
    });

    res.json(venda);
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

router.get('/relatorio', async (req, res) => {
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
    res.status(400).json({ erro: err.message });
  }
});

module.exports = router;
