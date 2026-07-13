# UpCaixa

Sistema de frente de caixa para restaurantes — rápido, responsivo e com tema claro/escuro.

## Funcionalidades

- **Frente de caixa** com carrinho rápido (manipulação de elementos DOM, sem rebuild de `innerHTML`)
- **Cardápio** — CRUD de categorias e itens com preço
- **Relatórios** — resumo por período, gráfico de barras, filtros rápidos (hoje, ontem, semana, mês), detalhamento de vendas, exportação CSV
- **Pagamentos** — Dinheiro, Crédito, Débito, PIX
- **Observações** por item no carrinho
- **Busca** de itens por nome
- **Atalhos de teclado** — Enter (finalizar), Esc (cancelar), 1-9 (abas de categoria)
- **Cancelamento** da última venda com confirmação detalhada
- **Tema claro/escuro** com persistência em `localStorage` (sem FOUC)
- **Layout responsivo** — 3 breakpoints (1024px, 768px, 480px), carrinho flutuante no mobile
- **Proteção por senha** — todas as páginas exigem autenticação via sessão

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Backend | Node.js, Express |
| ORM | Prisma |
| Banco | PostgreSQL (Supabase) |
| Template | EJS |
| Deploy | Railway |
| Frontend | CSS puro (variáveis, animações, responsivo) |

## Pré-requisitos

- Node.js 18+
- PostgreSQL (ou conta gratuita no [Supabase](https://supabase.com))
- [Railway CLI](https://docs.railway.app/develop/cli) (opcional, para deploy)

## Setup local

```bash
git clone https://github.com/Kkrloz/UpCaixa.git
cd UpCaixa
npm install
```

Crie um arquivo `.env` na raiz:

```env
DATABASE_URL="postgresql://usuario:senha@host:6543/banco?pgbouncer=true"
DIRECT_URL="postgresql://usuario:senha@host:5432/banco"
SENHA_CAIXA=1234
SESSION_SECRET=uma-chave-secreta-forte-aqui
PORT=3000
```

Execute as migrações e inicie o servidor:

```bash
npm run build
npm run dev
```

Acesse `http://localhost:3000` e faça login com a senha definida em `SENHA_CAIXA`.

## Deploy no Railway

1. Crie um projeto no [Railway](https://railway.app)
2. Conecte o repositório do GitHub
3. Adicione um banco PostgreSQL (Railway ou Supabase)
4. Configure as variáveis de ambiente no dashboard do Railway:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `SENHA_CAIXA`
   - `SESSION_SECRET`
5. O `railway.json` já configura o build com Nixpacks e o comando de start:
   ```
   prisma migrate deploy && node src/server.js
   ```

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `DATABASE_URL` | Sim | URL de conexão com o banco (pooled) |
| `DIRECT_URL` | Sim | URL de conexão direta para migrações |
| `SENHA_CAIXA` | Sim | Senha de acesso ao sistema |
| `SESSION_SECRET` | Sim | Chave secreta para assinar cookies de sessão |
| `PORT` | Não | Porta do servidor (default: 3000) |

## Licença

MIT
