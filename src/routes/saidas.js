const { Router } = require('express');
const prisma = require('../db');
const { hojeStr, validarData } = require('../lib/datas');
const { validarSaida, serializarSaida, resumirSaidas } = require('../lib/saidas');

const router = Router();

function dataUTC(dataStr) {
  return new Date(`${dataStr}T00:00:00.000Z`);
}

function parseId(valor) {
  if (!/^\d+$/.test(String(valor))) return null;
  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return id;
}

router.get('/', async (req, res, next) => {
  try {
    const hoje = hojeStr();
    const inicio = req.query.inicio ? String(req.query.inicio) : req.query.fim ? String(req.query.fim) : hoje;
    const fim = req.query.fim ? String(req.query.fim) : req.query.inicio ? String(req.query.inicio) : hoje;

    if (!validarData(inicio) || !validarData(fim)) {
      return res.status(400).json({ erro: 'Informe datas válidas no formato AAAA-MM-DD.' });
    }
    if (inicio > fim) {
      return res.status(400).json({ erro: 'A data inicial deve ser anterior ou igual à final.' });
    }

    const rows = await prisma.saida.findMany({
      where: { data: { gte: dataUTC(inicio), lte: dataUTC(fim) } },
      orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }, { id: 'desc' }]
    });

    const resumo = resumirSaidas(rows);
    res.json({
      inicio,
      fim,
      saidas: rows.map(serializarSaida),
      total: resumo.total,
      quantidade: resumo.quantidade,
      porForma: resumo.porForma,
      porCategoria: resumo.porCategoria
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const validacao = validarSaida(req.body);
    if (!validacao.ok) return res.status(400).json({ erro: validacao.erro });
    const d = validacao.dados;

    const criada = await prisma.saida.create({
      data: {
        descricao: d.descricao,
        categoria: d.categoria,
        valor: d.valor.toFixed(2),
        data: dataUTC(d.data),
        formaPagamento: d.formaPagamento,
        observacao: d.observacao
      }
    });
    res.status(201).json(serializarSaida(criada));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const validacao = validarSaida(req.body);
    if (!validacao.ok) return res.status(400).json({ erro: validacao.erro });
    const d = validacao.dados;

    const existente = await prisma.saida.findUnique({ where: { id } });
    if (!existente) return res.status(404).json({ erro: 'Saída não encontrada.' });

    const atualizada = await prisma.saida.update({
      where: { id },
      data: {
        descricao: d.descricao,
        categoria: d.categoria,
        valor: d.valor.toFixed(2),
        data: dataUTC(d.data),
        formaPagamento: d.formaPagamento,
        observacao: d.observacao
      }
    });
    res.json(serializarSaida(atualizada));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const existente = await prisma.saida.findUnique({ where: { id } });
    if (!existente) return res.status(404).json({ erro: 'Saída não encontrada.' });

    await prisma.saida.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
