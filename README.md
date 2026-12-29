<div align="center">
  <h1>UpCaixa · Self Service Regional</h1>
  <p><strong>Sistema web de frente de caixa para restaurantes: venda, tabela de preços, cardápio do dia, saídas do dia e fechamento de caixa em PDF.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Node.js-20-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20">
    <img src="https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express 4">
    <img src="https://img.shields.io/badge/Prisma-5-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 5">
    <img src="https://img.shields.io/badge/PostgreSQL-Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase">
    <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel">
    <img src="https://img.shields.io/badge/EJS-FFCA28?style=for-the-badge&logo=ejs&logoColor=black" alt="EJS">
  </p>
</div>

---

## Visão geral

O **UpCaixa** é uma aplicação web monolítica em Node.js (Express + EJS + Prisma) com banco PostgreSQL no Supabase. A interface usa o nome do restaurante configurado em `RESTAURANTE_NOME` (padrão **Self Service Regional**). O deploy é feito na **Vercel**; o Railway foi removido.

### Funcionalidades

- **Login seguro** — login normal com **e-mail e senha**, conferido contra os perfis cadastrados na tabela `Usuario` (senha guardada com hash scrypt). A migração `20261223180000_add_usuario` já cria o perfil **admin@restaurante.com** (senha padrão `250875`). Sessão em cookie assinado (`cookie-session`), CSRF no login/logout e em toda a API mutável, rate limit por IP, "Lembrar de mim por 30 dias", mostrar/ocultar senha e aviso de Caps Lock. As variáveis legadas `LOGIN_SENHA`/`SENHA_CAIXA` continuam aceitas como senha alternativa para o e-mail `LOGIN_EMAIL`.
- **Caixa** — carrinho rápido, busca, atalhos de teclado, observações por item, formas de pagamento (Dinheiro, Crédito, Débito, PIX), cancelamento da última venda e carrinho mobile corrigido. À esquerda da tela fica o painel **Saídas do dia**, com total gasto, lista de lançamentos, exclusão, link **Ver saídas** e formulário rápido para lançar uma saída sem sair do caixa (no mobile vira um cartão recolhível). Quando há cardápio do dia salvo, as carnes e os acompanhamentos aparecem numa faixa no topo dos itens.
- **Produto avulso (preço variável)** — no Caixa, o botão **Produto avulso** abre os campos de **nome** e **valor**, digitados na hora. O item entra no carrinho como qualquer outro e é salvo na venda com o nome e o preço informados (`itemId: 0`), aparecendo nos relatórios e no PDF com esse nome.
- **Tabela de preços** — CRUD de categorias e itens com modal acessível (rota `/cardapio`, rótulo visível “Tabela de preços”).
- **Cardápio do dia (carnes, acompanhamentos e PNG)** — na Tabela de preços, escolha a data e cadastre as **carnes do dia** e os **acompanhamentos** (um por linha); o cardápio fica salvo por dia (`CardapioDia`). A prévia em `<canvas>` gera um cartão simples, em formato de tabela: título **Cardápio do dia**, **carnes:**, **acompanhamentos:** e a observação **Obs: sujeito a alterações !!** abaixo da tabela. O botão **Baixar PNG** salva `cardapio-do-dia-AAAA-MM-DD.png` direto no navegador.
- **Saídas do dia** — registro de compras/despesas (descrição, valor, data, categoria, forma de pagamento, observação), edição, exclusão, filtro Hoje/Ontem/data e cards de resumo.
- **Relatórios / fechamento de caixa** — fechamento do dia (faturamento, saídas, resultado, margem, ticket médio, vendas por forma, conferência de dinheiro, itens mais vendidos **por unidade**, saídas por categoria) e visão por período com evolução por dia; cada venda pode ser expandida e **excluída** direto no relatório; **Baixar PDF** (`GET /api/relatorios/pdf?inicio=&fim=`) gera no servidor um PDF A4 caprichado com cabeçalho da marca, cards de resumo, gráficos de barras, tabelas de itens/saídas, resumo diário, detalhamento de vendas e paginação “Página X de Y”; além de copiar resumo para WhatsApp, exportar CSV e imprimir.
- **Fuso horário** — `TIMEZONE` (padrão `America/Fortaleza`) via `luxon`, corrigindo o bug de vendas da noite caírem no dia seguinte.
- **Tema claro/escuro**, layout responsivo (360 px a 1440 px), acessibilidade e CSS de impressão.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Runtime | Node.js 20+ |
| Web | Express 4 + EJS 3 |
| Banco | PostgreSQL (Supabase) + Prisma 5 |
| Sessão | `cookie-session` (cookie assinado, stateless) |
| Datas | `luxon` |
| PDF | `pdfkit` |
| Frontend | EJS + CSS próprio + JS puro (`public/app.js`) |
| Testes | `node:test` + `node:assert/strict` |
| Deploy | Vercel |

---

## Setup local

Pré-requisitos: Node.js 20+ e um banco PostgreSQL (Supabase ou local).

```bash
git clone https://github.com/Kkrloz/UpCaixa.git
cd UpCaixa
npm install
cp .env.example .env
# edite o .env com suas credenciais
```

Crie as tabelas e rode em desenvolvimento:

```bash
npx prisma generate       # gera o Prisma Client (também roda no postinstall)
npx prisma migrate deploy # aplica as migrations (usa DIRECT_URL) e cria o perfil admin@restaurante.com
npm run dev               # http://localhost:3000
```

Entre com **admin@restaurante.com** e a senha padrão **250875** (criada pela migração `20261223180000_add_usuario`).

> `npm start` executa `prisma migrate deploy` antes de subir o servidor (`src/local.js`), útil para rodar localmente de forma parecida com produção.

### Rodar os testes

```bash
npm test
```

Os testes unitários (`test/datas.test.js`, `test/relatorio.test.js`, `test/saidas.test.js`, `test/pdfRelatorio.test.js`, `test/auth.test.js`, `test/senha.test.js`, `test/cardapioDia.test.js`) não precisam de banco. Há também um smoke test de integração opcional em `test/smoke.integration.js` (veja abaixo).

---

## Variáveis de ambiente

Copie `.env.example` para `.env` (nunca commite o `.env`).

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Sim | Conexão de runtime pelo **pooler do Supabase** em transaction mode (porta 6543, `?pgbouncer=true&connection_limit=1`). |
| `DIRECT_URL` | Sim | Conexão do **pooler em session mode** / direta (porta 5432), usada por `prisma migrate deploy`. |
| `LOGIN_EMAIL` | Não | E-mail usado no fallback legado por variável de ambiente (padrão `admin@restaurante.com`). O login normal usa os perfis da tabela `Usuario`, independente desta variável. |
| `LOGIN_SENHA` | Não | Senha do fallback legado (comparada em tempo constante; nunca commite). `SENHA_CAIXA` também é aceita. Só vale para o e-mail `LOGIN_EMAIL`. O acesso normal vem do perfil cadastrado em `Usuario`. |

### Perfil de acesso (tabela `Usuario`)

- O login pede **e-mail e senha** e confere com o hash (`scrypt`) guardado em `Usuario.senhaHash`.
- A migração `20261223180000_add_usuario` cria o perfil padrão: **admin@restaurante.com**, senha inicial **250875**. Troque essa senha depois do primeiro acesso gerando um novo hash com `node -e "console.log(require('./src/lib/senha').gerarHashSenha('NOVA_SENHA'))"` e atualizando `senhaHash` no banco.
- Se `LOGIN_SENHA`/`SENHA_CAIXA` estiverem definidas, elas continuam valendo como senha alternativa para o e-mail `LOGIN_EMAIL`.
| `SESSION_SECRET` | Sim em produção | String aleatória longa (ex.: `openssl rand -hex 32`) para assinar o cookie de sessão. Em produção a aplicação falha cedo se estiver ausente. |
| `RESTAURANTE_NOME` | Não | Nome exibido na interface. Padrão: `Self Service Regional`. |
| `TIMEZONE` | Não | Fuso IANA usado nos limites do dia. Padrão: `America/Fortaleza`. |
| `PORT` | Não | Porta do servidor local. Padrão: `3000`. |

### Observações sobre o Supabase

- Use as URLs do **pooler** (IPv4) exibidas no painel do Supabase (Connect → ORM/Prisma). O host tem o formato `aws-1-<região>.pooler.supabase.com`.
- Runtime (`DATABASE_URL`): porta `6543` (`?pgbouncer=true`). Em serverless, adicione `&connection_limit=1`.
- Migrations (`DIRECT_URL`): porta `5432` (session mode), pois o transaction pooler não suporta todos os comandos de DDL.
- O `prisma/schema.prisma` já lê `DATABASE_URL` e `DIRECT_URL`.
- **Segurança (RLS):** o app não usa a API pública do Supabase; fala com o PostgreSQL via Prisma usando o role `postgres` (dono das tabelas e com `BYPASSRLS`). As tabelas de `public` ficam com RLS habilitado e sem policies, e os roles `anon`/`authenticated` não têm privilégios sobre elas. Novas migrations que criarem tabelas em `public` devem manter esse padrão (o default privilege para futuras tabelas criadas pelo role da migration já revoga o acesso de `anon`/`authenticated`).

---

## Banco de dados e migrations

Migrations existentes em `prisma/migrations/`:

- `20260630164239_init` — `Categoria`, `Item`, `Venda`, `VendaItem`.
- `20260630174348_add_observacao` — coluna `observacao` em `VendaItem`.
- `20261222180000_add_saidas_e_indices` — tabela `Saida` (índice em `data`) e índice em `Venda.criadoEm`.
- `20261223120000_add_cardapio_dia` — tabela `CardapioDia` (carnes e acompanhamentos por data).
- `20261223180000_add_usuario` — tabela `Usuario` (perfis de acesso) e perfil padrão `admin@restaurante.com`.
- `20261229120000_enable_rls_public` — habilita RLS nas tabelas de `public` e revoga o acesso de `anon`/`authenticated`, impedindo leitura/escrita pública via API do Supabase sem afetar o Prisma.

Aplicar manualmente:

```bash
npx prisma migrate deploy
```

Criar uma nova migration em desenvolvimento:

```bash
npx prisma migrate dev --name nome_da_migration
```

---

## Deploy na Vercel

O arquivo `vercel.json` configura:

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

- `src/app.js` exporta o app Express (`module.exports = app`) e é detectado pela Vercel como entrypoint. `src/local.js` é usado apenas para rodar localmente (`app.listen`).
- `npm run vercel-build` executa `prisma generate && prisma migrate deploy` (a migration usa `DIRECT_URL`).
- `public/**` é servido pela CDN da Vercel; o `express.static` continua ativo para o ambiente local.
- As views EJS são resolvidas com `process.cwd()` (não `__dirname`), e `src/views/**` é incluído no bundle da função via `includeFiles`.

### Variáveis na Vercel

Cadastre em **Project Settings → Environment Variables** (produção, preview e development):

- `DATABASE_URL` — pooler do Supabase na porta 6543 (`?pgbouncer=true&connection_limit=1`)
- `DIRECT_URL` — pooler em session mode na porta 5432
- `SESSION_SECRET` — segredo do cookie de sessão
- `LOGIN_EMAIL` e `LOGIN_SENHA` — opcionais, fallback legado de senha por variável de ambiente
- `RESTAURANTE_NOME` (opcional)
- `TIMEZONE` (opcional)

### Deploy via GitHub

1. Envie o repositório para o GitHub (`git push origin master`).
2. Na Vercel, clique em **Add New → Project** e importe o repositório `Kkrloz/UpCaixa`.
3. Framework preset: **Other** (a Vercel detecta o Express em `src/app.js`).
4. Configure as variáveis de ambiente acima.
5. Deploy. A partir daí, cada push em `master` gera um deploy de produção.

### Deploy via CLI

```bash
npx vercel@latest login          # autentique-se (interativo)
npx vercel@latest link           # vincula o projeto (crie ou escolha o projeto)
# cadastre as variáveis (ou faça pelo painel):
npx vercel@latest env add DATABASE_URL production
npx vercel@latest env add DIRECT_URL production
npx vercel@latest env add LOGIN_EMAIL production
npx vercel@latest env add LOGIN_SENHA production
npx vercel@latest env add SESSION_SECRET production
npx vercel@latest env add RESTAURANTE_NOME production
npx vercel@latest env add TIMEZONE production

npx vercel@latest          # deploy de preview
npx vercel@latest --prod   # deploy de produção
```

Valide primeiro o preview antes de publicar em produção. Nunca commite `.env` nem segredos.

### Fallback se o preset não detectar o Express

Se o deploy subir mas as rotas retornarem 404 (preset não detectou `src/app.js`), use o fallback:

1. Crie `api/index.js`:

```js
module.exports = require('../src/app');
```

2. Adicione um rewrite no `vercel.json`:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/api/index.js" }]
}
```

> Não mantenha os dois entrypoints sem necessidade; use o fallback apenas se a detecção automática falhar.

### O que mudou em relação ao Railway

- `railway.json` foi removido.
- O `setInterval` de ping no banco (a cada 15 min) foi removido, junto com `src/server.js`.
- A sessão deixou de usar `express-session` em memória (`MemoryStore`) e passou a usar `cookie-session` (compatível com serverless).

---

## Smoke test de integração

Com um banco de teste e o servidor local rodando:

```bash
# .env apontando para um banco de TESTE (nunca o de produção)
npx prisma migrate deploy
PORT=3100 npm run dev
```

Em outro terminal:

```bash
BASE_URL=http://127.0.0.1:3100 LOGIN_EMAIL="admin@restaurante.com" LOGIN_SENHA="sua-senha" node test/smoke.integration.js
```

O script testa: `/api/ping` público, API bloqueada sem sessão (401), login com senha + CSRF (403 sem token, 401 senha/e-mail errados, 302 sucesso), CRUD de saída com CSRF, cardápio do dia (carnes e acompanhamentos) com CSRF, criação de categoria/item/venda, `/api/relatorios`, relatório legado, PDF do relatório (`/api/relatorios/pdf`), páginas autenticadas (Caixa com painel de saídas e faixa do cardápio do dia, Tabela de preços com Cardápio do dia, Relatórios com Baixar PDF e exclusão de venda), redirect seguro, logout via POST e rate limit.

---

## Estrutura principal

```
prisma/
  schema.prisma                         Usuario, Categoria, Item, Venda, VendaItem, Saida, CardapioDia
  migrations/                           migrations (inclui 20261223120000_add_cardapio_dia e 20261223180000_add_usuario)
src/
  app.js                                monta o Express e exporta o app (entrypoint Vercel)
  local.js                              sobe o servidor local (app.listen)
  db.js                                 PrismaClient singleton
  lib/config.js                         restaurante, timezone, session secret
  lib/senha.js                          hash e verificação de senha (scrypt)
  lib/datas.js                          datas/fuso com Luxon
  lib/saidas.js                         validação/serialização/resumo de saídas
  lib/vendas.js                         validação da linha de produto avulso (nome e valor livres)
  lib/relatorio.js                      agregações puras do relatório + formato legado
  lib/cardapioDia.js                    validação/normalização do cardápio do dia
  lib/pdfRelatorio.js                   geração do PDF do relatório com pdfkit
  middleware/auth.js                    requireAuth, guard de API + CSRF, redirect seguro
  routes/auth.js                        login/logout
  routes/pages.js                       /, /cardapio (Tabela de preços + Cardápio do dia), /saidas, /relatorios
  routes/saidas.js                      GET/POST/PUT/DELETE /api/saidas
  routes/cardapioDia.js                 GET/PUT /api/cardapio-dia (carnes e acompanhamentos por data)
  routes/relatorios.js                  GET /api/relatorios e /api/relatorios/pdf
  routes/vendas.js                      vendas + /api/vendas/relatorio (legado)
  routes/categorias.js, itens.js, ping.js
  views/                                partials/head.ejs, partials/nav.ejs, login, caixa, cardapio, saidas, relatorios
public/
  app.js                                apiFetch (CSRF/401), moeda, escaparHtml, toast
  theme.js                              tema claro/escuro (data-theme)
  style.css                             design system, temas, responsivo, impressão
test/
  datas.test.js, relatorio.test.js, saidas.test.js, pdfRelatorio.test.js, auth.test.js, senha.test.js, cardapioDia.test.js
  smoke.integration.js                  smoke test autenticado (opcional, requer banco)
vercel.json
.env.example
```

---

## API (resumo)

Todas as rotas `/api/*` exigem sessão (401 sem login) e CSRF em métodos não-GET (header `X-CSRF-Token` ou campo `_csrf`; 403 se inválido), exceto `GET /api/ping`, que é público e não consulta o banco.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/ping` | Público: `{ ok: true }`. |
| GET | `/api/categorias` | Lista categorias. |
| POST/PUT/DELETE | `/api/categorias[/:id]` | CRUD de categorias (excluir remove os itens da categoria). |
| GET | `/api/itens` | Lista itens com categoria. |
| POST/PUT/DELETE | `/api/itens[/:id]` | CRUD de itens. |
| POST | `/api/vendas` | Cria venda (consolida itens repetidos, total calculado no servidor). Aceita `{ itemId: 0, nome, preco, qtd }` para o produto avulso de nome e valor livres. |
| GET | `/api/vendas/ultima` | Última venda. |
| DELETE | `/api/vendas/:id` | Cancela venda em transação. |
| GET | `/api/vendas/relatorio` | Relatório legado (sem datas = todas as vendas). |
| GET | `/api/saidas?inicio&fim` | Lista saídas + total/quantidade/porForma/porCategoria (padrão: hoje). |
| POST | `/api/saidas` | Cria saída (201). |
| PUT | `/api/saidas/:id` | Atualiza saída. |
| DELETE | `/api/saidas/:id` | Exclui saída. |
| GET | `/api/cardapio-dia?data=AAAA-MM-DD` | Carnes e acompanhamentos do dia (padrão: hoje). |
| PUT | `/api/cardapio-dia` | Salva carnes e acompanhamentos da data (`{ data, carnes, acompanhamentos }`). |
| GET | `/api/relatorios?inicio&fim` | Fechamento/relatório completo (resumo, formas, saídas, itens, por dia, vendas, saídas). |
| GET | `/api/relatorios/pdf?inicio&fim` | Baixa o relatório do período em PDF A4 (`Content-Disposition: attachment`). Valida o período (máx. 366 dias). |

Contrato detalhado em `docs/PLANO.md` (seção 8).

---

## Licença

Distribuído sob a licença MIT. Veja `LICENSE.md`.

---

<p align="center">
  Feito por <a href="https://github.com/Kkrloz">Kkrloz</a> · UpCaixa · gestão para restaurantes
</p>
