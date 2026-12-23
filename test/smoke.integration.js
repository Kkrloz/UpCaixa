/*
 * Smoke test de integração do UpCaixa.
 *
 * Pré-requisitos:
 *   - servidor rodando (ex.: PORT=3100 npm run dev) apontando para um banco de TESTE
 *   - BASE_URL, LOGIN_EMAIL e LOGIN_SENHA no ambiente
 *
 * Uso:
 *   BASE_URL=http://127.0.0.1:3100 LOGIN_EMAIL="admin@restaurante.com" LOGIN_SENHA="sua-senha" node test/smoke.integration.js
 *
 * Este arquivo NÃO é executado por `npm test` (o glob é test/*.test.js).
 */
const assert = require('node:assert/strict');

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:3100').replace(/\/$/, '');
const EMAIL = process.env.LOGIN_EMAIL || 'admin@restaurante.com';
const SENHA = process.env.LOGIN_SENHA;
if (!SENHA) {
  console.error('Defina LOGIN_SENHA no ambiente.');
  process.exit(1);
}

const jar = new Map();

function guardarCookies(res) {
  const lista = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const raw of lista) {
    const par = raw.split(';')[0];
    const idx = par.indexOf('=');
    if (idx < 0) continue;
    const nome = par.slice(0, idx).trim();
    const valor = par.slice(idx + 1).trim();
    if (!valor) jar.delete(nome);
    else jar.set(nome, valor);
  }
}

function cookieHeader() {
  return Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
}

async function req(path, options = {}) {
  const headers = Object.assign({}, options.headers || {});
  if (jar.size > 0) headers.Cookie = cookieHeader();
  const res = await fetch(BASE + path, {
    method: options.method || 'GET',
    headers,
    body: options.body,
    redirect: 'manual'
  });
  guardarCookies(res);
  return res;
}

async function json(res) {
  const txt = await res.text();
  try { return JSON.parse(txt); } catch (e) { return { _texto: txt }; }
}

function extrairCsrf(html) {
  const meta = html.match(/name="csrf-token" content="([a-f0-9]+)"/);
  if (meta) return meta[1];
  const input = html.match(/name="_csrf" value="([a-f0-9]+)"/);
  return input ? input[1] : '';
}

function hojeFortaleza() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.TIMEZONE || 'America/Fortaleza',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
}

let passos = 0;
function ok(msg) {
  passos += 1;
  console.log(`  ok ${String(passos).padStart(2, '0')} - ${msg}`);
}

async function main() {
  console.log(`Smoke test em ${BASE}`);

  // 1. Ping público, sem banco
  let res = await req('/api/ping');
  assert.equal(res.status, 200);
  assert.deepEqual(await json(res), { ok: true });
  ok('/api/ping público responde { ok: true }');

  // 2. API protegida sem sessão
  res = await req('/api/saidas');
  assert.equal(res.status, 401);
  assert.equal((await json(res)).erro, 'Não autenticado.');
  ok('/api/saidas sem sessão retorna 401');

  res = await req('/api/relatorios');
  assert.equal(res.status, 401);
  ok('/api/relatorios sem sessão retorna 401');

  res = await req('/api/vendas/relatorio');
  assert.equal(res.status, 401);
  ok('/api/vendas/relatorio sem sessão retorna 401');

  // 3. Página protegida redireciona para login
  res = await req('/saidas');
  assert.equal(res.status, 302);
  assert.match(res.headers.get('location'), /^\/login\?redirect=%2Fsaidas/);
  ok('página protegida redireciona para /login?redirect=');

  // 4. GET /login entrega cookie anônimo e CSRF
  res = await req('/login?redirect=//evil.com');
  assert.equal(res.status, 200);
  let loginHtml = await res.text();
  const csrfAnon = extrairCsrf(loginHtml);
  assert.match(csrfAnon, /^[a-f0-9]{64}$/);
  assert.match(loginHtml, /name="email"/);
  assert.match(loginHtml, /value="\/"/); // redirect inseguro neutralizado
  ok('GET /login gera CSRF e neutraliza redirect externo');

  // 5. Login sem CSRF -> 403
  res = await req('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `email=${encodeURIComponent(EMAIL)}&senha=${encodeURIComponent(SENHA)}&redirect=%2F`
  });
  assert.equal(res.status, 403);
  ok('POST /login sem CSRF retorna 403');

  // 6. Senha errada -> 401
  res = await req('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `_csrf=${csrfAnon}&email=${encodeURIComponent(EMAIL)}&senha=senha-errada-xyz&redirect=%2Fsaidas`
  });
  assert.equal(res.status, 401);
  loginHtml = await res.text();
  assert.match(loginHtml, /E-mail ou senha incorretos/);
  assert.match(loginHtml, /name="redirect" value="\/saidas"/);
  ok('login com senha errada retorna 401 e preserva redirect');

  // 6b. E-mail errado com senha correta -> 401
  const csrfAposSenhaErrada = extrairCsrf(loginHtml) || csrfAnon;
  res = await req('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `_csrf=${csrfAposSenhaErrada}&email=outro%40restaurante.com&senha=${encodeURIComponent(SENHA)}&redirect=%2Fsaidas`
  });
  assert.equal(res.status, 401);
  loginHtml = await res.text();
  assert.match(loginHtml, /E-mail ou senha incorretos/);
  ok('login com e-mail errado retorna 401');

  // 7. E-mail e senha corretos -> 302 + sessão autenticada + rotação de CSRF
  const csrfAtual = extrairCsrf(loginHtml) || csrfAposSenhaErrada;
  res = await req('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `_csrf=${csrfAtual}&email=${encodeURIComponent(EMAIL)}&senha=${encodeURIComponent(SENHA)}&redirect=%2Fsaidas&lembrar=1`
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/saidas');
  ok('login correto retorna 302 para /saidas com lembrar=1');

  // 8. Páginas autenticadas
  res = await req('/');
  assert.equal(res.status, 200);
  const caixaHtml = await res.text();
  assert.match(caixaHtml, /Self Service Regional/);
  assert.match(caixaHtml, /name="csrf-token" content="[a-f0-9]{64}"/);
  assert.match(caixaHtml, /Saídas do dia/);
  assert.match(caixaHtml, /id="formSaidaRapida"/);
  assert.match(caixaHtml, /Tabela de preços/);
  const csrf = extrairCsrf(caixaHtml);
  assert.ok(csrf && csrf !== csrfAnon, 'CSRF deve ser rotacionado no login');
  ok('GET / autenticado renderiza Caixa com marca, painel de saídas e novo CSRF');

  for (const [rota, esperado] of [
    ['/cardapio', 'Tabela de preços'],
    ['/saidas', 'Saídas do dia'],
    ['/relatorios', 'Relatórios']
  ]) {
    res = await req(rota);
    assert.equal(res.status, 200, rota);
    const html = await res.text();
    assert.match(html, new RegExp(esperado));
    if (rota === '/cardapio') {
      assert.match(html, /Cardápio do dia/);
      assert.doesNotMatch(html, /Gerenciar Cardápio/);
    }
    if (rota === '/relatorios') {
      assert.match(html, /id="btnPdf"/);
      assert.match(html, /Baixar PDF/);
    }
    ok(`GET ${rota} autenticado retorna 200`);
  }

  // 9. GET /login autenticado com redirect inseguro volta para /
  res = await req('/login?redirect=//evil.com');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/');
  ok('GET /login autenticado com redirect externo vai para /');

  // 10. API autenticada + CSRF
  res = await req('/api/saidas');
  assert.equal(res.status, 200);
  const listaInicial = await json(res);
  assert.ok(Array.isArray(listaInicial.saidas));
  ok('GET /api/saidas autenticado retorna 200');

  const hoje = hojeFortaleza();
  const payloadSaida = {
    descricao: 'Smoke test hortifruti',
    categoria: 'Insumos',
    valor: '12,34',
    data: hoje,
    formaPagamento: 'Dinheiro',
    observacao: 'criada pelo smoke test'
  };

  res = await req('/api/saidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payloadSaida)
  });
  assert.equal(res.status, 403);
  ok('POST /api/saidas sem CSRF retorna 403');

  res = await req('/api/saidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify(payloadSaida)
  });
  assert.equal(res.status, 201, JSON.stringify(await res.clone().json().catch(() => ({}))));
  const saidaCriada = await json(res);
  assert.equal(saidaCriada.valor, 12.34);
  assert.equal(saidaCriada.data, hoje);
  assert.equal(saidaCriada.formaPagamento, 'Dinheiro');
  assert.equal(saidaCriada.observacao, 'criada pelo smoke test');
  ok('POST /api/saidas com CSRF cria saída (201)');

  res = await req('/api/saidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ ...payloadSaida, valor: 0, data: '2026-02-31' })
  });
  assert.equal(res.status, 400);
  ok('POST /api/saidas inválida retorna 400');

  res = await req(`/api/saidas?inicio=${hoje}&fim=${hoje}`);
  assert.equal(res.status, 200);
  let lista = await json(res);
  assert.ok(lista.saidas.some((s) => s.id === saidaCriada.id));
  assert.equal(lista.inicio, hoje);
  assert.ok(lista.total >= 12.34);
  ok('GET /api/saidas filtra por data e inclui a saída criada');

  res = await req(`/api/saidas/${saidaCriada.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ ...payloadSaida, descricao: 'Smoke test atualizado', valor: '20,00', formaPagamento: 'PIX' })
  });
  assert.equal(res.status, 200);
  const saidaAtualizada = await json(res);
  assert.equal(saidaAtualizada.descricao, 'Smoke test atualizado');
  assert.equal(saidaAtualizada.valor, 20);
  assert.equal(saidaAtualizada.formaPagamento, 'PIX');
  ok('PUT /api/saidas/:id atualiza a saída');

  res = await req('/api/saidas/99999999', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify(payloadSaida) });
  assert.equal(res.status, 404);
  ok('PUT /api/saidas/:id inexistente retorna 404');

  res = await req('/api/saidas/abc', { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
  assert.equal(res.status, 400);
  ok('DELETE /api/saidas/:id inválido retorna 400');

  // 11. Venda + relatórios
  res = await req('/api/categorias', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ nome: 'Smoke Test ' + Date.now() })
  });
  assert.ok(res.status === 200 || res.status === 201, 'categoria: ' + res.status);
  const categoria = await json(res);

  res = await req('/api/itens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ nome: 'Item Smoke ' + Date.now(), preco: 10.5, categoriaId: categoria.id })
  });
  assert.ok(res.status === 200 || res.status === 201, 'item: ' + res.status);
  const item = await json(res);
  ok('categoria e item criados para o teste de venda');

  res = await req('/api/vendas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ formaPagamento: 'Dinheiro', itens: [{ itemId: item.id, qtd: 2, observacao: 'sem cebola' }, { itemId: item.id, qtd: 1 }] })
  });
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json().catch(() => ({}))));
  const venda = await json(res);
  assert.equal(Number(venda.total), 31.5);
  assert.equal(venda.itens.length, 1, 'itens repetidos devem ser consolidados');
  assert.equal(venda.itens[0].qtd, 3);
  assert.equal(venda.itens[0].observacao, 'sem cebola');
  ok('POST /api/vendas consolida itens e calcula total no servidor');

  res = await req('/api/vendas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ formaPagamento: 'Cheque', itens: [{ itemId: item.id, qtd: 1 }] })
  });
  assert.equal(res.status, 400);
  ok('POST /api/vendas com forma inválida retorna 400');

  res = await req('/api/vendas/ultima');
  assert.equal(res.status, 200);
  const ultima = await json(res);
  assert.ok(ultima && ultima.id === venda.id);
  ok('GET /api/vendas/ultima retorna a venda criada');

  res = await req(`/api/relatorios?inicio=${hoje}&fim=${hoje}`);
  assert.equal(res.status, 200);
  const rel = await json(res);
  assert.equal(rel.inicio, hoje);
  assert.equal(rel.fim, hoje);
  assert.equal(rel.ehDiaUnico, true);
  assert.equal(rel.timezone, process.env.TIMEZONE || 'America/Fortaleza');
  assert.deepEqual(rel.porForma.map((f) => f.forma), ['Dinheiro', 'Crédito', 'Débito', 'PIX']);
  assert.ok(rel.resumo.quantidadeVendas >= 1);
  assert.ok(rel.resumo.faturamento >= 31.5);
  assert.ok(rel.resumo.quantidadeSaidas >= 1);
  assert.equal(rel.resumo.resultado, Math.round((rel.resumo.faturamento - rel.resumo.saidas + Number.EPSILON) * 100) / 100);
  assert.ok(rel.vendas.some((v) => v.id === venda.id && v.dataLocal === hoje));
  assert.ok(rel.saidas.some((s) => s.id === saidaCriada.id));
  assert.ok(rel.porItem.some((i) => i.nome === item.nome && i.quantidade >= 3));
  assert.equal(rel.porDia.length, 1);
  ok('GET /api/relatorios retorna contrato completo para o dia');

  res = await req(`/api/relatorios?inicio=${hoje}&fim=2020-01-01`);
  assert.equal(res.status, 400);
  res = await req('/api/relatorios?inicio=2020-01-01&fim=2022-01-01');
  assert.equal(res.status, 400);
  res = await req('/api/relatorios?inicio=2026-02-31&fim=2026-02-31');
  assert.equal(res.status, 400);
  ok('GET /api/relatorios valida datas invertidas, intervalo e datas reais');

  res = await req(`/api/relatorios/pdf?inicio=${hoje}&fim=${hoje}`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /application\/pdf/);
  assert.match(res.headers.get('content-disposition') || '', /attachment; filename="fechamento-.+-.+\.pdf"/);
  const pdfRelatorio = Buffer.from(await res.arrayBuffer());
  assert.equal(pdfRelatorio.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdfRelatorio.length > 1000, 'PDF do relatório deve ter conteúdo');
  res = await req('/api/relatorios/pdf?inicio=2020-01-01&fim=2022-01-01');
  assert.equal(res.status, 400);
  res = await req(`/api/relatorios/pdf?inicio=${hoje}&fim=${hoje}`, { headers: { Accept: 'text/html' } });
  assert.equal(res.status, 200);
  ok('GET /api/relatorios/pdf gera PDF válido e valida o período');

  res = await req('/cardapio');
  assert.equal(res.status, 200);
  const cardapioHtml = await res.text();
  assert.match(cardapioHtml, /id="cardapioCanvas"/);
  assert.match(cardapioHtml, /id="btnBaixarCardapio"/);
  assert.match(cardapioHtml, /id="dadosCardapio"/);
  assert.match(cardapioHtml, /Baixar PNG/);
  ok('GET /cardapio com itens renderiza o gerador do cardápio do dia');

  // 11b. Cardápio do dia (carnes e acompanhamentos)
  res = await req(`/api/cardapio-dia?data=${hoje}`);
  assert.equal(res.status, 200);
  const cardapioInicial = await json(res);
  assert.equal(cardapioInicial.data, hoje);
  assert.ok(Array.isArray(cardapioInicial.carnes));
  assert.ok(Array.isArray(cardapioInicial.acompanhamentos));

  res = await req('/api/cardapio-dia', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: hoje, carnes: 'Frango\nCarne', acompanhamentos: 'Arroz, Feijão' })
  });
  assert.equal(res.status, 403);
  ok('PUT /api/cardapio-dia sem CSRF retorna 403');

  res = await req('/api/cardapio-dia', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ data: hoje, carnes: 'Frango grelhado\nCarne de panela', acompanhamentos: 'Arroz, Feijão' })
  });
  assert.equal(res.status, 200);
  const cardapioSalvo = await json(res);
  assert.deepEqual(cardapioSalvo.carnes, ['Frango grelhado', 'Carne de panela']);
  assert.deepEqual(cardapioSalvo.acompanhamentos, ['Arroz', 'Feijão']);
  ok('PUT /api/cardapio-dia salva carnes e acompanhamentos');

  res = await req('/api/cardapio-dia', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ data: '2026-02-31', carnes: 'Frango' })
  });
  assert.equal(res.status, 400);
  ok('PUT /api/cardapio-dia com data inválida retorna 400');

  res = await req(`/api/cardapio-dia?data=${hoje}`);
  assert.equal(res.status, 200);
  const cardapioRelido = await json(res);
  assert.deepEqual(cardapioRelido.carnes, ['Frango grelhado', 'Carne de panela']);
  assert.ok(cardapioRelido.atualizadoEm);
  ok('GET /api/cardapio-dia retorna o cardápio salvo');

  res = await req('/');
  assert.equal(res.status, 200);
  const caixaComCardapio = await res.text();
  assert.match(caixaComCardapio, /cardapio-hoje-strip/);
  assert.match(caixaComCardapio, /Frango grelhado/);
  ok('Caixa mostra a faixa do cardápio do dia');

  res = await req('/cardapio');
  assert.equal(res.status, 200);
  const cardapioComDia = await res.text();
  assert.match(cardapioComDia, /id="cardapioDiaCarnes"/);
  assert.match(cardapioComDia, /id="cardapioDiaAcompanhamentos"/);
  assert.match(cardapioComDia, /id="btnSalvarCardapioDia"/);
  assert.match(cardapioComDia, /Carne de panela/);
  ok('Tabela de preços renderiza o editor do cardápio do dia preenchido');

  res = await req('/api/vendas/relatorio');
  assert.equal(res.status, 200);
  const legado = await json(res);
  assert.ok(Array.isArray(legado.vendas));
  assert.ok(legado.vendas.some((v) => v.id === venda.id));
  assert.ok('totalPeriodo' in legado && 'totalVendas' in legado && 'porForma' in legado && 'porItem' in legado);
  assert.ok(legado.porForma.Dinheiro >= 31.5);
  ok('GET /api/vendas/relatorio legado sem datas retorna todas as vendas');

  res = await req(`/api/vendas/relatorio?inicio=${hoje}&fim=${hoje}`);
  assert.equal(res.status, 200);
  const legadoDia = await json(res);
  assert.ok(legadoDia.vendas.some((v) => v.id === venda.id));
  ok('GET /api/vendas/relatorio legado com filtro de dia funciona');

  // 12. Exclusão da saída e da venda
  res = await req(`/api/saidas/${saidaCriada.id}`, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
  assert.equal(res.status, 200);
  assert.deepEqual(await json(res), { ok: true });
  res = await req(`/api/saidas/${saidaCriada.id}`, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
  assert.equal(res.status, 404);
  ok('DELETE /api/saidas/:id exclui e retorna 404 na segunda vez');

  res = await req(`/api/vendas/${venda.id}`, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
  assert.equal(res.status, 200);
  res = await req(`/api/vendas/${venda.id}`, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
  assert.equal(res.status, 404);
  ok('DELETE /api/vendas/:id exclui em transação e retorna 404 depois');

  // Limpeza: remove item e categoria do teste
  await req(`/api/itens/${item.id}`, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
  await req(`/api/categorias/${categoria.id}`, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });

  // 13. Logout
  res = await req('/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: '_csrf=invalido'
  });
  assert.equal(res.status, 403);
  ok('POST /logout sem CSRF válido retorna 403');

  res = await req('/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `_csrf=${csrf}`
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/login?logout=1');
  ok('POST /logout com CSRF encerra a sessão');

  res = await req('/api/saidas');
  assert.equal(res.status, 401);
  ok('após logout a API volta a retornar 401');

  res = await req('/login?logout=1');
  assert.equal(res.status, 200);
  const htmlLogout = await res.text();
  assert.match(htmlLogout, /Você saiu com segurança\./);
  ok('GET /login?logout=1 mostra mensagem de logout');

  // 14. Rate limit por IP (10 falhas -> 429)
  res = await req('/login');
  const csrfRl = extrairCsrf(await res.text());
  let ultimoStatus = 0;
  for (let i = 0; i < 10; i++) {
    res = await req('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `_csrf=${csrfRl}&email=${encodeURIComponent(EMAIL)}&senha=errada-${i}&redirect=%2F`
    });
    ultimoStatus = res.status;
    assert.equal(res.status, 401, 'tentativa ' + (i + 1));
  }
  res = await req('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `_csrf=${csrfRl}&email=${encodeURIComponent(EMAIL)}&senha=errada-final&redirect=%2F`
  });
  assert.equal(res.status, 429);
  ok('rate limit bloqueia após 10 falhas (429)');

  console.log(`\nSmoke test concluído: ${passos} verificações passaram.`);
}

main().catch((err) => {
  console.error('\nSmoke test FALHOU:', err && err.stack ? err.stack : err);
  process.exit(1);
});
