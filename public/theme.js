(function () {
  'use strict';

  var KEY = 'upcaixa-theme';

  function temaAtual() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function atualizarBotao() {
    var btn = document.getElementById('themeToggle');
    if (!btn) return;
    var escuro = temaAtual() === 'dark';
    var rotulo = escuro ? 'Ativar tema claro' : 'Ativar tema escuro';
    btn.setAttribute('aria-pressed', escuro ? 'true' : 'false');
    btn.setAttribute('aria-label', rotulo);
    btn.setAttribute('title', rotulo);
  }

  function aplicarTema(tema) {
    var t = tema === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    try {
      localStorage.setItem(KEY, t);
    } catch (e) {
      /* armazenamento indisponível: segue sem persistir */
    }
    atualizarBotao();
  }

  window.toggleTheme = function () {
    aplicarTema(temaAtual() === 'dark' ? 'light' : 'dark');
  };

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('#themeToggle') : null;
    if (btn) window.toggleTheme();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', atualizarBotao);
  } else {
    atualizarBotao();
  }
})();
