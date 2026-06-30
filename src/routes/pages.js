const { Router } = require('express');
const prisma = require('../db');

const router = Router();

router.get('/', async (req, res) => {
  const categorias = await prisma.categoria.findMany({
    include: { itens: true },
    orderBy: { id: 'asc' }
  });
  res.render('caixa', { categorias });
});

router.get('/cardapio', async (req, res) => {
  const categorias = await prisma.categoria.findMany({
    include: { itens: true },
    orderBy: { id: 'asc' }
  });
  res.render('cardapio', { categorias });
});

router.get('/relatorios', async (req, res) => {
  res.render('relatorios');
});

module.exports = router;
