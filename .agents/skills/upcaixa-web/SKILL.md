---
name: upcaixa-web
description: Implementa a rodada web do UpCaixa (Self Service Regional) — login seguro, saídas do dia, relatórios de fechamento diário de caixa e deploy na Vercel. Use ao trabalhar neste repositório.
license: MIT
metadata:
  category: development
  project: upcaixa
---

# UpCaixa Web — Self Service Regional

## Quando usar

Sempre que for implementar, revisar ou testar o UpCaixa nesta rodada. O escopo é **somente web** (Node.js + Express + EJS + Prisma + PostgreSQL/Supabase). Não crie app desktop, Rust, egui, SQLite, instalador nem sincronização offline.

## Leia antes de agir

1. `AGENTS.md` — regras do repositório e ambiente.
2. `docs/PLANO.md` — especificação normativa (contratos, fórmulas, schema, migration, UX, deploy).
3. `skills.md` — playbook detalhado passo a passo.

## Fluxo obrigatório

1. Inspecione o estado atual do repositório e confirme que não há alterações inesperadas.
2. Siga a ordem de implementação de `docs/PLANO.md` (seção 10):
   fundação → datas → saídas (schema/migration/rota) → auth/CSRF → relatórios → views → CSS/JS → Vercel → testes/docs.
3. Após cada bloco: rode os testes possíveis, corrija e faça um commit descritivo.
4. Use as fórmulas e contratos de `docs/PLANO.md` sem inventar campos ou renomear chaves.
5. Antes de concluir, faça o smoke test autenticado e verifique as telas no navegador (claro/escuro e mobile).
6. Atualize as notas do Obsidian em `C:\Users\Carlos\Documents\obsidian\UpCaixa\` (`Checklist.md`, `Decisões.md`, `Sessão de Implementação.md`). Nunca grave segredos.

## Pontos críticos

- **Login:** senha única (`SENHA_CAIXA`), sessão em `cookie-session`, CSRF em login/logout e em toda a API mutável, rate limit, redirect seguro, logout via POST.
- **API:** `GET /api/ping` é público; todo o resto de `/api/*` exige sessão (401) e CSRF em métodos não-GET (403).
- **Datas:** use `luxon` com `TIMEZONE` (padrão `America/Fortaleza`). Nunca filtre `Venda.criadoEm` com `new Date('YYYY-MM-DD')` em UTC.
- **Saídas:** tabela `Saida`, página `/saidas`, CRUD validado no servidor, filtro por data, cards e lista.
- **Relatórios:** `/api/relatorios` + `/relatorios` como fechamento diário (dia único) e visão de período; resultado = faturamento − saídas; dinheiro esperado na gaveta = vendas em dinheiro − saídas em dinheiro (sem fundo de troco); manter `/api/vendas/relatorio` legado.
- **Frontend:** `app.js` no `<head>` sem `defer`; use `apiFetch` e `escaparHtml`; CSV com BOM/`;`/vírgula decimal; CSS de impressão.
- **Vercel:** `src/app.js` exporta o app; `src/local.js` só para local; `vercel.json` com `buildCommand` e `includeFiles: "src/views/**"`; remover `railway.json`; nunca commitar `.env`.
- **Deploy:** só publique se houver credenciais Vercel e após validar; caso contrário, documente os comandos e marque como pendente.

## Critérios de pronto

- `npm test` verde sem banco e `npm run build` funcionando.
- Login, saídas, relatórios, caixa e cardápio funcionando com sessão + CSRF.
- Migration `Saida` e índices presentes.
- Configuração Vercel + README + `.env.example` atualizados; `railway.json` removido.
- Notas do Obsidian atualizadas e relatório final com o que mudou, como testar e pendências.
