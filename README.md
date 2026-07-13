<div align="center">
  <h1>🏪 UpCaixa</h1>
  <p><strong>Point-of-sale system for restaurants — fast, responsive, with dark/light theme.</strong></p>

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

## 📋 About

**UpCaixa** is a point-of-sale system for restaurants, designed to be fast and simple to use. Features an optimized cart (direct DOM manipulation, no innerHTML rebuild), keyboard shortcuts, password protection, and a responsive layout that works from desktop to mobile.

---

## ✨ Features

- **Checkout** — Fast cart with search, keyboard shortcuts, per-item notes, and payment selection
- **Menu** — CRUD for categories and items with loading states
- **Reports** — Period summary, bar chart, quick filters (today/yesterday/week/month), sale details, and CSV export
- **Payments** — Cash, Credit, Debit, and PIX
- **Dark/Light theme** — Toggle with localStorage persistence (no FOUC)
- **Password protection** — Session-based with express-session, all pages protected
- **Responsive layout** — 3 breakpoints (1024px, 768px, 480px), floating cart on mobile
- **Sale cancellation** — Cancel last sale with detailed confirmation

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser (Client)                        │
│  EJS + CSS + Vanilla JavaScript                              │
│                                                              │
│  /caixa  /cardapio  /relatorios  /login                      │
└──────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────┐
│                     Railway (Server)                          │
│  Node.js 20 + Express 4 + express-session                     │
│  Prisma ORM + EJS Template Engine                             │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐ │
│  │  Sales    │  │  Items   │  │Categories│  │     Auth     │ │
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

## 🛠️ Tech Stack

### Backend

| Technology | Version | Purpose |
|---|---|---|
| Node.js | 20+ | Runtime |
| Express | 4 | Web framework |
| Prisma | 5 | ORM |
| express-session | — | Cookie-based sessions |
| EJS | 3 | Template engine |

### Database

| Technology | Version | Purpose |
|---|---|---|
| PostgreSQL | 16 | Database |
| Supabase | — | Managed hosting |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL 16 (or a free [Supabase](https://supabase.com) account)

### Local Setup

```bash
git clone https://github.com/Kkrloz/UpCaixa.git
cd UpCaixa
npm install
```

Create a `.env` file:

```env
DATABASE_URL="postgresql://user:password@host:6543/db?pgbouncer=true"
DIRECT_URL="postgresql://user:password@host:5432/db"
SENHA_CAIXA=your-password-here
SESSION_SECRET=a-strong-secret-key
PORT=3000
```

Run migrations and start:

```bash
npm run build
npm run dev
```

Open `http://localhost:3000` and log in.

---

## 🔐 Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | Pooled connection URL (port 6543, with `?pgbouncer=true`) |
| `DIRECT_URL` | ✅ | Direct connection URL for migrations (port 5432) |
| `SENHA_CAIXA` | ✅ | System login password |
| `SESSION_SECRET` | ✅ | Secret key for signing session cookies |
| `PORT` | ❌ | Server port (default: 3000) |

---

## 🌐 Deploy

Deployed on [Railway](https://railway.app) from the `master` branch. The `railway.json` defines:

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

**Required Railway environment variables:**

- `DATABASE_URL` — Pooled Supabase PostgreSQL URL
- `DIRECT_URL` — Direct Supabase PostgreSQL URL
- `SENHA_CAIXA` — System password
- `SESSION_SECRET` — Session secret key

---

## 📄 License

Distributed under the MIT License.

---

<p align="center">
  Made by <a href="https://github.com/Kkrloz">Kkrloz</a>
</p>
