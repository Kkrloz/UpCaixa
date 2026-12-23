# skills.md — Playbook do UpCaixa Web

> Guia prático para um agente de código implementar a rodada "Self Service Regional".
> A especificação normativa é `docs/PLANO.md`. Este arquivo explica **como** executar.

## 0. Como usar este playbook

1. Leia `AGENTS.md` e `docs/PLANO.md` por inteiro antes de editar qualquer arquivo.
2. Inspecione o código atual (`src/`, `prisma/`, `public/`, `package.json`) — ele está descrito na seção 3 do plano.
3. Siga a ordem da seção 10 do plano. Faça um commit por bloco concluído e testado.
4. Ao fim de cada bloco, rode o que for possível (`npm test`, `npm run build`, smoke test) e atualize o Obsidian.

## 1. Habilidades necessárias (checklist mental)

| Habilidade | Onde é usada |
|---|---|
| Express 4 / middlewares / rotas assíncronas | `src/app.js`, guards, rotas |
| Sessão stateless (`cookie-session`) e CSRF | login, API, logout |
| Prisma 5 + PostgreSQL | `Saida`, índices, migration, queries por intervalo |
| Datas com fuso (`luxon`) | `src/lib/datas.js`, filtros de venda/saída |
| Agregação de dados pura | `src/lib/relatorio.js` (testável sem banco) |
| EJS + HTML semântico/acessível | views e partials |
| CSS moderno (variáveis, grid, flex, print) | `public/style.css` |
| JS puro (fetch, delegação de eventos, DOM seguro) | `public/app.js`, scripts das views |
| Serverless/Vercel | entrypoint, build, env, static/CDN |
| Testes com `node:test` | `test/*.test.js` |

## 2. Receita de implementação

### Passo 1 — Fundação

- `npm install cookie-session luxon` (deps de runtime).
- `package.json`: adicionar scripts `vercel-build`, `start` (migrate + `src/local.js`), `dev`, `test`.
- Criar `src/app.js`:
  - `app.set('trust proxy', 1)`.
  - `app.set('view engine', 'ejs')`; `app.set('views', path.join(process.cwd(), 'src', 'views'))`.
  - `app.use(express.static(path.join(process.cwd(), 'public')))`.
  - `app.get('/api/ping', ...)` **antes** da sessão/guard.
  - `express.json()`, `express.urlencoded({ extended: false })`.
  - `cookie-session` com `name: 'upcaixa.sid'`, `keys: [sessionSecret()]`, `maxAge: 24h`, `httpOnly: true`, `sameSite: 'lax'`, `secure: isProduction()`.
  - Middleware que garante `req.session.csrf` e expõe `res.locals.csrfToken`, `res.locals.restaurante`.
  - Cabeçalhos de segurança.
  - Rotas: `/api` guard + rotas de API; `/` auth + `auth`, `pages`.
  - 404 JSON para `/api/*`; handler de erro (JSON para API, mensagem genérica para página).
  - `module.exports = app`.
- `src/local.js`: só faz `app.listen(process.env.PORT || 3000)` e loga a URL. Sem `setInterval`.
- `src/db.js`: singleton com cache em `globalThis` quando não for produção (evita múltiplas conexões no watch).
- `src/lib/config.js`: `restauranteNome()`, `timezone()`, `sessionSecret()` (erro em produção se ausente), `isProduction()`.
- Remover `src/server.js` (não deixar duas entrypoints que a Vercel possa detectar).

**Pegadinha Vercel:** `__dirname` muda quando o código é empacotado. Use `process.cwd()` para views. `public/**` é servido pela CDN da Vercel; não dependa de `express.static` em produção. Registre `includeFiles: "src/views/**"` em `vercel.json`.

### Passo 2 — Datas (`src/lib/datas.js`)

Implemente funções pequenas e puras, todas recebendo `tz` opcional (default `timezone()`):

- `hojeStr(tz)` → `YYYY-MM-DD` no fuso.
- `validarData(str)` → boolean (formato + data real; rejeitar `2026-02-31`).
- `somarDias(str, n)` → `YYYY-MM-DD` (via Luxon).
- `intervaloDoDia(dataStr, tz)` → `{ inicioUtc: Date, fimUtcExclusivo: Date }` (dia local → UTC).
- `rangeDatas(inicio, fim)` → array de `YYYY-MM-DD` inclusivo.
- `formatarData(str)` → `DD/MM/AAAA`; `formatarDataLonga(str)` → "terça-feira, 22 de dezembro de 2026" (primeira letra maiúscula).
- `tzDoServidor()` → `TIMEZONE || 'America/Fortaleza'`.

Teste com `America/Fortaleza` (UTC−3): `2026-12-22` começa em `2026-12-22T03:00:00.000Z` e termina (exclusivo) em `2026-12-23T03:00:00.000Z`.

### Passo 3 — Saídas: back-end

- Schema + migration (SQL já pronta no plano, seção 6). `npx prisma generate` (não precisa de banco).
- `src/lib/saidas.js`:
  - Constantes `FORMAS_PAGAMENTO_SAIDA`, `CATEGORIAS_SUGERIDAS`.
  - `validarSaida(body)` → `{ ok: true, dados }` ou `{ ok: false, erro }`.
  - `parseValor(raw)` aceita `"150,50"`, `"150.50"`, `"1.234,56"`, `150.5`; rejeita NaN, ≤ 0, > 999999.99; arredonda 2 casas.
  - `serializarSaida(row)` → `valor` number, `data` `YYYY-MM-DD`, `dataFormatada`, `criadoEm` ISO.
  - `resumirSaidas(rows, inicio, fim)` → total, quantidade, porForma, porCategoria (grupos > 0, ordenados por total desc).
- `src/routes/saidas.js`: GET/POST/PUT/DELETE usando `asyncHandler` ou try/catch com `next(err)`. Status corretos (201, 200, 400, 404). Use `new Date(`${data}T00:00:00.000Z`)` ao gravar `data`; `valor.toFixed(2)`/`Prisma.Decimal` ao gravar valor.

**Pegadinha:** não use `new Date('2026-12-22')` para filtros de venda (UTC). Para `Saida.data` (DATE), sim: é data de calendário.

### Passo 4 — Auth e segurança

- `src/middleware/auth.js`:
  - `requireAuth(req,res,next)` → se não autenticado, `res.redirect('/login?redirect=' + encodeURIComponent(req.originalUrl))`.
  - `apiGuard(req,res,next)` → 401 JSON se não autenticado; em métodos não seguros, exige CSRF (`x-csrf-token` ou `req.body._csrf`) com comparação em tempo constante → 403 JSON.
  - `validarCsrf(req)` reutilizável.
  - `redirectSeguro(valor)` → só permite caminho interno começando com `/` e que não comece com `//` ou `/\`.
- `src/routes/auth.js`:
  - GET `/login`: se autenticado, redireciona; renderiza com `erro`, `info`, `redirect`, `lembrar`.
  - POST `/login`: valida CSRF (token da sessão anônima), rate limit por IP (Map em memória; 10 falhas/15 min), compara `sha256` da senha com `timingSafeEqual`, rotaciona `csrf`, define `autenticado`, `req.sessionOptions.maxAge = lembrar ? 30d : 24h`, redireciona.
  - POST `/logout`: valida CSRF, `req.session = null`, redireciona `/login?logout=1`.
  - GET `/logout`: apenas redireciona para `/` (não desloga por GET).
- Erros de login: 401 para senha errada, 403 para CSRF inválido, 429 para excesso de tentativas, 500 para configuração ausente. Sempre renderizar a view de login com mensagem amigável.

**Pegadinha:** a página de login precisa ter recebido o cookie de sessão anônima (com `csrf`) antes do POST. Em testes, faça `GET /login` primeiro, guarde os cookies e extraia o `_csrf` do HTML. Em navegador normal funciona.

### Passo 5 — Relatórios: lib + rotas

- `src/lib/relatorio.js` (puro, sem Prisma):
  - `arredondar(n)`, `percentual(parte, total)`.
  - `montarRelatorio({ vendas, saidas, inicio, fim, timezone, hoje })` retorna exatamente o contrato de `GET /api/relatorios`.
  - Função auxiliar `montarRelatorioLegado(rel)` para o endpoint antigo.
  - Trate `v.criadoEm` como `Date` ou string ISO; `v.total`, `i.itemPreco` como number/string/Decimal (`Number(...)`).
- `src/routes/relatorios.js`: valida query (default hoje), limita 366 dias, busca:
  - vendas: `where: { criadoEm: { gte: inicioUtc, lt: fimUtcExclusivo } }, include: { itens: true }, orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }]`.
  - saídas: `where: { data: { gte: dateInicioUTC, lte: dateFimUTC } }, orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }, { id: 'desc' }]`.
  - responde JSON.
- `src/routes/vendas.js`: use `intervaloDoDia`/`rangeDatas` para o legado; sem datas, busca tudo. Reaproveite a lib. Ajuste POST/DELETE conforme seção 8 do plano.

### Passo 6 — Views

- Partial `partials/head.ejs`: `<html lang="pt-BR">`, title, meta CSRF, favicon, script inline de tema (antes do CSS, para evitar FOUC), CSS e **`<script src="/app.js"></script>` sem defer**.
- Partial `partials/nav.ejs`: marca + links + tema + form POST de logout com `_csrf` escondido. Usar SVGs inline.
- `login.ejs`: layout dividido; form com `_csrf`, `redirect` escondido, senha, lembrar, botão; JS de mostrar/ocultar e Caps Lock.
- `saidas.ejs`: formulário + filtros + cards + lista; JS no fim do body usando `window.apiFetch`, `upcaixa.moeda`, `upcaixa.escaparHtml`, `upcaixa.toast`.
- `relatorios.ejs`: toolbar de período + esqueleto de loading + containers; JS de renderização, cópia, CSV, impressão, URL. Toda string vinda da API deve passar por `escaparHtml` antes de entrar em `innerHTML`.
- `caixa.ejs`: incluir head/nav novos, usar `apiFetch`, corrigir carrinho mobile; manter o resto do comportamento.
- `cardapio.ejs`: head/nav novos, `apiFetch`, dados via `data-*`, modal acessível.

**Pegadinha:** `defer` em `app.js` faz os scripts inline do fim do body rodarem antes dele. Por isso `app.js` entra no `<head>` sem `defer`.

### Passo 7 — CSS

- Reescrever `public/style.css` em seções: tokens/tema, base, utilidades, topbar, botões/formulários, login, caixa, cardápio, saídas, relatórios, modal, toast, responsivo, impressão.
- Aproveitar as classes existentes do caixa/cardápio (ver views atuais) para não quebrar nada.
- Testar contraste nos dois temas e ausência de overflow horizontal em 360 px.
- `@media print`: `.topbar, .no-print { display: none !important; }`, `.print-only { display: block !important; }`, fundo branco, texto preto, sem sombras, quebras de página evitando cortar cards.

### Passo 8 — Vercel

- `vercel.json` conforme seção 6 do plano (entrypoint `src/app.js`; `includeFiles: "src/views/**"`; `buildCommand: "npm run vercel-build"`).
- `.env.example` com as 6 variáveis.
- Remover `railway.json`.
- README em pt-BR: setup local, env, migration, deploy Vercel via GitHub e CLI, aviso do pooler, fallback `api/index.js` se o preset não detectar Express, e como rodar testes.
- Se `npx vercel@latest whoami` não estiver autenticado, **não** tente login interativo; registre "deploy pendente de credenciais" e deixe comandos.
- Se estiver autenticado e as envs existirem, rode `vercel pull`/`vercel build` (ou `vercel deploy` para preview) e valide antes de `--prod`. Nunca faça deploy sem necessidade de confirmar o projeto de destino.

### Passo 9 — Testes e acabamento

- Use `node:test` + `node:assert/strict`. Sem banco para os testes unitários.
- Para integração, suba cluster temporário (ver `AGENTS.md`), aplique `prisma migrate deploy` e rode um script de smoke test; pare o cluster ao final.
- Faça revisão final de UX (estados vazios, erros, loading, textos) e de segurança (401/403/CSRF/redirect).
- Atualize Obsidian e README; commit final.

## 3. Armadilhas conhecidas (resumo)

1. **UTC em datas de venda** → usar Luxon com `TIMEZONE`.
2. **`express-session` em serverless** → trocar por `cookie-session`.
3. **API aberta** → guard global em `/api`.
4. **`defer` em `app.js`** → scripts inline quebram; carregar sem `defer`.
5. **`__dirname` no bundle Vercel** → usar `process.cwd()`.
6. **XSS em renderização JS** → `escaparHtml` sempre.
7. **CSV no Excel pt-BR** → BOM + `;` + vírgula decimal.
8. **Impressão** → esconder navegação/controles e remover sombras.
9. **Carrinho mobile** → toggle deve continuar visível com itens.
10. **Segredos** → nunca em notas, commits, logs ou exemplos.
11. **Escopo** → nada de Rust/egui/SQLite/instalador.
12. **Compatibilidade** → não quebrar `/api/vendas/relatorio` nem o formato dos dados de `Venda`.

## 4. Checklist de pronto

Copie para o seu plano de tarefas e marque:

- [ ] `package.json` com scripts/deps novos; `npm install` ok.
- [ ] `src/app.js` + `src/local.js`; `src/server.js` removido; ping sem banco.
- [ ] `src/lib/datas.js` + testes.
- [ ] `Saida` no schema + migration + `prisma generate` ok.
- [ ] `src/lib/saidas.js` + testes + rota CRUD.
- [ ] Auth: cookie-session, CSRF, rate limit, redirect seguro, logout POST.
- [ ] Guard de API (401/403) e `/api/ping` público.
- [ ] `src/lib/relatorio.js` + testes + `/api/relatorios` + legado preservado.
- [ ] `/saidas` completa (form, edição, exclusão, filtro, cards, estados).
- [ ] `/relatorios` completo (fechamento diário, período, por dia, copiar, CSV, imprimir, URLs).
- [ ] Caixa e Cardápio adaptados (apiFetch/CSRF/marca/mobile).
- [ ] CSS reformulado, temas claro/escuro, responsivo, print.
- [ ] `vercel.json`, `.env.example`, README; `railway.json` removido.
- [ ] Testes verdes + smoke test + verificação visual.
- [ ] Obsidian atualizado (Checklist, Decisões, Sessão de Implementação).
- [ ] Relatório final com pendências (ex.: deploy sem credenciais).
