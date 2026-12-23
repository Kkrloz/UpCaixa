# UpCaixa × Self Service Regional — Plano de implementação

> **Status:** especificação pronta, **nenhum código de aplicação foi alterado ainda**.
> Este documento é a fonte de verdade para o agente que for implementar (Freebuff).
> Repositório: `Kkrloz/UpCaixa` (branch `master`) · cópia local: `C:\info\projetos\UpCaixa`.
>
> **Atualização (23/12/2026):** o login passou a ser **e-mail + senha do restaurante** (`LOGIN_EMAIL`, padrão `admin@restaurante.com`, e `LOGIN_SENHA`), com `SENHA_CAIXA` aceita apenas como fallback legado. Onde este documento mencionar “senha única”, vale o login com e-mail e senha descrito em RF-02 e no README.

---

## 1. Contexto

O UpCaixa é um sistema web de frente de caixa para restaurante feito em **Node.js + Express + EJS + Prisma + PostgreSQL (Supabase)**, hoje publicado no **Railway**.

O cliente pediu, nesta ordem:

1. Uma versão desktop em Rust + egui + SQLite, sincronizada com a web, com instalador Windows.
2. Depois: **"na verdade, deixa só a versão web mesmo"**.
3. Foco final: **ajeitar o login, criar as saídas do dia (o que gastei) e deixar os relatórios (fechamento diário de caixa) mais intuitivos**.
4. **Trocar o deploy do Railway para a Vercel.**

**Escopo desta entrega: somente a versão web.** Nada de Rust, egui, SQLite, sync offline ou instalador.

---

## 2. Escopo

### Dentro do escopo

- **Marca:** interface web com o nome **Self Service Regional** (configurável).
- **Login:** novo visual, sessão compatível com Vercel, logout, "lembrar de mim", CSRF, proteção real da API.
- **Saídas do dia:** nova entidade + página `/saidas` para lançar, editar, excluir e filtrar despesas do dia.
- **Relatórios:** reformular `/relatorios` como **fechamento diário de caixa** + visão por período, incluindo saídas, resultado líquido e conferência de dinheiro.
- **Vercel:** configuração de deploy, entrypoint, build com migration, variáveis de ambiente, remoção do Railway e README atualizado.
- **Testes e documentação.**

### Fora do escopo

- App desktop, Rust, egui, SQLite, instalador, sincronização offline.
- Múltiplos usuários/perfis ou login social (há um único login de restaurante com e-mail e senha).
- Estoque, fornecedores, contas a pagar, anexos de nota fiscal, parcelamento.
- Gateway de pagamento, emissão de NF, impressora térmica.
- Redesign completo do Caixa e do Cardápio (só adaptar para a nova API/CSRF e pequenos ajustes visuais).
- App mobile nativo.

---

## 3. Estado atual do repositório (baseline)

```
api/                    (não existe ainda)
prisma/schema.prisma    Categoria, Item, Venda, VendaItem
prisma/migrations/      20260630164239_init, 20260630174348_add_observacao
public/                 style.css, theme.js, restaurante.png (ícone talheres)
src/server.js           sobe Express, express-session em memória, ping no DB a cada 15 min
src/db.js               PrismaClient
src/middleware/auth.js  requireAuth (só páginas)
src/routes/auth.js      GET/POST /login, GET /logout (senha única SENHA_CAIXA)
src/routes/pages.js     / (caixa), /cardapio, /relatorios
src/routes/categorias.js, itens.js, vendas.js, ping.js
src/views/              caixa.ejs, cardapio.ejs, relatorios.ejs, login.ejs, partials/nav.ejs
railway.json            deploy atual (remover)
package.json            express, ejs, express-session, @prisma/client, prisma
```

### Problemas conhecidos a corrigir

| Problema | Impacto |
|---|---|
| Rotas `/api/*` **não exigem login** | Qualquer pessoa consegue criar/apagar vendas, itens e categorias |
| `express-session` com `MemoryStore` | Não funciona direito em serverless (Vercel); sessões se perdem |
| Login sem CSRF, sem "lembrar de mim", visual simples e marca "UpCaixa" | Pedido do cliente |
| Sem controle de saídas/despesas | Fechamento de caixa incompleto |
| Relatórios básicos só com vendas | Não mostram resultado real nem fechamento do dia |
| Filtro de datas usa `new Date('YYYY-MM-DD')` em UTC | Vendas da noite (após 21h no Brasil) caem no dia seguinte |
| `railway.json` e ping `setInterval` | Deploy precisa migrar para Vercel |
| Exportação CSV só dos itens | Relatório não serve como fechamento completo |
| Sem testes automatizados | Risco de regressão |

---

## 4. Decisões e premissas

| # | Decisão |
|---|---|
| D1 | Somente web. Não criar código Rust/egui/instalador. |
| D2 | Nome visível do restaurante: `RESTAURANTE_NOME` com padrão **`Self Service Regional`**. "UpCaixa" fica como nome interno do sistema (README, footer discreto). |
| D3 | Login do restaurante com **e-mail e senha** (`LOGIN_EMAIL`, padrão `admin@restaurante.com`, e `LOGIN_SENHA`; `SENHA_CAIXA` só como fallback legado), com sessão em cookie assinado (`cookie-session`), CSRF e comparação em tempo constante. |
| D4 | "Saídas" = **despesas/compras do dia** (insumos, bebidas, gás etc.), não sangria. |
| D5 | Fuso padrão `America/Fortaleza` (UTC−3, sem horário de verão), configurável em `TIMEZONE`. |
| D6 | Fechamento de dinheiro: `vendas em dinheiro − saídas pagas em dinheiro = dinheiro esperado na gaveta`, **sem fundo de troco** (não existe campo de abertura de caixa). Deixar essa ressalva visível na UI. |
| D7 | Banco continua no **Supabase/PostgreSQL**. A Vercel só hospeda a aplicação. |
| D8 | Deploy: Vercel (remover Railway). Sem credenciais no repositório; a publicação real depende de login/token da Vercel e variáveis de ambiente. |
| D9 | Interface em português do Brasil, tema claro/escuro, responsiva (desktop, tablet e celular). |
| D10 | Sem bibliotecas de UI/frameworks novos no frontend; manter CSS + JS puro e EJS. Dependências novas permitidas: `cookie-session` e `luxon`. |

---

## 5. Requisitos funcionais

### RF-01 — Marca e navegação

- Nav com marca **Self Service Regional** (ícone + nome), links **Caixa**, **Cardápio**, **Saídas**, **Relatórios**, botão de tema e **Sair** (POST).
- Título das páginas: `<página> · <restaurante>`.
- `res.locals.restaurante`, `res.locals.csrfToken` disponíveis em todas as views.
- Em telas pequenas a navegação continua utilizável (links com scroll horizontal, sem quebrar o layout).

### RF-02 — Login e sessão

- `GET /login`:
  - Se já autenticado, redireciona para `redirect` seguro ou `/`.
  - Layout dividido: painel de marca (Self Service Regional + destaques do sistema) e painel do formulário.
  - Campos: e-mail (`LOGIN_EMAIL`, padrão `admin@restaurante.com`), senha (mostrar/ocultar), checkbox "Lembrar de mim por 30 dias", botão "Entrar".
  - Aviso de Caps Lock, estado de carregamento, mensagem de erro clara, mensagem de sucesso após logout ("Você saiu com segurança.").
- `POST /login`:
  - Valida CSRF (`_csrf`), compara e-mail (normalizado: trim + minúsculas) e senha com `LOGIN_EMAIL` e `LOGIN_SENHA` em tempo constante, aplica rate limit simples por IP (mínimo 8–10 falhas em 15 min).
  - Sessão: `autenticado: true`, `csrf` rotacionado. Duração 24 h; com "lembrar de mim", 30 dias.
  - Erro de credenciais: status 401, mensagem "E-mail ou senha incorretos. Confira e tente novamente.", preserva `redirect`, o e-mail digitado e o checkbox.
  - `LOGIN_SENHA` ausente: erro de configuração (500) sem vazar detalhes.
  - `redirect` validado: só caminhos internos iniciados por `/` (rejeitar `//`, `/\`, URLs absolutas).
- `POST /logout`: valida CSRF, limpa sessão, redireciona para `/login?logout=1`.
- Sessão em cookie assinado (`cookie-session`), `httpOnly`, `sameSite: 'lax'`, `secure` em produção, `trust proxy` habilitado.
- `SESSION_SECRET` obrigatório em produção (falhar cedo com mensagem clara se ausente).
- Middleware de API: `GET /api/ping` é público e não acessa o banco; **todo o resto de `/api/*` exige sessão** (401 JSON) e, em métodos não-GET, CSRF válido no header `X-CSRF-Token` ou campo `_csrf` (403 JSON).
- Cabeçalhos de segurança básicos: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`.
- Sessão expirada: `apiFetch` no cliente redireciona para `/login?redirect=<página atual>`.

### RF-03 — Saídas do dia

- Nova página `GET /saidas` (protegida) com:
  - Cabeçalho "Saídas do dia" + subtítulo "Registre o que foi comprado ou pago durante o dia."
  - Ação "Ver fechamento do dia" → `/relatorios?data=<data do filtro>`.
  - Filtro de data: atalhos **Hoje** / **Ontem** + input `type="date"` (padrão: hoje no fuso do restaurante).
  - Formulário "Nova saída" (também usado para editar):
    - `descricao` (obrigatório, 2–120 caracteres, placeholder "Ex.: Compra de hortifruti")
    - `valor` (obrigatório, 0,01–999.999,99; input com prefixo R$)
    - `data` (obrigatório, `YYYY-MM-DD`, padrão hoje)
    - `categoria` (obrigatório; input com `<datalist>`: Insumos, Bebidas, Embalagens, Gás, Manutenção, Pessoal, Taxas, Outros; aceita valor personalizado de 2–60 caracteres)
    - `formaPagamento` (Dinheiro, PIX, Crédito, Débito, Boleto, Outro; padrão Dinheiro)
    - `observacao` (opcional, até 200 caracteres)
  - Botão "Adicionar saída"; em edição vira "Salvar alterações" + "Cancelar edição".
  - Cards de resumo do dia filtrado: **Total gasto**, **Lançamentos**, **Pago em dinheiro** (e dica opcional da maior categoria).
  - Lista das saídas do dia com descrição, categoria, forma de pagamento, observação (se houver), valor e ações **Editar** / **Excluir** (com confirmação).
  - Estados: carregando, vazio (com chamada para cadastrar a primeira saída), erro com botão "Tentar novamente".
  - Ao salvar, selecionar a data do lançamento no filtro e recarregar a lista; toast de sucesso.
- API `/api/saidas` (detalhada na seção 8).
- Validação no cliente e no servidor. Nunca confiar só no cliente. Escapar HTML de textos do usuário ao renderizar via JS.

### RF-04 — Relatórios e fechamento diário de caixa

- Página `GET /relatorios` (protegida) com filtros:
  - **Hoje**, **Ontem**, **7 dias**, **Este mês**, **Personalizado** (De/Até + Aplicar).
  - Deep links: `?data=YYYY-MM-DD` (dia único) ou `?inicio=YYYY-MM-DD&fim=YYYY-MM-DD`. Default: hoje.
  - Datas padrão calculadas no servidor (fuso do restaurante) e passadas para a view.
- Layout do relatório (quando `inicio === fim`, modo **Fechamento do dia**):
  1. Cabeçalho: "Fechamento do dia", data por extenso, badges (ex.: "Dia único", "Sem movimentação" quando zerado, "Resultado positivo/negativo").
  2. Quatro cards: **Faturamento**, **Saídas**, **Resultado do dia**, **Vendas** (com ticket médio no rodapé do card).
  3. **Vendas por forma de pagamento**: barras horizontais para Dinheiro, Crédito, Débito e PIX (mostrar todas, inclusive zeradas), valor e percentual.
  4. **Conferência de dinheiro**: Vendas em dinheiro − Saídas pagas em dinheiro = Dinheiro esperado na gaveta; nota "Não inclui fundo de troco."
  5. **Itens mais vendidos**: ranking por total (nome, quantidade, total, % do faturamento).
  6. **Saídas por categoria**: barras/lista com total e quantidade por categoria.
  7. **Saídas do período**: lista com descrição, categoria, pagamento, observação, valor e total; link "Nova saída".
  8. **Vendas do período**: lista expansível; resumo com hora, resumo dos itens, total e badge de pagamento; ao expandir mostra itens (nome, qtd, preço unitário, subtotal, observação) e ID da venda.
  9. Rodapé com "Gerado por UpCaixa em ...".
- Modo período (`inicio !== fim`):
  - Título "Relatório do período" com intervalo.
  - Os mesmos cards e seções, com:
    - **Conferência de dinheiro** substituída por **Evolução por dia** (tabela Data | Vendas | Saídas | Resultado, todos os dias do intervalo em ordem crescente).
    - Vendas mostram data + hora.
  - Cards e seções continuam funcionando se só houver vendas ou só houver saídas.
- Ações (barra superior, ocultas na impressão):
  - **Copiar resumo**: texto pronto para WhatsApp (restaurante, período, resumo, formas de pagamento, conferência de dinheiro se dia único, top itens, saídas por categoria). Fallback se `navigator.clipboard` não existir.
  - **Exportar CSV**: arquivo com BOM UTF-8, separador `;`, decimal com vírgula, contendo cabeçalho, resumo, formas de pagamento, conferência (se dia único), itens, saídas por categoria, saídas detalhadas e vendas detalhadas. Nome: `fechamento-<slug-restaurante>-<inicio>-a-<fim>.csv` (ou `fechamento-...-<data>.csv`).
  - **Imprimir**: `window.print()` com CSS de impressão limpo (sem nav, filtros, botões, sombras; cores legíveis; cabeçalho de impressão com restaurante, título e data de geração).
- Estados: carregando (skeleton), erro com "Tentar novamente", vazio geral com CTAs "Ir para o caixa" e "Registrar saída".
- Atualizar URL via `history.replaceState` ao trocar o período.
- Endpoint novo: `GET /api/relatorios` (seção 8). Manter `/api/vendas/relatorio` funcionando no formato antigo.

### RF-05 — Regras de negócio e cálculos

- Todos os valores monetários em reais, arredondados a 2 casas (`Math.round((n + Number.EPSILON) * 100) / 100`); percentuais com 1 casa.
- Limites do dia no fuso `TIMEZONE`:
  - `inicio` = início do dia local convertido para UTC (`gte`).
  - `fim` = início do dia seguinte ao `fim` local convertido para UTC (`lt`, exclusivo).
- `Saida.data` é uma data de calendário (armazenada como `DATE`, meia-noite UTC); filtrar por `gte`/`lte` nas datas UTC correspondentes e serializar como `YYYY-MM-DD`.
- Fórmulas:
  - `faturamento = Σ total das vendas`
  - `saidas = Σ valor das saídas`
  - `resultado = faturamento − saídas`
  - `margem = faturamento > 0 ? resultado / faturamento * 100 : 0`
  - `ticketMedio = quantidadeVendas > 0 ? faturamento / quantidadeVendas : 0`
  - `dinheiroVendas = Σ vendas com formaPagamento === "Dinheiro"`
  - `saidasDinheiro = Σ saídas com formaPagamento === "Dinheiro"`
  - `dinheiroEsperado = dinheiroVendas − saidasDinheiro`
  - `porForma`: sempre as 4 formas de venda na ordem Dinheiro, Crédito, Débito, PIX; `percentual = total / faturamento * 100`.
  - `saidasPorForma` e `saidasPorCategoria`: apenas grupos com valor > 0; `percentual = total / saidas * 100`.
  - `porItem`: agrupar por `itemNome` (snapshot da venda); `percentual = total / faturamento * 100`; ordenar por total desc, depois quantidade desc, depois nome.
  - `porDia`: um item por data do intervalo (inclusive dias sem movimento), ordem crescente.
- `inicio`/`fim` inválidos, invertidos ou intervalo > 366 dias → 400 com `{ erro }`.

### RF-06 — Vercel

- Remover `railway.json`.
- `package.json`:
  - `dependencies`: `+ cookie-session`, `+ luxon`.
  - Scripts: `build: prisma generate`; `vercel-build: prisma generate && prisma migrate deploy`; `start: prisma migrate deploy && node src/local.js`; `dev: node --watch src/local.js`; `test: node --test test/*.test.js`; `postinstall: prisma generate`.
- Estrutura:
  - `src/app.js`: cria e exporta o app Express (`module.exports = app`), sem `app.listen`. Entrypoint detectado pela Vercel (ver docs de Express na Vercel).
  - `src/local.js`: `require('./app').listen(PORT)` apenas para desenvolvimento local. Remover `src/server.js` (evita duas entrypoints e o ping de 15 min).
  - `vercel.json`:
    ```json
    {
      "$schema": "https://openapi.vercel.sh/vercel.json",
      "buildCommand": "npm run vercel-build",
      "functions": {
        "src/app.js": {
          "includeFiles": "src/views/**"
        }
      }
    }
    ```
  - `public/**` é servido pela CDN da Vercel (não depende de `express.static` em produção); manter `express.static` para o local.
  - Views EJS: usar caminho absoluto baseado em `process.cwd()` (`path.join(process.cwd(), 'src', 'views')`), não em `__dirname`, para funcionar no bundle da Vercel.
  - Fallback documentado: se o preset da Vercel não detectar `src/app.js` como Express, criar `api/index.js` com `module.exports = require('../src/app');` e rewrite `{"source":"/(.*)","destination":"/api/index.js"}`. Não criar os dois entrypoints ao mesmo tempo sem necessidade.
- Variáveis de ambiente (produção, preview e development):
  - `DATABASE_URL` — pooler do Supabase (porta 6543, `?pgbouncer=true&connection_limit=1`).
  - `DIRECT_URL` — conexão direta do Supabase (porta 5432) usada por `prisma migrate deploy`.
  - `LOGIN_EMAIL` — e-mail de acesso do restaurante (opcional; padrão `admin@restaurante.com`).
  - `LOGIN_SENHA` — senha de acesso do restaurante (obrigatória; `SENHA_CAIXA` é apenas fallback legado).
  - `SESSION_SECRET` — string aleatória longa (ex.: `openssl rand -hex 32` ou 48+ chars).
  - `RESTAURANTE_NOME` — opcional, padrão `Self Service Regional`.
  - `TIMEZONE` — opcional, padrão `America/Fortaleza`.
- `.env.example` com todas as variáveis (sem segredos reais). `.env` continua no `.gitignore`.
- README em português com: visão geral, funcionalidades, stack, setup local, variáveis, migration, deploy Vercel (CLI e GitHub), observações sobre Supabase pooler, o que foi removido do Railway.
- Deploy real: só executar se `vercel whoami` estiver autenticado, o projeto puder ser vinculado e as variáveis existirem. Nunca commitar `.env`. Se não houver credenciais, deixar os comandos exatos no README/relatório final.

---

## 6. Modelo de dados

### Prisma (`prisma/schema.prisma`)

Adicionar:

```prisma
model Saida {
  id             Int      @id @default(autoincrement())
  descricao      String
  categoria      String
  valor          Decimal  @db.Decimal(10, 2)
  data           DateTime @db.Date
  formaPagamento String   @default("Dinheiro")
  observacao     String?
  criadoEm       DateTime @default(now())

  @@index([data])
}
```

Adicionar em `Venda`:

```prisma
@@index([criadoEm])
```

### Migration

Criar `prisma/migrations/20261222180000_add_saidas_e_indices/migration.sql`:

```sql
-- CreateTable
CREATE TABLE "Saida" (
    "id" SERIAL NOT NULL,
    "descricao" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "data" DATE NOT NULL,
    "formaPagamento" TEXT NOT NULL DEFAULT 'Dinheiro',
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Saida_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Saida_data_idx" ON "Saida"("data");

-- CreateIndex
CREATE INDEX "Venda_criadoEm_idx" ON "Venda"("criadoEm");
```

- Não alterar as migrations existentes.
- `npm run build` (prisma generate) deve funcionar sem banco.
- A migration será aplicada por `prisma migrate deploy` (build da Vercel ou manualmente com `DIRECT_URL`).

---

## 7. Estrutura de arquivos alvo

```
AGENTS.md                         instruções auto-carregadas pelo Freebuff
skills.md                         guia prático de implementação
.agents/skills/upcaixa-web/SKILL.md  skill do Freebuff
docs/PLANO.md                     este documento
PROMPT_FREEBUFF.md                prompt pronto para colar
vercel.json                       configuração Vercel
.env.example                      exemplo de variáveis
README.md                         atualizado (pt-BR)
package.json / package-lock.json  scripts + cookie-session + luxon
prisma/schema.prisma              + Saida + índice
prisma/migrations/20261222180000_add_saidas_e_indices/migration.sql
src/app.js                        monta o Express e exporta o app
src/local.js                      sobe o servidor local
src/db.js                         PrismaClient singleton (globalThis em dev)
src/middleware/auth.js            requireAuth, requireApiAuth, csrf
src/lib/config.js                 restaurante, timezone, session secret
src/lib/datas.js                  hoje, validar data, intervalo UTC, formatar pt-BR
src/lib/relatorio.js              agregações puras (testáveis)
src/lib/saidas.js                 validação/normalização/serialização de saídas
src/routes/auth.js                login/logout
src/routes/pages.js               /, /cardapio, /saidas, /relatorios
src/routes/saidas.js              CRUD + resumo
src/routes/relatorios.js          GET /api/relatorios
src/routes/categorias.js          mantida (protegida pelo guard global)
src/routes/itens.js               mantida
src/routes/vendas.js              validação + relatório legado usando lib/relatorio
src/routes/ping.js                GET /api/ping público e sem banco
src/views/partials/head.ejs       <head> comum
src/views/partials/nav.ejs        navegação
src/views/login.ejs               novo login
src/views/caixa.ejs               adaptado (apiFetch, CSRF, mobile cart, marca)
src/views/cardapio.ejs            adaptado (apiFetch, CSRF, modal, marca)
src/views/saidas.ejs              novo
src/views/relatorios.ejs          novo
public/style.css                  reformulado (tema claro/escuro, login, saídas, relatórios)
public/app.js                     apiFetch, máscara/moeda, escape HTML, toast
public/theme.js                   toggle de tema via data-theme
public/restaurante.png            mantido como ícone
test/*.test.js                    testes unitários + integração
railway.json                      REMOVIDO
src/server.js                     REMOVIDO (substituído por src/local.js)
```

---

## 8. Contratos da API

### Convenções

- JSON em UTF-8. Erros: `{ "erro": "mensagem em pt-BR" }`.
- 401 `{ erro: "Não autenticado." }` para API sem sessão.
- 403 `{ erro: "Sessão expirada. Recarregue a página e tente novamente." }` para CSRF inválido.
- 400 para validação; 404 para recurso inexistente; 500 genérico.
- Datas: `YYYY-MM-DD`; timestamps em ISO 8601 UTC.
- Todas as rotas abaixo ficam sob `/api` e passam pelo guard (exceto `GET /api/ping`).

### `GET /api/ping` (público)

`200 { "ok": true }` — sem consultar banco.

### Saídas

**`GET /api/saidas?inicio=YYYY-MM-DD&fim=YYYY-MM-DD`**
- Sem parâmetros: `inicio = fim = hoje`.
- Resposta 200:
```json
{
  "inicio": "2026-12-22",
  "fim": "2026-12-22",
  "saidas": [
    {
      "id": 1,
      "descricao": "Compra de hortifruti",
      "categoria": "Insumos",
      "valor": 150.5,
      "data": "2026-12-22",
      "dataFormatada": "22/12/2026",
      "formaPagamento": "PIX",
      "observacao": null,
      "criadoEm": "2026-12-22T15:00:00.000Z"
    }
  ],
  "total": 150.5,
  "quantidade": 1,
  "porForma": [{ "forma": "PIX", "total": 150.5, "quantidade": 1, "percentual": 100 }],
  "porCategoria": [{ "categoria": "Insumos", "total": 150.5, "quantidade": 1, "percentual": 100 }]
}
```
- Ordenação: `data desc, criadoEm desc, id desc`.
- `porForma`/`porCategoria`: apenas grupos com valor > 0, ordenados por total desc.

**`POST /api/saidas`**
- Body: `{ descricao, valor, data, categoria, formaPagamento, observacao? }`.
- 201 com a saída criada (mesmo formato do item acima).
- Regras: descrição 2–120; categoria 2–60 (vazio → "Outros"); valor 0,01–999.999,99 (aceitar número ou string com vírgula/ponto); data válida; forma em `Dinheiro|PIX|Crédito|Débito|Boleto|Outro`; observação ≤ 200 (vazia → null).

**`PUT /api/saidas/:id`**
- Mesmo body/validação do POST. 200 com a saída atualizada; 404 se não existir; 400 se id inválido.

**`DELETE /api/saidas/:id`**
- 200 `{ "ok": true }`; 404 se não existir.

### Relatórios

**`GET /api/relatorios?inicio=YYYY-MM-DD&fim=YYYY-MM-DD`**
- Sem parâmetros: hoje. Validação: datas reais, `inicio <= fim`, intervalo máximo 366 dias.
- Resposta 200:
```json
{
  "inicio": "2026-12-22",
  "fim": "2026-12-22",
  "timezone": "America/Fortaleza",
  "geradoEm": "2026-12-22T20:15:00.000Z",
  "ehDiaUnico": true,
  "resumo": {
    "faturamento": 1234.56,
    "saidas": 200.0,
    "resultado": 1034.56,
    "margem": 83.8,
    "quantidadeVendas": 42,
    "ticketMedio": 29.39,
    "quantidadeSaidas": 3,
    "dinheiroVendas": 400.0,
    "saidasDinheiro": 50.0,
    "dinheiroEsperado": 350.0
  },
  "porForma": [
    { "forma": "Dinheiro", "total": 400.0, "quantidade": 12, "percentual": 32.4 },
    { "forma": "Crédito", "total": 300.0, "quantidade": 10, "percentual": 24.3 },
    { "forma": "Débito", "total": 200.0, "quantidade": 8, "percentual": 16.2 },
    { "forma": "PIX", "total": 334.56, "quantidade": 12, "percentual": 27.1 }
  ],
  "saidasPorForma": [
    { "forma": "Dinheiro", "total": 50.0, "quantidade": 1, "percentual": 25.0 }
  ],
  "saidasPorCategoria": [
    { "categoria": "Insumos", "total": 150.0, "quantidade": 2, "percentual": 75.0 }
  ],
  "porItem": [
    { "nome": "Hambúrguer", "quantidade": 10, "total": 250.0, "percentual": 20.3 }
  ],
  "porDia": [
    { "data": "2026-12-22", "vendas": 1234.56, "saidas": 200.0, "resultado": 1034.56, "quantidadeVendas": 42 }
  ],
  "topItem": "Hambúrguer",
  "vendas": [
    {
      "id": 1,
      "total": 29.9,
      "formaPagamento": "PIX",
      "criadoEm": "2026-12-22T15:30:00.000Z",
      "dataLocal": "2026-12-22",
      "horaLocal": "12:30",
      "criadoEmFormatado": "22/12/2026 12:30",
      "itens": [
        { "id": 1, "itemId": 5, "itemNome": "Hambúrguer", "itemPreco": 10.0, "qtd": 2, "subtotal": 20.0, "observacao": null }
      ]
    }
  ],
  "saidas": [
    {
      "id": 1,
      "descricao": "Compra de hortifruti",
      "categoria": "Insumos",
      "valor": 150.0,
      "data": "2026-12-22",
      "dataFormatada": "22/12/2026",
      "formaPagamento": "PIX",
      "observacao": null,
      "criadoEm": "2026-12-22T15:00:00.000Z"
    }
  ]
}
```
- `vendas` ordenadas por `criadoEm desc, id desc`; `saidas` por `data desc, criadoEm desc, id desc`.
- `topItem`: nome do primeiro de `porItem` ou `null`.
- Período sem movimento: totais zero, `porForma` com as 4 formas zeradas, `porItem`/`saidas*` vazios, `vendas`/`saidas` vazios, `porDia` com todos os dias zerados.

**`GET /api/vendas/relatorio?inicio&fim` (legado)**
- Manter o formato antigo para compatibilidade: `{ vendas, totalPeriodo, totalVendas, ticketMedio, topItem, porForma: { Dinheiro, Crédito, Débito, PIX }, porItem: [{ nome, qtd, total }] }`.
- Sem `inicio/fim`, continua retornando todas as vendas (comportamento antigo).
- Internamente pode reutilizar `src/lib/relatorio.js`.

### Vendas (ajustes)

- `POST /api/vendas`: validar `formaPagamento` nas 4 formas; `itens` array não vazio; `qtd` inteiro 1–999; `itemId` existente; consolidar itens repetidos somando quantidades; calcular total no servidor; `observacao` até 100 caracteres. 400 para payload inválido.
- `GET /api/vendas/ultima`: ordenar por `criadoEm desc, id desc`.
- `DELETE /api/vendas/:id`: usar transação (`vendaItem.deleteMany` + `venda.delete`); 404 se não existir.
- `categorias` e `itens`: manter comportamento atual, agora protegidos pelo guard.

---

## 9. UI/UX

### Direção visual

- Tokens CSS (claro): fundo `#f4f6fb`, superfícies `#ffffff`, texto `#0f172a`, secundário `#475569`, borda `#e2e8f0`, primária `#2563eb`, sucesso `#0f9d76`, perigo `#dc2626`, alerta `#d97706`, PIX `#7c3aed`.
- Escuro: fundo `#0b1220`, superfícies `#111b2e`, superfícies suaves `#0f172a`, texto `#f1f5f9`, secundário `#94a3b8`, borda `#24324a`; primária `#60a5fa`; manter contraste AA.
- Tipografia: `"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif`.
- Raios: 8/12/16/22 px; sombras suaves; foco visível (`:focus-visible`); transições curtas.
- Ícones: SVG inline (sem dependências externas). Não depender de emojis para UI crítica.
- Cores das formas de pagamento: Dinheiro verde, Crédito azul, Débito âmbar, PIX roxo.

### Login

- Fundo com gradiente suave; cartão dividido em duas colunas (máx. ~980 px).
- Coluna esquerda (marca): emblema com ícone, "Self Service Regional", frase "Tudo o que o seu restaurante precisa para vender e fechar o dia.", lista de destaques (Frente de caixa rápida, Saídas do dia, Fechamento de caixa), rodapé "UpCaixa · gestão para restaurantes".
- Coluna direita: toggle de tema, "Acesso restrito", título "Entrar no caixa", texto de apoio, alerta de erro/sucesso, campo de senha com ícone de cadeado e botão mostrar/ocultar, aviso de Caps Lock, checkbox "Lembrar de mim por 30 dias", botão "Entrar" com spinner, "Acesso exclusivo da equipe do restaurante."
- Mobile: coluna da marca vira um banner compacto no topo; formulário abaixo.
- Foco inicial no campo de senha; `autocomplete="current-password"`.

### Navegação

- Barra fixa no topo, fundo translúcido com blur, marca à esquerda, links em "pílula" centralizados, ações à direita (tema, sair).
- Link ativo destacado com fundo da superfície e texto na cor primária.

### Saídas

- Layout em duas colunas no desktop: formulário à esquerda (card ~360 px, sticky) e resumo + lista à direita; no mobile empilha (formulário primeiro).
- Cards de resumo com ícone colorido; lista com ícones por categoria, chips de categoria e forma de pagamento.
- Botões de ação com `aria-label` e `title`; confirmação de exclusão com descrição e valor.

### Relatórios

- Cabeçalho da página + barra de período em card separado.
- Relatório em "documento": hero, cards, grid de 2 colunas (formas de pagamento × conferência/evolução; itens × saídas por categoria), depois seções de largura total (saídas, vendas), com respiro e divisores.
- Evitar tabelas apertadas no celular: usar grids responsivas/listas; tabelas com contêiner de rolagem horizontal.
- Cores semânticas: faturamento azul, saídas vermelho/âmbar, resultado verde se ≥ 0 e vermelho se < 0.
- Acessibilidade: hierarquia de headings, `aria-expanded` nas vendas, `aria-live` em toasts/alertas, labels explícitos, contraste, foco visível, botões com tipo explícito.
- Impressão: `@media print` — esconder `.topbar`, `.no-print`, filtros, ações; fundo branco, texto preto, sem sombras; exibir `.print-only`.

### Caixa e Cardápio (adaptações mínimas)

- Carregar `<script src="/app.js"></script>` no `<head>` (sem `defer`, para os scripts inline do fim do body usarem `apiFetch`).
- Substituir `fetch` por `apiFetch` nas chamadas de API; GETs continuam iguais.
- Usar `upcaixa.escaparHtml` ao montar HTML com dados do usuário.
- Caixa: corrigir o toggle do carrinho no mobile (≤ 480 px): botão fixo "Ver carrinho • N itens • R$ X" sempre que houver itens; botão "Voltar aos itens" dentro do carrinho; não esconder o toggle ao adicionar item. Mensagem de cardápio vazio com link para `/cardapio`.
- Cardápio: remover handlers inline com JSON dentro de atributos; usar `data-*` + delegação de eventos; modal com fechar por backdrop/Esc; manter CRUD.
- Tema: `theme.js` só alterna `data-theme`, persiste em `localStorage` (`upcaixa-theme`) e sincroniza `aria-pressed`/`title` do botão; ícones sol/lua via CSS.

---

## 10. Ordem de implementação sugerida

1. **Fundação:** `package.json` (deps/scripts), `src/app.js`, `src/local.js`, `src/lib/config.js`, `src/db.js`, remover `src/server.js`.
2. **Datas e relatório:** `src/lib/datas.js`, `src/lib/relatorio.js`, testes unitários.
3. **Saídas (back-end):** schema, migration, `src/lib/saidas.js`, `src/routes/saidas.js`, testes de validação.
4. **Auth/segurança:** `src/middleware/auth.js`, `src/routes/auth.js`, `src/routes/ping.js`, guard global de API.
5. **Relatórios (back-end):** `src/routes/relatorios.js`, ajustar `src/routes/vendas.js`, manter legado.
6. **Páginas e views:** `pages.js`, partials, login, saídas, relatórios, ajustes em caixa/cardápio.
7. **Frontend estático:** `public/app.js`, `public/theme.js`, `public/style.css`.
8. **Vercel:** `vercel.json`, `.env.example`, remover `railway.json`, atualizar README.
9. **Testes e validação manual:** unitários, integração (se houver banco), navegador (claro/escuro, mobile, impressão).
10. **Registro:** atualizar notas do Obsidian e checklist; commit(s) claros; push se autorizado. Deploy Vercel só com credenciais.

---

## 11. Testes e critérios de aceite

### Automatizados (obrigatórios)

- `test/datas.test.js`: validação de datas; `hoje` no fuso; intervalo de dia em UTC (ex.: `2026-12-22` em `America/Fortaleza` → `2026-12-22T03:00:00.000Z` até `2026-12-23T03:00:00.000Z`); lista de dias; formatação pt-BR.
- `test/relatorio.test.js`: agregação de vendas e saídas, resultado negativo, margem, ticket médio, dinheiro esperado (incluindo saída em dinheiro), percentuais, ordenação de itens, múltiplos dias com dias vazios, período vazio, topItem null.
- `test/saidas.test.js`: validação/normalização (valor com vírgula, limites, datas inválidas, forma inválida, campos opcionais, textos longos).
- `npm test` deve passar sem banco.

### Integração (recomendado)

- Com um PostgreSQL de teste (`DATABASE_URL`/`DIRECT_URL` locais): `prisma migrate deploy`, subir `src/local.js` em porta efêmera e testar via `fetch`:
  - `/login` exige senha; cookie de sessão; CSRF; `/api/*` retorna 401 sem sessão; POST sem CSRF retorna 403.
  - CRUD de saída + filtro por data; `/api/relatorios` para dia único e período; `/api/vendas` + `/api/vendas/relatorio` legado.
  - Páginas `/saidas` e `/relatorios` renderizam 200 autenticadas.
- Não usar o banco de produção para testes.

### Manual / navegador

- Login com senha errada (mensagem, foco), senha certa com e sem "lembrar", logout, redirect seguro (`/login?redirect=//evil.com` não sai do site), sessão expirada em chamada de API.
- Criar/editar/excluir saídas, filtro Hoje/Ontem/outra data, total e cards.
- Relatório Hoje, Ontem, 7 dias, Este mês, Personalizado; links profundos; copiar, CSV (abre no Excel), imprimir (sem nav/botões); venda com observação; saída em dinheiro afetando a conferência; dia sem movimento; resultado negativo.
- Caixa: venda em todas as formas, cancelar última, mobile carrinho.
- Cardápio: criar/editar/excluir categoria e item.
- Tema claro/escuro em todas as páginas; larguras 360 px, 768 px, 1024 px, 1440 px.

### Critérios de aceite (Definition of Done)

- [ ] Login repaginado com marca Self Service Regional, sessão em cookie assinado e logout POST.
- [ ] `/api/*` protegido (exceto `/api/ping`), CSRF em mutações, redirect seguro.
- [ ] Página `/saidas` completa com CRUD, filtro por data, cards e estados.
- [ ] `/relatorios` reorganizado como fechamento diário + período, com saídas, resultado, conferência de dinheiro, por dia, copiar/CSV/imprimir.
- [ ] Cache e datas respeitam `TIMEZONE` (sem bug de UTC).
- [ ] Migration `Saida` + índices criada e aplicável; `prisma generate` funciona.
- [ ] `vercel.json`, scripts, `.env.example`, README atualizados; `railway.json` removido.
- [ ] `npm test` verde; smoke test local autenticado passa.
- [ ] Nenhum segredo commitado; `.env` fora do Git.
- [ ] Notas do Obsidian atualizadas (checklist, decisões, o que mudou).
- [ ] Nenhum arquivo Rust/egui/instalador/sync foi criado.
