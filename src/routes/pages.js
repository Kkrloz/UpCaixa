const { Router } = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { hojeStr, somarDias, validarData, tzDoServidor, diferencaEmDias } = require('../lib/datas');
const { FORMAS_PAGAMENTO_SAIDA, CATEGORIAS_SUGERIDAS } = require('../lib/saidas');

const router = Router();

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const categorias = await prisma.categoria.findMany({
      include: { itens: true },
      orderBy: { id: 'asc' }
    });
    res.render('caixa', { categorias, active: 'caixa', title: 'Caixa' });
  })
);

router.get(
  '/cardapio',
  requireAuth,
  asyncHandler(async (req, res) => {
    const categorias = await prisma.categoria.findMany({
      include: { itens: true },
      orderBy: { id: 'asc' }
    });
    res.render('cardapio', { categorias, active: 'cardapio', title: 'Cardápio' });
  })
);

router.get(
  '/saidas',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hoje = hojeStr();
    const dataInicial = validarData(String(req.query.data || '')) ? String(req.query.data) : hoje;
    res.render('saidas', {
      active: 'saidas',
      title: 'Saídas do dia',
      hoje,
      dataInicial,
      formasPagamento: FORMAS_PAGAMENTO_SAIDA,
      categoriasSugeridas: CATEGORIAS_SUGERIDAS
    });
  })
);

router.get(
  '/relatorios',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hoje = hojeStr();
    let inicio = hoje;
    let fim = hoje;

    const dataQuery = String(req.query.data || '');
    const inicioQuery = String(req.query.inicio || '');
    const fimQuery = String(req.query.fim || '');

    if (validarData(dataQuery)) {
      inicio = dataQuery;
      fim = dataQuery;
    } else if (validarData(inicioQuery) && validarData(fimQuery)) {
      if (inicioQuery <= fimQuery && diferencaEmDias(inicioQuery, fimQuery) < 366) {
        inicio = inicioQuery;
        fim = fimQuery;
      }
    } else if (validarData(inicioQuery)) {
      inicio = inicioQuery;
      fim = inicioQuery;
    }

    res.render('relatorios', {
      active: 'relatorios',
      title: inicio === fim ? 'Fechamento do dia' : 'Relatório do período',
      hoje,
      ontem: somarDias(hoje, -1),
      seteInicio: somarDias(hoje, -6),
      mesInicio: hoje.slice(0, 8) + '01',
      inicioInicial: inicio,
      fimInicial: fim,
      timezone: tzDoServidor()
    });
  })
);

module.exports = router;
