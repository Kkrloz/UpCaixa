# AGENTS.md — UpCaixa (Self Service Regional)

Este arquivo é lido automaticamente pelo Freebuff/Codebuff. Leia também, nesta ordem:

1. `docs/PLANO.md` — especificação completa (fonte de verdade).
2. `skills.md` — playbook passo a passo de implementação.
3. Skill de projeto: `.agents/skills/upcaixa-web/SKILL.md` (pode ser carregada como `/upcaixa-web`).

## Missão desta rodada

Implementar **somente a versão web** do UpCaixa com:

1. **Login/branding:** "Self Service Regional" (configurável), login repaginado, sessão em cookie assinado, CSRF, API protegida, logout POST.
2. **Saídas do dia:** nova página `/saidas` + API + tabela `Saida` para registrar despesas/compras do dia.
3. **Relatórios:** reformular `/relatorios` como **fechamento diário de caixa** + visão por período, com saídas, resultado líquido, conferência de dinheiro, copiar/CSV/imprimir.
4. **Deploy Vercel:** substituir Railway por Vercel (configs, entrypoint, build com migration, README, `.env.example`; remover `railway.json`).

**Fora do escopo:** app desktop, Rust, egui, SQLite, instalador, sincronização offline. O cliente cancelou essa parte — não crie nada disso.

## Regras rápidas

- Stack atual: Node.js 20+, Express 4, EJS 3, Prisma 5, PostgreSQL (Supabase). Frontend sem framework: CSS + JS puro. Novas deps permitidas: `cookie-session`, `luxon`.
- Não reescreva o Caixa nem o Cardápio além do necessário para `apiFetch`/CSRF, marca e correções de bugs descritas no plano.
- Preserve os endpoints legados, especialmente `GET /api/vendas/relatorio` (formato antigo).
- Nunca commite `.env` nem segredos. Não use o banco de produção para testes.
- Deploy de produção só com credenciais disponíveis e após validar localmente. Se não houver login Vercel, deixe os comandos documentados.
- Código, UI, mensagens e documentação em **português do Brasil**.
- Siga `docs/PLANO.md` para contratos de API, fórmulas, schema, migration SQL e UX. Em caso de dúvida, o plano vence.

## Ambiente local (dados conhecidos)

- Repositório: `C:\info\projetos\UpCaixa` (branch `master`, remoto `Kkrloz/UpCaixa`).
- Node/npm instalados; `gh` autenticado como `Kkrloz`; rede/npm funcionando.
- Não há `.env` nem credenciais de Supabase/Vercel no repositório.
- PostgreSQL 18 local instalado como serviço (porta 5432), mas a senha não é conhecida. Para testes de integração, prefira um cluster temporário com `initdb -A trust` em `C:\Users\Carlos\AppData\Local\Temp\opencode\pgdata` na porta `55432` usando os binários em `C:\Program Files\PostgreSQL\18\bin`. Nunca altere o serviço existente.
- Vercel CLI não estava instalado; pode ser usado via `npx vercel@latest`.

## Verificação mínima antes de dizer que terminou

```powershell
npm install
npm test
npm run build
# com banco de teste:
# npx prisma migrate deploy
# node src/local.js  -> smoke test das páginas e APIs
```

- `npm test` precisa passar sem banco.
- Smoke test autenticado: login, CSRF, CRUD de saída, `/api/relatorios`, criar/cancelar venda, páginas `/saidas` e `/relatorios`.
- Verifique visualmente (navegador/prints) login, saídas e relatórios em tema claro/escuro e largura mobile.
- Rode `git status` e confirme que só os arquivos esperados mudaram e que nenhum segredo entrou no diff.

## Registro no Obsidian (obrigatório)

O Obsidian é o "mega brain" do cliente. Durante a implementação, atualize as notas em:

`C:\Users\Carlos\Documents\obsidian\UpCaixa\`

- `Checklist.md` — marque o que concluiu e anote o que ficou pendente.
- `Decisões.md` — registre qualquer decisão nova ou desvio do plano.
- `UpCaixa.md` / `Arquitetura.md` — atualize o estado real no final.
- `Sessão de Implementação.md` — crie/atualize com data, arquivos alterados, testes rodados e resultado do deploy.

Não grave segredos, tokens ou senhas nessas notas. Se o agente não tiver acesso ao caminho fora do repositório, registre isso no relatório final.

## Entrega esperada

- Código funcionando + testes verdes + docs atualizados (README, `.env.example`, notas).
- Commits pequenos e descritivos conforme avançar (não deixe tudo em um único commit gigante).
- Relatório final curto: o que mudou, como testar, o que ficou pendente (ex.: deploy Vercel sem credenciais) e caminhos dos arquivos principais.
