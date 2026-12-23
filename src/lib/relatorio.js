const { DateTime } = require('luxon');
const { rangeDatas, formatarData } = require('./datas');
const { arredondar, percentual, serializarSaida, dataParaISO } = require('./saidas');

const FORMAS_VENDA = ['Dinheiro', 'Crédito', 'Débito', 'PIX'];

function paraData(valor) {
  if (valor instanceof Date) return valor;
  return new Date(valor);
}

function montarRelatorio({ vendas, saidas, inicio, fim, timezone, geradoEm } = {}) {
  const listaVendas = Array.isArray(vendas) ? vendas : [];
  const listaSaidas = Array.isArray(saidas) ? saidas : [];
  const tz = timezone || 'America/Fortaleza';

  const faturamento = arredondar(listaVendas.reduce((s, v) => s + Number(v.total), 0));
  const totalSaidas = arredondar(listaSaidas.reduce((s, sd) => s + Number(sd.valor), 0));
  const resultado = arredondar(faturamento - totalSaidas);
  const quantidadeVendas = listaVendas.length;
  const quantidadeSaidas = listaSaidas.length;
  const margem = faturamento > 0 ? percentual(resultado, faturamento) : 0;
  const ticketMedio = quantidadeVendas > 0 ? arredondar(faturamento / quantidadeVendas) : 0;

  const dinheiroVendas = arredondar(
    listaVendas
      .filter((v) => v.formaPagamento === 'Dinheiro')
      .reduce((s, v) => s + Number(v.total), 0)
  );
  const saidasDinheiro = arredondar(
    listaSaidas
      .filter((sd) => sd.formaPagamento === 'Dinheiro')
      .reduce((s, sd) => s + Number(sd.valor), 0)
  );
  const dinheiroEsperado = arredondar(dinheiroVendas - saidasDinheiro);

  // Vendas por forma (sempre as 4, na ordem fixa)
  const porFormaMap = new Map(FORMAS_VENDA.map((f) => [f, { total: 0, quantidade: 0 }]));
  for (const v of listaVendas) {
    const forma = v.formaPagamento;
    if (!porFormaMap.has(forma)) {
      porFormaMap.set(forma, { total: 0, quantidade: 0 });
    }
    const g = porFormaMap.get(forma);
    g.total += Number(v.total);
    g.quantidade += 1;
  }
  const porForma = FORMAS_VENDA.map((forma) => {
    const g = porFormaMap.get(forma);
    const total = arredondar(g.total);
    return {
      forma,
      total,
      quantidade: g.quantidade,
      percentual: percentual(total, faturamento)
    };
  });

  // Saídas por forma
  const saidasFormaMap = new Map();
  for (const sd of listaSaidas) {
    const forma = sd.formaPagamento || 'Outros';
    if (!saidasFormaMap.has(forma)) {
      saidasFormaMap.set(forma, { forma, total: 0, quantidade: 0 });
    }
    const g = saidasFormaMap.get(forma);
    g.total += Number(sd.valor);
    g.quantidade += 1;
  }
  const saidasPorForma = Array.from(saidasFormaMap.values())
    .map((g) => {
      const total = arredondar(g.total);
      return { forma: g.forma, total, quantidade: g.quantidade, percentual: percentual(total, totalSaidas) };
    })
    .filter((g) => g.total > 0)
    .sort((a, b) => b.total - a.total || a.forma.localeCompare(b.forma, 'pt-BR'));

  // Saídas por categoria
  const saidasCatMap = new Map();
  for (const sd of listaSaidas) {
    const categoria = sd.categoria || 'Outros';
    if (!saidasCatMap.has(categoria)) {
      saidasCatMap.set(categoria, { categoria, total: 0, quantidade: 0 });
    }
    const g = saidasCatMap.get(categoria);
    g.total += Number(sd.valor);
    g.quantidade += 1;
  }
  const saidasPorCategoria = Array.from(saidasCatMap.values())
    .map((g) => {
      const total = arredondar(g.total);
      return {
        categoria: g.categoria,
        total,
        quantidade: g.quantidade,
        percentual: percentual(total, totalSaidas)
      };
    })
    .filter((g) => g.total > 0)
    .sort((a, b) => b.total - a.total || a.categoria.localeCompare(b.categoria, 'pt-BR'));

  // Itens vendidos
  const itensMap = new Map();
  for (const v of listaVendas) {
    for (const item of v.itens || []) {
      const nome = item.itemNome;
      if (!itensMap.has(nome)) {
        itensMap.set(nome, { nome, quantidade: 0, total: 0 });
      }
      const g = itensMap.get(nome);
      const qtd = Number(item.qtd) || 0;
      g.quantidade += qtd;
      g.total += Number(item.itemPreco) * qtd;
    }
  }
  const porItem = Array.from(itensMap.values())
    .map((g) => {
      const total = arredondar(g.total);
      return {
        nome: g.nome,
        quantidade: g.quantidade,
        total,
        percentual: percentual(total, faturamento)
      };
    })
    // "Mais vendido" é definido pela quantidade de unidades vendidas;
    // o total em reais e o nome servem só como critério de desempate.
    .sort(
      (a, b) =>
        b.quantidade - a.quantidade ||
        b.total - a.total ||
        a.nome.localeCompare(b.nome, 'pt-BR')
    );

  const topItem = porItem.length > 0 ? porItem[0].nome : null;

  // Vendas detalhadas
  const vendasSerializadas = listaVendas
    .map((v) => {
      const criadoEmDate = paraData(v.criadoEm);
      const dtLocal = DateTime.fromJSDate(criadoEmDate).setZone(tz).setLocale('pt-BR');
      return {
        id: v.id,
        total: arredondar(Number(v.total)),
        formaPagamento: v.formaPagamento,
        criadoEm: criadoEmDate.toISOString(),
        dataLocal: dtLocal.toISODate(),
        horaLocal: dtLocal.toFormat('HH:mm'),
        criadoEmFormatado: dtLocal.toFormat('dd/MM/yyyy HH:mm'),
        itens: (v.itens || []).map((i) => {
          const preco = arredondar(Number(i.itemPreco));
          const qtd = Number(i.qtd) || 0;
          return {
            id: i.id,
            itemId: i.itemId,
            itemNome: i.itemNome,
            itemPreco: preco,
            qtd,
            subtotal: arredondar(preco * qtd),
            observacao: i.observacao || null
          };
        })
      };
    })
    .sort((a, b) => {
      const diff = new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
      return diff !== 0 ? diff : b.id - a.id;
    });

  // Saídas detalhadas
  const saidasSerializadas = listaSaidas
    .map(serializarSaida)
    .sort((a, b) => {
      if (a.data !== b.data) return a.data < b.data ? 1 : -1;
      const diff = new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
      return diff !== 0 ? diff : b.id - a.id;
    });

  // Por dia (todos os dias do intervalo)
  const dias = inicio && fim ? rangeDatas(inicio, fim) : [];
  const porDiaMap = new Map(
    dias.map((data) => [data, { data, vendas: 0, saidas: 0, quantidadeVendas: 0 }])
  );
  for (const v of vendasSerializadas) {
    const g = porDiaMap.get(v.dataLocal);
    if (g) {
      g.vendas += v.total;
      g.quantidadeVendas += 1;
    }
  }
  for (const sd of saidasSerializadas) {
    const g = porDiaMap.get(sd.data);
    if (g) g.saidas += sd.valor;
  }
  const porDia = dias.map((data) => {
    const g = porDiaMap.get(data);
    const vendasDia = arredondar(g.vendas);
    const saidasDia = arredondar(g.saidas);
    return {
      data,
      vendas: vendasDia,
      saidas: saidasDia,
      resultado: arredondar(vendasDia - saidasDia),
      quantidadeVendas: g.quantidadeVendas
    };
  });

  const gerado = geradoEm instanceof Date ? geradoEm : geradoEm ? new Date(geradoEm) : new Date();

  return {
    inicio: inicio || null,
    fim: fim || null,
    timezone: tz,
    geradoEm: gerado.toISOString(),
    ehDiaUnico: Boolean(inicio && fim && inicio === fim),
    resumo: {
      faturamento,
      saidas: totalSaidas,
      resultado,
      margem,
      quantidadeVendas,
      ticketMedio,
      quantidadeSaidas,
      dinheiroVendas,
      saidasDinheiro,
      dinheiroEsperado
    },
    porForma,
    saidasPorForma,
    saidasPorCategoria,
    porItem,
    porDia,
    topItem,
    vendas: vendasSerializadas,
    saidas: saidasSerializadas
  };
}

/**
 * Converte o relatório novo para o formato antigo de GET /api/vendas/relatorio.
 */
function montarRelatorioLegado(rel) {
  const porForma = { Dinheiro: 0, Crédito: 0, Débito: 0, PIX: 0 };
  for (const f of rel.porForma) {
    porForma[f.forma] = f.total;
  }

  return {
    vendas: rel.vendas,
    totalPeriodo: rel.resumo.faturamento,
    totalVendas: rel.resumo.quantidadeVendas,
    ticketMedio: rel.resumo.ticketMedio,
    topItem: rel.topItem,
    porForma,
    porItem: rel.porItem.map((i) => ({ nome: i.nome, qtd: i.quantidade, total: i.total }))
  };
}

module.exports = {
  FORMAS_VENDA,
  arredondar,
  percentual,
  dataParaISO,
  formatarData,
  montarRelatorio,
  montarRelatorioLegado
};
