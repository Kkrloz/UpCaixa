const { Router } = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { restauranteNome } = require('../lib/config');
const { hojeStr, somarDias, validarData, tzDoServidor, diferencaEmDias, formatarData, formatarDataLonga } = require('../lib/datas');
const {
  FORMAS_PAGAMENTO_SAIDA,
  CATEGORIAS_SUGERIDAS,
  serializarSaida,
  resumirSaidas
} = require('../lib/saidas');

const router = Router();

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hoje = hojeStr();
    const dataHojeUTC = new Date(`${hoje}T00:00:00.000Z`);
    const [categorias, saidasRows, cardapioDiaRow] = await Promise.all([
      prisma.categoria.findMany({
        include: { itens: true },
        orderBy: { id: 'asc' }
      }),
      prisma.saida.findMany({
        where: { data: dataHojeUTC },
        orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }]
      }),
      prisma.cardapioDia.findUnique({ where: { data: dataHojeUTC } })
    ]);
    const saidasHoje = saidasRows.map(serializarSaida);
    const resumoSaidas = resumirSaidas(saidasRows);
    res.render('caixa', {
      categorias,
      active: 'caixa',
      title: 'Caixa',
      hoje,
      hojeFormatado: formatarData(hoje),
      saidasHoje,
      totalSaidasHoje: resumoSaidas.total,
      quantidadeSaidasHoje: resumoSaidas.quantidade,
      cardapioDia: {
        carnes: cardapioDiaRow && Array.isArray(cardapioDiaRow.carnes) ? cardapioDiaRow.carnes : [],
        acompanhamentos: cardapioDiaRow && Array.isArray(cardapioDiaRow.acompanhamentos) ? cardapioDiaRow.acompanhamentos : []
      },
      formasPagamentoSaida: FORMAS_PAGAMENTO_SAIDA,
      categoriasSugeridas: CATEGORIAS_SUGERIDAS
    });
  })
);

router.get(
  '/cardapio',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hoje = hojeStr();
    const [categorias, cardapioDiaRow] = await Promise.all([
      prisma.categoria.findMany({
        include: { itens: true },
        orderBy: { id: 'asc' }
      }),
      prisma.cardapioDia.findUnique({ where: { data: new Date(`${hoje}T00:00:00.000Z`) } })
    ]);
    const carnes = cardapioDiaRow && Array.isArray(cardapioDiaRow.carnes) ? cardapioDiaRow.carnes : [];
    const acompanhamentos = cardapioDiaRow && Array.isArray(cardapioDiaRow.acompanhamentos) ? cardapioDiaRow.acompanhamentos : [];
    res.render('cardapio', {
      categorias,
      active: 'cardapio',
      title: 'Tabela de preços',
      hoje,
      dataLonga: formatarDataLonga(hoje),
      cardapioDiaHoje: { carnes, acompanhamentos },
      dadosCardapio: {
        restaurante: restauranteNome(),
        hoje,
        dataLonga: formatarDataLonga(hoje),
        dataCurta: formatarData(hoje),
        carnes,
        acompanhamentos,
        categorias: categorias.map((cat) => ({
          id: cat.id,
          nome: cat.nome,
          itens: cat.itens.map((item) => ({
            nome: item.nome,
            preco: Number(item.preco)
          }))
        }))
      }
    });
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
