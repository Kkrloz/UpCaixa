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
const { gerarPdfRelatorio } = require('../lib/pdfRelatorio');
const { restauranteNome } = require('../lib/config');

const router = Router();

const MAX_DIAS = 366;

function dataUTC(dataStr) {
  return new Date(`${dataStr}T00:00:00.000Z`);
}

function lerPeriodo(req) {
  const hoje = hojeStr();
  const inicioBruto = req.query.inicio ? String(req.query.inicio) : null;
  const fimBruto = req.query.fim ? String(req.query.fim) : null;
  const inicio = inicioBruto || fimBruto || hoje;
  const fim = fimBruto || inicioBruto || hoje;

  if (!validarData(inicio) || !validarData(fim)) {
    return { ok: false, erro: 'Informe datas válidas no formato AAAA-MM-DD.' };
  }
  if (inicio > fim) {
    return { ok: false, erro: 'A data inicial deve ser anterior ou igual à final.' };
  }
  if (diferencaEmDias(inicio, fim) >= MAX_DIAS) {
    return { ok: false, erro: 'O intervalo máximo é de 366 dias.' };
  }
  return { ok: true, inicio, fim };
}

async function carregarRelatorio(inicio, fim) {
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

  return montarRelatorio({
    vendas,
    saidas,
    inicio,
    fim,
    timezone: tzDoServidor(),
    geradoEm: new Date()
  });
}

function slug(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'restaurante';
}

router.get('/', async (req, res, next) => {
  try {
    const periodo = lerPeriodo(req);
    if (!periodo.ok) return res.status(400).json({ erro: periodo.erro });
    const relatorio = await carregarRelatorio(periodo.inicio, periodo.fim);
    res.json(relatorio);
  } catch (err) {
    next(err);
  }
});

router.get('/pdf', async (req, res, next) => {
  try {
    const periodo = lerPeriodo(req);
    if (!periodo.ok) return res.status(400).json({ erro: periodo.erro });

    const relatorio = await carregarRelatorio(periodo.inicio, periodo.fim);
    const pdf = await gerarPdfRelatorio(relatorio, { restaurante: restauranteNome() });
    const periodoNome = periodo.inicio === periodo.fim
      ? periodo.inicio
      : periodo.inicio + '-a-' + periodo.fim;
    const nome = 'fechamento-' + slug(restauranteNome()) + '-' + periodoNome + '.pdf';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nome}"`);
    res.setHeader('Content-Length', String(pdf.length));
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdf);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
