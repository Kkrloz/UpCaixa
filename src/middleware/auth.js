function requireAuth(req, res, next) {
  if (req.session.autenticado) return next();
  res.redirect('/login?redirect=' + encodeURIComponent(req.originalUrl));
}

module.exports = { requireAuth };