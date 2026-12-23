const { Router } = require('express');
const prisma = require('../db');
const { hojeStr, validarData } = require('../lib/datas');
const { validarCardapioDia, serializarCardapioDia } = require('../lib/cardapioDia');

const router = Router();

function dataUTC(dataStr) {
  return new Date(`${dataStr}T00:00:00.000Z`);
}

router.get('/', async (req, res, next) => {
  try {
    const data = req.query.data ? String(req.query.data) : hojeStr();
    if (!validarData(data)) {
      return res.status(400).json({ erro: 'Informe uma data válida (AAAA-MM-DD).' });
    }
    const row = await prisma.cardapioDia.findUnique({ where: { data: dataUTC(data) } });
    res.json(serializarCardapioDia(row, data));
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const validacao = validarCardapioDia(req.body);
    if (!validacao.ok) return res.status(400).json({ erro: validacao.erro });
    const d = validacao.dados;

    const salvo = await prisma.cardapioDia.upsert({
      where: { data: dataUTC(d.data) },
      create: {
        data: dataUTC(d.data),
        carnes: d.carnes,
        acompanhamentos: d.acompanhamentos
      },
      update: {
        carnes: d.carnes,
        acompanhamentos: d.acompanhamentos
      }
    });
    res.json(serializarCardapioDia(salvo, d.data));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
