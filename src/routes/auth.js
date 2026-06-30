const { Router } = require('express');
const router = Router();

router.get('/login', (req, res) => {
  if (req.session.autenticado) return res.redirect('/');
  res.render('login', { erro: null, redirect: req.query.redirect || '/' });
});

router.post('/login', (req, res) => {
  const { senha, redirect } = req.body;
  const senhaCorreta = process.env.SENHA_CAIXA || '2905';

  if (senha !== senhaCorreta) {
    return res.render('login', { erro: 'Senha incorreta', redirect: redirect || '/' });
  }

  req.session.autenticado = true;
  res.redirect(redirect || '/');
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

module.exports = router;