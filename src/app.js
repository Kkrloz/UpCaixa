const express = require('express');
const path = require('path');
const cookieSession = require('cookie-session');
const { sessionSecret, isProduction, restauranteNome } = require('./lib/config');
const { requireAuth, apiGuard, ensureCsrf } = require('./middleware/auth');

const app = express();

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
// Usa process.cwd() porque __dirname muda no bundle da Vercel.
app.set('views', path.join(process.cwd(), 'src', 'views'));
app.disable('x-powered-by');

// Cabeçalhos de segurança básicos.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// Arquivos estáticos (em produção a Vercel serve public/ pela CDN).
app.use(express.static(path.join(process.cwd(), 'public')));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Ping público, sem sessão e sem banco.
app.get('/api/ping', (req, res) => res.json({ ok: true }));

// Sessão em cookie assinado (compatível com serverless).
app.use(
  cookieSession({
    name: 'upcaixa.sid',
    keys: [sessionSecret()],
    maxAge: 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction()
  })
);

app.use(ensureCsrf);

app.use((req, res, next) => {
  res.locals.restaurante = restauranteNome();
  res.locals.csrfToken = res.locals.csrfToken || '';
  next();
});

// Rotas de autenticação (login/logout).
app.use('/', require('./routes/auth'));

// API protegida por sessão + CSRF em mutações.
app.use('/api', apiGuard);
app.use('/api/categorias', require('./routes/categorias'));
app.use('/api/itens', require('./routes/itens'));
app.use('/api/vendas', require('./routes/vendas'));
app.use('/api/saidas', require('./routes/saidas'));
app.use('/api/relatorios', require('./routes/relatorios'));
app.use('/api/cardapio-dia', require('./routes/cardapioDia'));

// Páginas protegidas (/, /cardapio, /saidas, /relatorios).
app.use('/', require('./routes/pages'));

app.use((req, res) => {
  if (req.path.startsWith('/api/') || req.path === '/api') {
    return res.status(404).json({ erro: 'Recurso não encontrado.' });
  }
  return res.status(404).send('Página não encontrada.');
});

// Handler de erro: JSON para API, mensagem genérica para páginas.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError) && err.status === 400) {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ erro: 'Requisição muito grande.' });
  }
  console.error('Erro interno:', err);
  if (req.path.startsWith('/api')) {
    return res.status(500).json({ erro: 'Erro interno do servidor.' });
  }
  return res.status(500).send('Erro interno do servidor.');
});

module.exports = app;
