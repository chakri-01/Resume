/* ResumeHealth V2 — public portfolio page bootstrap.
   Reads the portfolio from the URL fragment (#d=<base64url>) or from the cloud
   via /api/portfolio?s=<slug>, then renders it with RH2Portfolio. */
(function () {
  'use strict';
  const P = window.RH2Portfolio;
  const root = document.getElementById('pf-root');
  if (!P || !root) return;

  function decode(str) {
    try {
      const s = String(str || '').trim();
      if (!s || s.length > 24000 || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
      const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
      const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const obj = JSON.parse(new TextDecoder().decode(bytes));
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !obj.name) return null;
      if (JSON.stringify(obj).length > 60000) return null;
      return obj;
    } catch (e) { return null; }
  }

  function showError(title, text) {
    document.body.className = 'pf-boot';
    root.className = 'pf-boot-box';
    root.innerHTML = '<span class="pf-boot-ico" aria-hidden="true">RH</span><h1>' + P.esc(title) + '</h1><p>' + P.esc(text) + '</p>' +
      '<a href="index.html#/portfolio">Build your own portfolio with ResumeHealth</a>';
  }

  function apply(data) {
    const d = P.normalize(data);
    let style = document.getElementById('pf-style');
    if (!style) { style = document.createElement('style'); style.id = 'pf-style'; document.head.appendChild(style); }
    style.textContent = P.CSS;
    document.body.className = 'pf pf-design-' + d.design + ' pf-theme-' + d.theme;
    document.body.style.cssText = P.themeVars(d);
    root.className = '';
    root.setAttribute('aria-live', 'off');
    root.innerHTML = P.renderBody(d);
    document.title = d.name + ' — ' + d.role;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', (d.tagline || (d.role + ' — portfolio of ' + d.name)).slice(0, 158));
    const ogT = document.querySelector('meta[property="og:title"]');
    if (ogT) ogT.setAttribute('content', d.name + ' — ' + d.role);
    const ogD = document.querySelector('meta[property="og:description"]');
    if (ogD) ogD.setAttribute('content', (d.tagline || '').slice(0, 180));
    document.documentElement.setAttribute('data-portfolio-ready', '1');
  }

  /* 1) self-contained link: #d=<encoded> */
  const hash = location.hash || '';
  const direct = hash.indexOf('#d=') === 0 ? decode(hash.slice(3)) : null;
  if (direct) { apply(direct); return; }

  /* 2) cloud link: ?s=<slug> */
  const params = new URLSearchParams(location.search);
  const slug = (params.get('s') || '').trim();
  if (!slug) {
    showError('This portfolio link is incomplete', 'The link is missing its portfolio data. Ask the owner to send the full link again — it should include everything after the # or ?s= part.');
    return;
  }
  if (!/^[a-z0-9]{6,24}$/i.test(slug)) {
    showError('This portfolio link is not valid', 'The portfolio id in the link looks malformed. Check that you copied the whole link.');
    return;
  }
  fetch('/api/portfolio?s=' + encodeURIComponent(slug), { headers: { 'Accept': 'application/json' } })
    .then(r => r.json().catch(() => null).then(d => ({ ok: r.ok, status: r.status, d: d })))
    .then(res => {
      if (res.ok && res.d && res.d.ok && res.d.data) { apply(res.d.data); return; }
      const code = res.d && res.d.code;
      if (res.status === 404) showError('Portfolio not found', 'This portfolio does not exist or has been removed by its owner.');
      else if (code === 'DB_NOT_CONFIGURED') showError('Cloud portfolios are not enabled here', 'This link needs cloud portfolio storage, which is not configured on this deployment. Ask the owner for the self-contained share link instead.');
      else showError('Could not load this portfolio', (res.d && res.d.error) || 'The portfolio service is unavailable right now. Please try again in a moment.');
    })
    .catch(() => showError('Could not load this portfolio', 'Network error — check your connection and try again.'));
})();
