const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.json());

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
});
