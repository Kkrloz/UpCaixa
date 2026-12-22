const { Router } = require('express');
const prisma = require('../db');
const {
  hojeStr,
  validarData,
  intervaloDoDia,
  tzDoServidor,
  diferencaEmDias
} = require('../lib/datas');
const { montarRelatorio } = require('../lib/relatorio');

const router = Router();

const MAX_DIAS = 366;

function dataUTC(dataStr) {
  return new Date(`${dataStr}T00:00:00.000Z`);
}

router.get('/', async (req, res, next) => {
  try {
    const hoje = hojeStr();
    const inicioBruto = req.query.inicio ? String(req.query.inicio) : null;
    const fimBruto = req.query.fim ? String(req.query.fim) : null;
    const inicio = inicioBruto || fimBruto || hoje;
    const fim = fimBruto || inicioBruto || hoje;

    if (!validarData(inicio) || !validarData(fim)) {
      return res.status(400).json({ erro: 'Informe datas válidas no formato AAAA-MM-DD.' });
    }
    if (inicio > fim) {
      return res.status(400).json({ erro: 'A data inicial deve ser anterior ou igual à final.' });
    }
    if (diferencaEmDias(inicio, fim) >= MAX_DIAS) {
      return res.status(400).json({ erro: 'O intervalo máximo é de 366 dias.' });
    }

    const { inicioUtc } = intervaloDoDia(inicio);
    const { fimUtcExclusivo } = intervaloDoDia(fim);

    const [vendas, saidas] = await Promise.all([
      prisma.venda.findMany({
        where: { criadoEm: { gte: inicioUtc, lt: fimUtcExclusivo } },
        include: { itens: true },
        orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }]
      }),
      prisma.saida.findMany({
        where: { data: { gte: dataUTC(inicio), lte: dataUTC(fim) } },
        orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }, { id: 'desc' }]
      })
    ]);

    const relatorio = montarRelatorio({
      vendas,
      saidas,
      inicio,
      fim,
      timezone: tzDoServidor(),
      geradoEm: new Date()
    });

    res.json(relatorio);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
