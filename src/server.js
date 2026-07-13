const express = require('express');
const path = require('path');
const session = require('express-session');
const prisma = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

app.use('/api', require('./routes/ping'));
app.use('/', require('./routes/auth'));
app.use('/', require('./routes/pages'));
app.use('/api/itens', require('./routes/itens'));
app.use('/api/categorias', require('./routes/categorias'));
app.use('/api/vendas', require('./routes/vendas'));

app.use((err, req, res, next) => {
  console.error('Erro interno:', err);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});

app.listen(PORT, () => {
  console.log(`UpCaixa rodando em http://localhost:${PORT}`);
  const ping = () => prisma.$queryRaw`SELECT 1`.catch(e => console.error('Ping DB error:', e.message));
  setInterval(ping, 15 * 60 * 1000);
  ping();
});
