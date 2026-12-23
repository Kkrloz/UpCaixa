const PDFDocument = require('pdfkit');
const { DateTime } = require('luxon');
const { formatarData, formatarDataLonga } = require('./datas');

// Cores do relatório (paleta fixa: o PDF é sempre claro, independente do tema da tela).
const COR = {
  tinta: '#0f172a',
  texto: '#334155',
  suave: '#64748b',
  linha: '#e2e8f0',
  linhaClara: '#eef2f7',
  fundo: '#f8fafc',
  primaria: '#2563eb',
  primariaClara: '#eff6ff',
  primariaBorda: '#bfdbfe',
  verde: '#0f9d76',
  verdeClaro: '#ecfdf5',
  verdeBorda: '#a7f3d0',
  vermelho: '#dc2626',
  vermelhoClaro: '#fef2f2',
  vermelhoBorda: '#fecaca',
  amarelo: '#d97706',
  pix: '#7c3aed',
  cabecalho: '#0f172a',
  cabecalhoTexto: '#cbd5e1'
};

const PAGE = {
  w: 595.28,
  h: 841.89,
  ml: 42,
  mr: 42,
  mt: 46,
  mb: 54
};

const LARGURA = PAGE.w - PAGE.ml - PAGE.mr;

function arredondar(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function moeda(valor) {
  const n = Number(valor);
  const seguro = Number.isFinite(n) ? arredondar(n) : 0;
  const sinal = seguro < 0 ? '- ' : '';
  const abs = Math.abs(seguro).toFixed(2).replace('.', ',');
  const [inteiro, decimal] = abs.split(',');
  const milhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return sinal + 'R$ ' + milhar + ',' + decimal;
}

function pct(valor) {
  const n = Number(valor);
  return (Number.isFinite(n) ? n : 0).toFixed(1).replace('.', ',') + '%';
}

function corForma(forma) {
  switch (forma) {
    case 'Dinheiro': return COR.verde;
    case 'Crédito': return COR.primaria;
    case 'Débito': return COR.amarelo;
    case 'PIX': return COR.pix;
    default: return COR.suave;
  }
}

function limitarTexto(doc, texto, largura, fonte, tamanho) {
  const original = String(texto === null || texto === undefined ? '' : texto);
  doc.font(fonte).fontSize(tamanho);
  if (doc.widthOfString(original) <= largura) return original;
  const reticencias = '...';
  let cortado = original;
  while (cortado.length > 1 && doc.widthOfString(cortado + reticencias) > largura) {
    cortado = cortado.slice(0, -1);
  }
  return cortado.trimEnd() + reticencias;
}

function formatarDataHora(iso, tz) {
  const dt = DateTime.fromISO(String(iso || ''), { zone: 'utc' });
  if (!dt.isValid) return '';
  const local = dt.setZone(tz || 'America/Fortaleza').setLocale('pt-BR');
  return local.toFormat("dd/MM/yyyy 'às' HH:mm");
}

function subtituloRelatorio(rel) {
  if (rel.ehDiaUnico) return formatarDataLonga(rel.inicio);
  const dias = Array.isArray(rel.porDia) && rel.porDia.length > 1 ? rel.porDia.length : 0;
  const base = formatarData(rel.inicio) + ' a ' + formatarData(rel.fim);
  return dias ? base + '  ·  ' + dias + ' dias' : base;
}

/**
 * Gera o relatório de fechamento em PDF (A4) e retorna um Buffer.
 * @param {object} rel Relatório no formato de montarRelatorio().
 * @param {{ restaurante?: string }} [opcoes]
 * @returns {Promise<Buffer>}
 */
function gerarPdfRelatorio(rel, opcoes = {}) {
  const restaurante = (opcoes.restaurante || 'Self Service Regional').trim() || 'Self Service Regional';
  const titulo = rel.ehDiaUnico ? 'Fechamento do dia' : 'Relatório do período';
  const subtitulo = subtituloRelatorio(rel);
  const geradoTxt = formatarDataHora(rel.geradoEm, rel.timezone);
  const resumo = rel.resumo || {};
  const limiteY = PAGE.h - PAGE.mb;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: PAGE.mt, bottom: PAGE.mb, left: PAGE.ml, right: PAGE.mr },
      bufferPages: true,
      info: {
        Title: titulo + ' - ' + restaurante,
        Author: 'UpCaixa',
        Subject: titulo + ' (' + subtitulo + ')',
        Creator: 'UpCaixa'
      }
    });

    const pedacos = [];
    doc.on('data', (c) => pedacos.push(c));
    doc.on('end', () => resolve(Buffer.concat(pedacos)));
    doc.on('error', reject);

    let y = 0;

    function novaPagina() {
      doc.addPage();
      y = PAGE.mt + 24;
    }

    function espaco(altura) {
      if (y + altura > limiteY) novaPagina();
    }

    function secaoTitulo(texto, nota) {
      espaco(54);
      doc.roundedRect(PAGE.ml, y + 1, 4, 14, 2).fill(COR.primaria);
      doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(12.5)
        .text(texto, PAGE.ml + 12, y, { lineBreak: false });
      if (nota) {
        doc.fillColor(COR.suave).font('Helvetica').fontSize(8.5)
          .text(nota, PAGE.ml, y + 3.5, { width: LARGURA, align: 'right', lineBreak: false });
      }
      y += 24;
    }

    function mensagemVazia(texto) {
      espaco(34);
      doc.roundedRect(PAGE.ml, y, LARGURA, 30, 7).fillAndStroke(COR.fundo, COR.linha);
      doc.fillColor(COR.suave).font('Helvetica-Oblique').fontSize(9)
        .text(texto, PAGE.ml + 12, y + 9, { width: LARGURA - 24 });
      y += 38;
    }

    /* ---------- Cabeçalho da primeira página ---------- */

    doc.rect(0, 0, PAGE.w, 122).fill(COR.cabecalho);
    doc.rect(0, 122, PAGE.w, 4).fill(COR.primaria);

    doc.fillColor('#93c5fd').font('Helvetica-Bold').fontSize(8.5)
      .text(restaurante.toUpperCase(), PAGE.ml, 24, { characterSpacing: 1.1, lineBreak: false });
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(24)
      .text(titulo, PAGE.ml, 41, { lineBreak: false });
    doc.fillColor('#e2e8f0').font('Helvetica').fontSize(10.5)
      .text(subtitulo, PAGE.ml, 77, { width: LARGURA, lineBreak: false });
    doc.fillColor('#94a3b8').font('Helvetica').fontSize(8)
      .text('Gerado em ' + geradoTxt + '  ·  Fuso ' + (rel.timezone || 'America/Fortaleza'),
        PAGE.ml, 99, { width: LARGURA, lineBreak: false });

    y = 146;

    /* ---------- Cartões de resumo ---------- */

    const gapCard = 10;
    const larguraCard = (LARGURA - gapCard * 2) / 3;
    const alturaCard = 78;
    const resultadoPositivo = Number(resumo.resultado) >= 0;
    const cartoes = [
      {
        rotulo: 'FATURAMENTO',
        valor: moeda(resumo.faturamento),
        cor: COR.primaria,
        fundo: COR.primariaClara,
        borda: COR.primariaBorda,
        rodape: resumo.quantidadeVendas + (resumo.quantidadeVendas === 1 ? ' venda registrada' : ' vendas registradas')
      },
      {
        rotulo: 'SAÍDAS',
        valor: moeda(resumo.saidas),
        cor: COR.vermelho,
        fundo: COR.vermelhoClaro,
        borda: COR.vermelhoBorda,
        rodape: resumo.quantidadeSaidas + (resumo.quantidadeSaidas === 1 ? ' lançamento' : ' lançamentos')
      },
      {
        rotulo: 'RESULTADO',
        valor: moeda(resumo.resultado),
        cor: resultadoPositivo ? COR.verde : COR.vermelho,
        fundo: resultadoPositivo ? COR.verdeClaro : COR.vermelhoClaro,
        borda: resultadoPositivo ? COR.verdeBorda : COR.vermelhoBorda,
        rodape: 'Margem de ' + pct(resumo.margem)
      }
    ];

    cartoes.forEach((card, i) => {
      const x = PAGE.ml + i * (larguraCard + gapCard);
      doc.roundedRect(x, y, larguraCard, alturaCard, 9).fillAndStroke(card.fundo, card.borda);
      doc.fillColor(card.cor).font('Helvetica-Bold').fontSize(7.8)
        .text(card.rotulo, x + 12, y + 11, { width: larguraCard - 24, characterSpacing: 0.6, lineBreak: false });
      let tamanho = 17.5;
      doc.font('Helvetica-Bold');
      while (tamanho > 11 && doc.fontSize(tamanho).widthOfString(card.valor) > larguraCard - 24) {
        tamanho -= 0.5;
      }
      doc.fillColor(card.cor).font('Helvetica-Bold').fontSize(tamanho)
        .text(card.valor, x + 12, y + 26, { width: larguraCard - 24, lineBreak: false });
      doc.fillColor(COR.suave).font('Helvetica').fontSize(7.8)
        .text(card.rodape, x + 12, y + 55, { width: larguraCard - 24, lineBreak: false });
    });

    y += alturaCard + 12;

    /* ---------- Faixa de indicadores ---------- */

    doc.roundedRect(PAGE.ml, y, LARGURA, 40, 8).fillAndStroke(COR.fundo, COR.linha);
    const indicadores = [
      ['VENDAS', String(resumo.quantidadeVendas || 0)],
      ['TICKET MÉDIO', moeda(resumo.ticketMedio)],
      ['MARGEM', pct(resumo.margem)],
      ['Nº DE SAÍDAS', String(resumo.quantidadeSaidas || 0)]
    ];
    const larguraInd = LARGURA / indicadores.length;
    indicadores.forEach(([rotulo, valor], i) => {
      const x = PAGE.ml + i * larguraInd;
      if (i > 0) {
        doc.moveTo(x, y + 9).lineTo(x, y + 31).lineWidth(0.6).strokeColor(COR.linha).stroke();
      }
      doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(7)
        .text(rotulo, x + 14, y + 9, { width: larguraInd - 20, characterSpacing: 0.4, lineBreak: false });
      doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(11.5)
        .text(valor, x + 14, y + 20, { width: larguraInd - 20, lineBreak: false });
    });

    y += 56;

    const semMovimento = !resumo.quantidadeVendas && !resumo.quantidadeSaidas;
    if (semMovimento) {
      mensagemVazia('Nenhuma venda ou saída registrada neste período.');
    }

    /* ---------- Vendas por forma de pagamento ---------- */

    const linhasForma = (rel.porForma || []).map((f) => ({
      rotulo: f.forma,
      valor: Number(f.total) || 0,
      quantidade: Number(f.quantidade) || 0,
      percentual: Number(f.percentual) || 0,
      cor: corForma(f.forma)
    }));

    if (linhasForma.length > 0) {
      espaco(24 + 18 + linhasForma.length * 24 + 14);
      secaoTitulo('Vendas por forma de pagamento', 'Participação no faturamento');
      const base = Number(resumo.faturamento) || 0;
      const xRotulo = PAGE.ml;
      const xBarra = PAGE.ml + 96;
      const xValor = PAGE.ml + LARGURA - 118;
      const larguraBarra = Math.max(60, xValor - 12 - xBarra);
      const xQtd = xValor + 82;
      const xPct = xValor + 110;

      doc.rect(PAGE.ml, y, LARGURA, 18).fill(COR.fundo);
      doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(7)
        .text('FORMA', xRotulo + 4, y + 6, { lineBreak: false })
        .text('PARTICIPAÇÃO', xBarra, y + 6, { lineBreak: false })
        .text('VALOR', xValor, y + 6, { width: 76, align: 'right', lineBreak: false })
        .text('QTD', xQtd, y + 6, { width: 24, align: 'right', lineBreak: false })
        .text('%', xPct, y + 6, { width: 34, align: 'right', lineBreak: false });
      y += 18;

      linhasForma.forEach((linha) => {
        espaco(24);
        const vazia = linha.valor <= 0;
        doc.fillColor(linha.cor).circle(xRotulo + 6, y + 12, 3).fill();
        doc.fillColor(vazia ? COR.suave : COR.tinta).font('Helvetica-Bold').fontSize(9.5)
          .text(linha.rotulo, xRotulo + 15, y + 7, { width: 82, lineBreak: false });

        doc.roundedRect(xBarra, y + 9, larguraBarra, 7, 3.5).fill(COR.linhaClara);
        if (!vazia && base > 0) {
          const preenchida = Math.max(4, Math.min(larguraBarra, (linha.valor / base) * larguraBarra));
          doc.roundedRect(xBarra, y + 9, preenchida, 7, 3.5).fill(linha.cor);
        } else if (!vazia) {
          doc.roundedRect(xBarra, y + 9, 4, 7, 3.5).fill(linha.cor);
        }

        doc.fillColor(vazia ? COR.suave : COR.tinta).font('Helvetica-Bold').fontSize(9.5)
          .text(moeda(linha.valor), xValor, y + 7, { width: 76, align: 'right', lineBreak: false });
        doc.fillColor(COR.suave).font('Helvetica').fontSize(9)
          .text(String(linha.quantidade), xQtd, y + 7, { width: 24, align: 'right', lineBreak: false })
          .text(pct(linha.percentual), xPct, y + 7, { width: 34, align: 'right', lineBreak: false });
        doc.moveTo(PAGE.ml, y + 23).lineTo(PAGE.ml + LARGURA, y + 23).lineWidth(0.5).strokeColor(COR.linhaClara).stroke();
        y += 24;
      });

      y += 14;
    }

    /* ---------- Conferência de dinheiro (dia único) ---------- */

    if (rel.ehDiaUnico) {
      espaco(160);
      secaoTitulo('Conferência de dinheiro', 'Não inclui fundo de troco');
      const alturaBox = 104;
      const positivo = Number(resumo.dinheiroEsperado) >= 0;
      doc.roundedRect(PAGE.ml, y, LARGURA, alturaBox, 9)
        .fillAndStroke(positivo ? COR.verdeClaro : COR.vermelhoClaro, positivo ? COR.verdeBorda : COR.vermelhoBorda);

      doc.fillColor(COR.texto).font('Helvetica').fontSize(9.5)
        .text('Vendas em dinheiro', PAGE.ml + 14, y + 13, { lineBreak: false });
      doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(9.5)
        .text('+ ' + moeda(resumo.dinheiroVendas), PAGE.ml, y + 13, { width: LARGURA - 14, align: 'right', lineBreak: false });

      doc.fillColor(COR.texto).font('Helvetica').fontSize(9.5)
        .text('(-) Saídas pagas em dinheiro', PAGE.ml + 14, y + 31, { lineBreak: false });
      doc.fillColor(COR.vermelho).font('Helvetica-Bold').fontSize(9.5)
        .text('- ' + moeda(resumo.saidasDinheiro), PAGE.ml, y + 31, { width: LARGURA - 14, align: 'right', lineBreak: false });

      doc.moveTo(PAGE.ml + 14, y + 51).lineTo(PAGE.ml + LARGURA - 14, y + 51).lineWidth(0.7)
        .strokeColor(positivo ? COR.verdeBorda : COR.vermelhoBorda).stroke();

      doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(10.5)
        .text('Dinheiro esperado na gaveta', PAGE.ml + 14, y + 65, { lineBreak: false });
      doc.fillColor(positivo ? COR.verde : COR.vermelho).font('Helvetica-Bold').fontSize(16)
        .text(moeda(resumo.dinheiroEsperado), PAGE.ml, y + 60, { width: LARGURA - 14, align: 'right', lineBreak: false });

      y += alturaBox + 18;
    }

    /* ---------- Itens mais vendidos ---------- */

    const itens = Array.isArray(rel.porItem) ? rel.porItem : [];
    if (itens.length > 0) {
      const topItens = itens.slice(0, 12);
      const mostrarTop = itens.length > topItens.length;
      espaco(24 + 18 + Math.min(topItens.length, 4) * 22 + 16);
      secaoTitulo('Itens mais vendidos', mostrarTop ? 'Top 12 por faturamento' : 'Por faturamento');

      const colunas = [
        { titulo: '#', x: PAGE.ml + 6, w: 20, align: 'left' },
        { titulo: 'ITEM', x: PAGE.ml + 28, w: 292, align: 'left' },
        { titulo: 'QTD', x: PAGE.ml + 322, w: 40, align: 'right' },
        { titulo: 'TOTAL', x: PAGE.ml + 372, w: 76, align: 'right' },
        { titulo: '%', x: PAGE.ml + 454, w: 38, align: 'right' }
      ];

      function cabecalhoItens() {
        doc.rect(PAGE.ml, y, LARGURA, 18).fill(COR.fundo);
        doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(7);
        colunas.forEach((c) => {
          doc.text(c.titulo, c.x, y + 6, { width: c.w, align: c.align, lineBreak: false });
        });
        y += 18;
      }

      cabecalhoItens();
      topItens.forEach((item, i) => {
        if (y + 22 > limiteY) {
          novaPagina();
          cabecalhoItens();
        }
        if (i % 2 === 1) doc.rect(PAGE.ml, y, LARGURA, 22).fill('#fbfcfe');
        const baseY = y + 6;
        doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(8.5)
          .text(String(i + 1), colunas[0].x, baseY, { width: colunas[0].w, align: 'left', lineBreak: false });
        const nome = limitarTexto(doc, item.nome, colunas[1].w - 4, 'Helvetica', 9);
        doc.fillColor(COR.tinta).font('Helvetica').fontSize(9)
          .text(nome, colunas[1].x, baseY, { width: colunas[1].w, align: 'left', lineBreak: false });
        doc.fillColor(COR.texto).font('Helvetica').fontSize(9)
          .text(String(item.quantidade), colunas[2].x, baseY, { width: colunas[2].w, align: 'right', lineBreak: false });
        doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(9)
          .text(moeda(item.total), colunas[3].x, baseY, { width: colunas[3].w, align: 'right', lineBreak: false });
        doc.fillColor(COR.suave).font('Helvetica').fontSize(8.5)
          .text(pct(item.percentual), colunas[4].x, baseY, { width: colunas[4].w, align: 'right', lineBreak: false });
        doc.moveTo(PAGE.ml, y + 21.5).lineTo(PAGE.ml + LARGURA, y + 21.5).lineWidth(0.5).strokeColor(COR.linhaClara).stroke();
        y += 22;
      });
      y += 16;
    }

    /* ---------- Saídas por categoria ---------- */

    const categoriasSaida = Array.isArray(rel.saidasPorCategoria) ? rel.saidasPorCategoria : [];
    if (categoriasSaida.length > 0) {
      espaco(24 + 18 + Math.min(categoriasSaida.length, 2) * 24 + 14);
      secaoTitulo('Saídas por categoria', 'Participação nas saídas');
      const baseSaidas = Number(resumo.saidas) || 0;
      const xRotulo = PAGE.ml;
      const xBarra = PAGE.ml + 110;
      const xValor = PAGE.ml + LARGURA - 110;
      const larguraBarra = Math.max(60, xValor - 12 - xBarra);
      const xQtd = xValor + 78;
      const xPct = xValor + 106;

      function cabecalhoCategorias() {
        doc.rect(PAGE.ml, y, LARGURA, 18).fill(COR.fundo);
        doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(7)
          .text('CATEGORIA', xRotulo + 4, y + 6, { lineBreak: false })
          .text('PARTICIPAÇÃO', xBarra, y + 6, { lineBreak: false })
          .text('VALOR', xValor, y + 6, { width: 74, align: 'right', lineBreak: false })
          .text('QTD', xQtd, y + 6, { width: 24, align: 'right', lineBreak: false })
          .text('%', xPct, y + 6, { width: 34, align: 'right', lineBreak: false });
        y += 18;
      }

      cabecalhoCategorias();
      categoriasSaida.forEach((cat) => {
        if (y + 24 > limiteY) {
          novaPagina();
          cabecalhoCategorias();
        }
        doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(9.5)
          .text(limitarTexto(doc, cat.categoria, 98, 'Helvetica-Bold', 9.5), xRotulo + 4, y + 7, { lineBreak: false });
        doc.roundedRect(xBarra, y + 9, larguraBarra, 7, 3.5).fill(COR.linhaClara);
        if (baseSaidas > 0) {
          const preenchida = Math.max(4, Math.min(larguraBarra, (Number(cat.total) / baseSaidas) * larguraBarra));
          doc.roundedRect(xBarra, y + 9, preenchida, 7, 3.5).fill(COR.vermelho);
        }
        doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(9.5)
          .text(moeda(cat.total), xValor, y + 7, { width: 74, align: 'right', lineBreak: false });
        doc.fillColor(COR.suave).font('Helvetica').fontSize(9)
          .text(String(cat.quantidade), xQtd, y + 7, { width: 24, align: 'right', lineBreak: false })
          .text(pct(cat.percentual), xPct, y + 7, { width: 34, align: 'right', lineBreak: false });
        doc.moveTo(PAGE.ml, y + 23).lineTo(PAGE.ml + LARGURA, y + 23).lineWidth(0.5).strokeColor(COR.linhaClara).stroke();
        y += 24;
      });
      y += 14;
    }

    /* ---------- Resumo por dia (período) ---------- */

    const porDia = Array.isArray(rel.porDia) ? rel.porDia : [];
    if (!rel.ehDiaUnico && porDia.length > 0) {
      const multiDia = porDia.length > 1;
      secaoTitulo('Resumo por dia', porDia.length + (porDia.length === 1 ? ' dia' : ' dias'));

      const colunasDia = [
        { titulo: 'DATA', x: PAGE.ml + 6, w: 72, align: 'left' },
        { titulo: 'FATURAMENTO', x: PAGE.ml + 184, w: 78, align: 'right' },
        { titulo: 'SAÍDAS', x: PAGE.ml + 272, w: 74, align: 'right' },
        { titulo: 'RESULTADO', x: PAGE.ml + 356, w: 76, align: 'right' },
        { titulo: 'VENDAS', x: PAGE.ml + 442, w: 62, align: 'right' }
      ];

      function cabecalhoDia() {
        doc.rect(PAGE.ml, y, LARGURA, 18).fill(COR.fundo);
        doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(7);
        colunasDia.forEach((c) => {
          doc.text(c.titulo, c.x, y + 6, { width: c.w, align: c.align, lineBreak: false });
        });
        y += 18;
      }

      cabecalhoDia();
      porDia.forEach((dia, i) => {
        if (y + 21 > limiteY) {
          novaPagina();
          cabecalhoDia();
        }
        const zero = !dia.vendas && !dia.saidas && !dia.quantidadeVendas;
        if (i % 2 === 1) doc.rect(PAGE.ml, y, LARGURA, 21).fill('#fbfcfe');
        const baseY = y + 6;
        doc.fillColor(zero ? COR.suave : COR.tinta).font('Helvetica').fontSize(9)
          .text(formatarData(dia.data), colunasDia[0].x, baseY, { width: colunasDia[0].w, align: 'left', lineBreak: false });
        doc.fillColor(zero ? COR.suave : COR.tinta).font('Helvetica-Bold').fontSize(9)
          .text(moeda(dia.vendas), colunasDia[1].x, baseY, { width: colunasDia[1].w, align: 'right', lineBreak: false })
          .fillColor(zero ? COR.suave : COR.vermelho)
          .text(moeda(dia.saidas), colunasDia[2].x, baseY, { width: colunasDia[2].w, align: 'right', lineBreak: false })
          .fillColor(zero ? COR.suave : dia.resultado >= 0 ? COR.verde : COR.vermelho)
          .text(moeda(dia.resultado), colunasDia[3].x, baseY, { width: colunasDia[3].w, align: 'right', lineBreak: false });
        doc.fillColor(COR.suave).font('Helvetica').fontSize(9)
          .text(String(dia.quantidadeVendas), colunasDia[4].x, baseY, { width: colunasDia[4].w, align: 'right', lineBreak: false });
        doc.moveTo(PAGE.ml, y + 20.5).lineTo(PAGE.ml + LARGURA, y + 20.5).lineWidth(0.5).strokeColor(COR.linhaClara).stroke();
        y += 21;
      });

      if (multiDia) {
        espaco(24);
        doc.moveTo(PAGE.ml, y + 3).lineTo(PAGE.ml + LARGURA, y + 3).lineWidth(0.8).strokeColor(COR.linha).stroke();
        y += 8;
        doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(9.5)
          .text('Total do período', PAGE.ml + 6, y, { lineBreak: false })
          .text(moeda(resumo.faturamento), colunasDia[1].x, y, { width: colunasDia[1].w, align: 'right', lineBreak: false })
          .fillColor(COR.vermelho)
          .text(moeda(resumo.saidas), colunasDia[2].x, y, { width: colunasDia[2].w, align: 'right', lineBreak: false })
          .fillColor(resultadoPositivo ? COR.verde : COR.vermelho)
          .text(moeda(resumo.resultado), colunasDia[3].x, y, { width: colunasDia[3].w, align: 'right', lineBreak: false });
        doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(9.5)
          .text(String(resumo.quantidadeVendas), colunasDia[4].x, y, { width: colunasDia[4].w, align: 'right', lineBreak: false });
        y += 18;
      }
      y += 14;
    }

    /* ---------- Saídas detalhadas ---------- */

    const saidas = Array.isArray(rel.saidas) ? rel.saidas : [];
    if (saidas.length > 0) {
      secaoTitulo('Saídas detalhadas', saidas.length + (saidas.length === 1 ? ' lançamento' : ' lançamentos'));
      saidas.forEach((s) => {
        espaco(34);
        const valor = moeda(s.valor);
        doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(9)
          .text(limitarTexto(doc, s.descricao, LARGURA - 92, 'Helvetica-Bold', 9), PAGE.ml, y, { lineBreak: false });
        doc.fillColor(COR.vermelho).font('Helvetica-Bold').fontSize(9)
          .text(valor, PAGE.ml, y, { width: LARGURA, align: 'right', lineBreak: false });
        y += 12;
        const metaBase = (s.dataFormatada || formatarData(s.data)) + '  ·  ' + (s.categoria || 'Outros') + '  ·  ' + (s.formaPagamento || 'Outros');
        const meta = s.observacao ? metaBase + '  ·  ' + s.observacao : metaBase;
        doc.fillColor(COR.suave).font('Helvetica').fontSize(7.8)
          .text(limitarTexto(doc, meta, LARGURA, 'Helvetica', 7.8), PAGE.ml, y, { lineBreak: false });
        y += 12;
        doc.moveTo(PAGE.ml, y).lineTo(PAGE.ml + LARGURA, y).lineWidth(0.5).strokeColor(COR.linhaClara).stroke();
        y += 8;
      });
      y += 8;
    }

    /* ---------- Vendas detalhadas ---------- */

    const vendas = Array.isArray(rel.vendas) ? rel.vendas : [];
    if (vendas.length > 0) {
      secaoTitulo('Vendas detalhadas', vendas.length + (vendas.length === 1 ? ' venda' : ' vendas'));
      vendas.forEach((v) => {
        const itensTxt = (v.itens || []).map((i) => {
          const obs = i.observacao ? ' (obs.: ' + i.observacao + ')' : '';
          return i.qtd + 'x ' + i.itemNome + obs;
        }).join('  ·  ') || 'Sem itens';
        doc.font('Helvetica').fontSize(7.8);
        const alturaItens = Math.min(doc.heightOfString(itensTxt, { width: LARGURA }), 20);
        if (y + 12 + alturaItens + 14 > limiteY) novaPagina();
        const esquerda = formatarData(v.dataLocal) + ' ' + v.horaLocal + '  ·  Venda #' + v.id;
        doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(9)
          .text(esquerda, PAGE.ml, y, { lineBreak: false });
        doc.fillColor(COR.primaria).font('Helvetica-Bold').fontSize(9)
          .text(v.formaPagamento + '  ·  ' + moeda(v.total), PAGE.ml, y, { width: LARGURA, align: 'right', lineBreak: false });
        y += 12;
        doc.fillColor(COR.suave).font('Helvetica').fontSize(7.8)
          .text(itensTxt, PAGE.ml, y, { width: LARGURA, height: 20, ellipsis: true });
        y += alturaItens + 2;
        doc.moveTo(PAGE.ml, y).lineTo(PAGE.ml + LARGURA, y).lineWidth(0.5).strokeColor(COR.linhaClara).stroke();
        y += 8;
      });
    }

    /* ---------- Cabeçalho de continuação e rodapé em todas as páginas ---------- */

    const intervalo = doc.bufferedPageRange();
    const totalPaginas = intervalo.count;

    for (let i = 0; i < totalPaginas; i++) {
      doc.switchToPage(intervalo.start + i);
      const margemInferiorOriginal = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;

      if (i > 0) {
        doc.fillColor(COR.suave).font('Helvetica-Bold').fontSize(7.5)
          .text(restaurante, PAGE.ml, 28, { lineBreak: false });
        doc.fillColor(COR.suave).font('Helvetica').fontSize(7.5)
          .text(titulo + '  ·  ' + subtitulo, PAGE.ml, 28, { width: LARGURA, align: 'right', lineBreak: false });
        doc.moveTo(PAGE.ml, 42).lineTo(PAGE.ml + LARGURA, 42).lineWidth(0.6).strokeColor(COR.linha).stroke();
      }

      const yRodape = PAGE.h - 38;
      doc.moveTo(PAGE.ml, yRodape - 10).lineTo(PAGE.ml + LARGURA, yRodape - 10).lineWidth(0.6)
        .strokeColor(COR.linha).stroke();
      doc.fillColor(COR.suave).font('Helvetica').fontSize(7.3)
        .text(
          'UpCaixa  ·  ' + restaurante + '  ·  Gerado em ' + geradoTxt,
          PAGE.ml,
          yRodape,
          { lineBreak: false, width: LARGURA - 80 }
        );
      doc.fillColor(COR.suave).font('Helvetica').fontSize(7.3)
        .text('Página ' + (i + 1) + ' de ' + totalPaginas, PAGE.ml, yRodape, {
          width: LARGURA,
          align: 'right',
          lineBreak: false
        });

      doc.page.margins.bottom = margemInferiorOriginal;
    }

    doc.end();
  });
}

module.exports = {
  gerarPdfRelatorio,
  moeda,
  pct
};
