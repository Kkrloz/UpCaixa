(function () {
  'use strict';

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  function escaparHtml(valor) {
    if (valor === null || valor === undefined) return '';
    return String(valor).replace(/[&<>"']/g, function (ch) {
      switch (ch) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        case "'": return '&#39;';
        default: return ch;
      }
    });
  }

  function moeda(valor) {
    var n = Number(valor);
    if (!isFinite(n)) n = 0;
    try {
      return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    } catch (e) {
      return 'R$ ' + n.toFixed(2).replace('.', ',');
    }
  }

  /**
   * fetch padrão do app: adiciona X-CSRF-Token em métodos mutáveis e
   * redireciona para o login quando a sessão expirar (401).
   */
  function apiFetch(url, options) {
    var opts = options || {};
    var method = (opts.method || 'GET').toUpperCase();
    var headers = {};
    if (opts.headers) {
      for (var k in opts.headers) {
        if (Object.prototype.hasOwnProperty.call(opts.headers, k)) headers[k] = opts.headers[k];
      }
    }

    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      headers['X-CSRF-Token'] = csrfToken();
      if (typeof opts.body === 'string' && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    var init = {
      method: method,
      headers: headers,
      credentials: 'same-origin'
    };
    if (opts.body !== undefined) init.body = opts.body;

    return fetch(url, init).then(function (res) {
      if (res.status === 401 && !opts.skipAuthRedirect) {
        var destino = window.location.pathname + window.location.search;
        window.location.href = '/login?redirect=' + encodeURIComponent(destino);
        var err = new Error('Não autenticado.');
        err.status = 401;
        throw err;
      }
      return res;
    });
  }

  function garantirToast() {
    var toast = document.getElementById('toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    return toast;
  }

  function toast(msg, tipo) {
    var el = garantirToast();
    el.textContent = msg;
    el.className = 'toast ' + (tipo || 'success') + ' show';
    clearTimeout(el._timeout);
    el._timeout = setTimeout(function () {
      el.classList.remove('show');
    }, 3200);
  }

  window.apiFetch = apiFetch;
  window.upcaixa = {
    csrfToken: csrfToken,
    escaparHtml: escaparHtml,
    moeda: moeda,
    toast: toast
  };
})();
