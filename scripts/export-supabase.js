const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const client = new Client({
  connectionString: process.env.SUPABASE_DIRECT_URL,
});

async function main() {
  await client.connect();

  const categorias = (await client.query('SELECT * FROM "Categoria"')).rows;
  const itens = (await client.query('SELECT * FROM "Item"')).rows;
  const vendas = (await client.query('SELECT * FROM "Venda"')).rows;
  const vendaItens = (await client.query('SELECT * FROM "VendaItem"')).rows;

  const dir = path.join(__dirname, '..', 'data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(path.join(dir, 'categorias.json'), JSON.stringify(categorias, null, 2));
  fs.writeFileSync(path.join(dir, 'itens.json'), JSON.stringify(itens, null, 2));
  fs.writeFileSync(path.join(dir, 'vendas.json'), JSON.stringify(vendas, null, 2));
  fs.writeFileSync(path.join(dir, 'venda_itens.json'), JSON.stringify(vendaItens, null, 2));

  console.log('Exportação concluída!');
  console.log('  Categorias:', categorias.length);
  console.log('  Itens:', itens.length);
  console.log('  Vendas:', vendas.length);
  console.log('  VendaItens:', vendaItens.length);

  await client.end();
}

main().catch((err) => {
  console.error('Erro na exportação:', err.message);
  process.exit(1);
});
