const { Router } = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = Router();

router.use(requireAuth);

router.get('/', async (req, res) => {
  const categorias = await prisma.categoria.findMany({
    include: { itens: true },
    orderBy: { id: 'asc' }
  });
  res.render('caixa', { categorias, active: 'caixa' });
});

router.get('/cardapio', async (req, res) => {
  const categorias = await prisma.categoria.findMany({
    include: { itens: true },
    orderBy: { id: 'asc' }
  });
  res.render('cardapio', { categorias, active: 'cardapio' });
});

router.get('/relatorios', async (req, res) => {
  res.render('relatorios', { active: 'relatorios' });
});

module.exports = router;
