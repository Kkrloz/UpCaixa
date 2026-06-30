const { Router } = require('express');
const prisma = require('../db');

const router = Router();

router.get('/', async (req, res) => {
  const itens = await prisma.item.findMany({
    include: { categoria: true },
    orderBy: { id: 'asc' }
  });
  res.json(itens);
});

router.post('/', async (req, res) => {
  try {
    const { nome, preco, categoriaId } = req.body;
    const item = await prisma.item.create({
      data: { nome, preco, categoriaId: Number(categoriaId) }
    });
    res.json(item);
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { nome, preco, categoriaId } = req.body;
    const item = await prisma.item.update({
      where: { id: Number(req.params.id) },
      data: { nome, preco, categoriaId: Number(categoriaId) }
    });
    res.json(item);
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await prisma.item.delete({ where: { id: Number(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

module.exports = router;
