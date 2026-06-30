const prisma = require('../src/db');
const fs = require('fs');
const path = require('path');

function readJSON(file) {
  const p = path.join(__dirname, '..', 'data', file);
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

async function main() {
  const categorias = readJSON('categorias.json');
  const itens = readJSON('itens.json');
  const vendas = readJSON('vendas.json');
  const vendaItens = readJSON('venda_itens.json');

  // Import categorias
  for (const c of categorias) {
    await prisma.categoria.create({
      data: { id: c.id, nome: c.nome },
    });
  }
  console.log('Categorias importadas:', categorias.length);

  // Import itens
  for (const i of itens) {
    await prisma.item.create({
      data: {
        id: i.id,
        nome: i.nome,
        preco: i.preco,
        categoriaId: i.categoriaId,
      },
    });
  }
  console.log('Itens importados:', itens.length);

  // Import vendas
  for (const v of vendas) {
    await prisma.venda.create({
      data: {
        id: v.id,
        total: v.total,
        formaPagamento: v.formaPagamento,
        criadoEm: new Date(v.criadoEm),
      },
    });
  }
  console.log('Vendas importadas:', vendas.length);

  // Import venda_itens
  for (const vi of vendaItens) {
    await prisma.vendaItem.create({
      data: {
        id: vi.id,
        vendaId: vi.vendaId,
        itemId: vi.itemId,
        itemNome: vi.itemNome,
        itemPreco: vi.itemPreco,
        qtd: vi.qtd,
      },
    });
  }
  console.log('VendaItens importados:', vendaItens.length);

  console.log('Importação concluída!');
}

main().catch((err) => {
  console.error('Erro na importação:', err.message);
  process.exit(1);
});
