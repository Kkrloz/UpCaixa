const { Router } = require('express');
const prisma = require('../db');

const router = Router();

router.get('/', async (req, res) => {
  const categorias = await prisma.categoria.findMany({
    orderBy: { id: 'asc' }
  });
  res.json(categorias);
});

router.post('/', async (req, res) => {
  try {
    const { nome } = req.body;
    const categoria = await prisma.categoria.create({
      data: { nome }
    });
    res.json(categoria);
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { nome } = req.body;
    const categoria = await prisma.categoria.update({
      where: { id: Number(req.params.id) },
      data: { nome }
    });
    res.json(categoria);
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await prisma.item.deleteMany({ where: { categoriaId: Number(req.params.id) } });
    await prisma.categoria.delete({ where: { id: Number(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

module.exports = router;
