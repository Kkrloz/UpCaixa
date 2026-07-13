<div align="center">
  <h1>🏪 UpCaixa</h1>
  <p><strong>Sistema de frente de caixa para restaurantes — rápido, responsivo e com tema claro/escuro.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Node.js-20-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20">
    <img src="https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express 4">
    <img src="https://img.shields.io/badge/Prisma-5-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 5">
    <img src="https://img.shields.io/badge/PostgreSQL-16-316192?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 16">
    <br>
    <img src="https://img.shields.io/badge/EJS-FFCA28?style=for-the-badge&logo=ejs&logoColor=black" alt="EJS">
    <img src="https://img.shields.io/badge/Railway-0B0D0E?style=for-the-badge&logo=railway&logoColor=white" alt="Railway">
    <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase">
  </p>
</div>

---

## 📋 Sobre

O **UpCaixa** é um sistema de frente de caixa para restaurantes, projetado para ser rápido e simples de usar. Com carrinho otimizado (manipulação direta de DOM, sem rebuild de innerHTML), atalhos de teclado, proteção por senha e layout responsivo que funciona do desktop ao celular.

---

## ✨ Funcionalidades

- **Frente de caixa** — Carrinho rápido com busca, atalhos de teclado, observações por item e seleção de pagamento
- **Cardápio** — CRUD de categorias e itens com loading states
- **Relatórios** — Resumo por período, gráfico de barras, filtros (hoje/ontem/semana/mês), detalhamento de vendas e exportação CSV
- **Pagamentos** — Dinheiro, Crédito, Débito e PIX
- **Tema claro/escuro** — Alternância com persistência em localStorage (sem FOUC)
- **Proteção por senha** — Sessão com express-session, todas as páginas protegidas
- **Layout responsivo** — 3 breakpoints (1024px, 768px, 480px), carrinho flutuante no mobile
- **Cancelamento de venda** — Última venda com confirmação detalhada

---

## 🏗️ Arquitetura

```
┌─────────────────────────────────────────────────────────────┐
│                     Navegador (Cliente)                      │
│  EJS + CSS + JavaScript Vanilla                              │
│                                                              │
│  /caixa  /cardapio  /relatorios  /login                      │
└──────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────┐
│                     Railway (Servidor)                        │
│  Node.js 20 + Express 4 + express-session                     │
│  Prisma ORM + EJS Template Engine                             │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐ │
│  │  Vendas   │  │  Itens   │  │Categorias│  │  Autenticação│ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬───────┘ │
│       └──────────────┴─────────────┴────────────────┘         │
│                           │                                   │
│                    ┌──────┴──────┐                            │
│                    │ PostgreSQL  │                            │
│                    │ (Supabase)  │                            │
│                    └─────────────┘                            │
└──────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tecnologias

### Backend

| Tecnologia | Versão | Finalidade |
|---|---|---|
| Node.js | 20+ | Runtime |
| Express | 4 | Framework web |
| Prisma | 5 | ORM |
| express-session | — | Sessão via cookie |
| EJS | 3 | Template engine |

### Banco de Dados

| Tecnologia | Versão | Finalidade |
|---|---|---|
| PostgreSQL | 16 | Banco de dados |
| Supabase | — | Hospedagem gerenciada |

---

## 🚀 Começando

### Pré-requisitos

- Node.js 20+
- PostgreSQL 16 (ou conta gratuita no [Supabase](https://supabase.com))

### Setup local

```bash
git clone https://github.com/Kkrloz/UpCaixa.git
cd UpCaixa
npm install
```

Configure o arquivo `.env`:

```env
DATABASE_URL="postgresql://usuario:senha@host:6543/banco?pgbouncer=true"
DIRECT_URL="postgresql://usuario:senha@host:5432/banco"
SENHA_CAIXA=sua-senha-aqui
SESSION_SECRET=uma-chave-secreta-forte
PORT=3000
```

Execute as migrações e inicie:

```bash
npm run build
npm run dev
```

Acesse `http://localhost:3000` e faça login.

---

## 🔐 Variáveis de Ambiente

| Variável | Obrigatório | Descrição |
|---|---|---|
| `DATABASE_URL` | ✅ | URL de conexão poolada (porta 6543, com `?pgbouncer=true`) |
| `DIRECT_URL` | ✅ | URL de conexão direta para migrações (porta 5432) |
| `SENHA_CAIXA` | ✅ | Senha de acesso ao sistema |
| `SESSION_SECRET` | ✅ | Chave secreta para assinar cookies de sessão |
| `PORT` | ❌ | Porta do servidor (default: 3000) |

---

## 🌐 Deploy

O deploy é feito no [Railway](https://railway.app) a partir do branch `master`. O `railway.json` define:

```json
{
  "build": { "builder": "NIXPACKS" },
  "deploy": {
    "startCommand": "prisma migrate deploy && node src/server.js",
    "healthcheckPath": "/login",
    "healthcheckTimeout": 30
  }
}
```

**Variáveis necessárias no Railway:**

- `DATABASE_URL` — URL poolada do Supabase PostgreSQL
- `DIRECT_URL` — URL direta do Supabase PostgreSQL
- `SENHA_CAIXA` — Senha do sistema
- `SESSION_SECRET` — Chave secreta da sessão

---

## 📄 Licença

Distribuído sob a licença MIT.

---

<p align="center">
  Feito por <a href="https://github.com/Kkrloz">Kkrloz</a>
</p>
