/* ResumeHealth V2 — core runtime: utilities, theme, API client, hash router, modals, builder bridge.
   Depends on: app.js (exposes window.ResumeHealthApp). No external libraries. */
(function () {
  'use strict';

  const RH2 = window.RH2 = window.RH2 || {};
  const STORE_PREFIX = 'rh2:';
  const BASE_TITLE = 'ResumeHealth V2 — Build. Analyze. Improve. Get Hired.';

  /* ---------------- basic helpers ---------------- */

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ESC_MAP[ch]); }
  function el(html) { const t = document.createElement('template'); t.innerHTML = String(html).trim(); return t.content.firstElementChild; }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function uid(prefix) { return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function debounce(fn, ms) { let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms || 200); }; }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function plural(n, one, many) { return n + ' ' + (Math.abs(n) === 1 ? one : (many || one + 's')); }
  function fmtDate(value) {
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
  function timeAgo(value) {
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    const s = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000));
    if (s < 60) return 'just now';
    const m = Math.floor(s / 60); if (m < 60) return m + 'm ago';
    const h = Math.floor(m / 60); if (h < 24) return h + 'h ago';
    const days = Math.floor(h / 24); if (days < 30) return days + 'd ago';
    const mo = Math.floor(days / 30); if (mo < 12) return mo + 'mo ago';
    return Math.floor(mo / 12) + 'y ago';
  }
  function stripHtml(html) { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function titleCase(s) { return String(s || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }
  function cap(s) { s = String(s == null ? '' : s); return s.charAt(0).toUpperCase() + s.slice(1); }

  Object.assign(RH2, { version: '2.0.0', esc, el, qs, qsa, uid, debounce, clamp, plural, fmtDate, timeAgo, stripHtml, titleCase, cap });

  /* ---------------- tiny event bus ---------------- */
  const listeners = {};
  RH2.on = function (name, fn) { (listeners[name] = listeners[name] || []).push(fn); return () => RH2.off(name, fn); };
  RH2.off = function (name, fn) { const l = listeners[name]; if (!l) return; const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); };
  RH2.emit = function (name, data) { (listeners[name] || []).slice().forEach(fn => { try { fn(data); } catch (e) { console.error('[RH2]', e); } }); };

  /* ---------------- localStorage helpers ---------------- */
  RH2.store = {
    get(key, fallback) {
      try { const raw = localStorage.getItem(STORE_PREFIX + key); return raw == null ? fallback : JSON.parse(raw); }
      catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(STORE_PREFIX + key, JSON.stringify(value)); return true; }
      catch (e) { return false; }
    },
    remove(key) { try { localStorage.removeItem(STORE_PREFIX + key); } catch (e) { /* ignore */ } }
  };

  /* ---------------- icons (inline SVG, currentColor) ---------------- */
  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/>',
    sparkles: '<path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/><path d="m5 14 .7 1.8L7.5 16.5l-1.8.7L5 19l-.7-1.8L2.5 16.5l1.8-.7z"/>',
    shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4M8 22h8"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z"/>',
    trending: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v5M12 17.5h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6h.01"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4l11-11-4-4L4 16z"/><path d="m13 7 4 4"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    logout: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5"/><path d="M15 8l4 4-4 4"/><path d="M19 12H9"/>',
    gauge: '<path d="M12 14 16 9"/><path d="M4 18a9 9 0 1 1 16 0"/>',
    code: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>'
  };
  RH2.icon = function (name, cls) {
    const p = ICON_PATHS[name] || ICON_PATHS.info;
    return '<svg class="v2-ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  };

  /* ---------------- toasts ---------------- */
  function toastHost() {
    let host = document.getElementById('v2-toasts');
    if (!host) {
      host = el('<div id="v2-toasts" class="v2-toasts" role="region" aria-live="polite" aria-label="Notifications"></div>');
      document.body.appendChild(host);
    }
    return host;
  }
  RH2.toast = function (message, type, ms) {
    const kind = type || 'info';
    const icon = kind === 'success' ? 'check' : kind === 'error' ? 'alert' : kind === 'warn' ? 'alert' : 'info';
    const node = el('<div class="v2-toast v2-toast-' + kind + '" role="' + (kind === 'error' ? 'alert' : 'status') + '">' +
      RH2.icon(icon) + '<span>' + esc(message) + '</span>' +
      '<button type="button" class="v2-toast-x" aria-label="Dismiss notification">' + RH2.icon('x') + '</button></div>');
    const host = toastHost();
    host.appendChild(node);
    const kill = () => { node.classList.add('is-leaving'); setTimeout(() => node.remove(), 220); };
    node.querySelector('.v2-toast-x').addEventListener('click', kill);
    setTimeout(kill, ms || (kind === 'error' ? 7000 : 4200));
    return node;
  };

  /* ---------------- clipboard + download ---------------- */
  RH2.copy = async function (text) {
    const value = String(text == null ? '' : text);
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(value); return true; }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = value; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      return ok;
    } catch (e) { return false; }
  };
  RH2.download = function (content, filename, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  RH2.safeFilename = function (name, fallback) {
    return (String(name || '').trim().replace(/[^a-zA-Z0-9 _-]/g, '').trim().replace(/\s+/g, '-') || fallback || 'ResumeHealth');
  };

  /* ---------------- API client ---------------- */
  RH2.api = async function (path, opts) {
    const o = opts || {};
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), o.timeout || 32000);
    try {
      const res = await fetch(path, {
        method: o.method || 'GET',
        headers: Object.assign({ 'Accept': 'application/json' }, o.body ? { 'Content-Type': 'application/json' } : {}, o.headers || {}),
        body: o.body ? JSON.stringify(o.body) : undefined,
        signal: controller.signal
      });
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok || (data && data.ok === false)) {
        return { ok: false, status: res.status, data: data || {}, error: (data && data.error) || ('Request failed (HTTP ' + res.status + ')'), code: (data && data.code) || 'HTTP_' + res.status };
      }
      return { ok: true, status: res.status, data: data || {}, error: '' };
    } catch (e) {
      const aborted = e && e.name === 'AbortError';
      return { ok: false, status: 0, data: {}, error: aborted ? 'The request timed out. Please try again.' : 'Network error — could not reach the server.', code: aborted ? 'TIMEOUT' : 'NETWORK' };
    } finally { clearTimeout(timer); }
  };

  let healthPromise = null;
  RH2.health = function (force) {
    if (!healthPromise || force) {
      healthPromise = RH2.api('/api/health', { timeout: 6000 }).then(r => {
        if (r.ok && r.data && r.data.ok) return r.data;
        return { ok: false, offline: true, ai: { configured: false }, supabase: { configured: false }, payments: { configured: false } };
      });
    }
    return healthPromise;
  };

  /* ---------------- theme (light / dark) ---------------- */
  const THEME_KEY = 'rh-theme';
  const theme = {
    get() { try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; } },
    apply(mode) {
      const m = mode === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', m);
      try { localStorage.setItem(THEME_KEY, m); } catch (e) { /* ignore */ }
      qsa('[data-theme-toggle]').forEach(btn => {
        btn.setAttribute('aria-pressed', m === 'dark' ? 'true' : 'false');
        btn.setAttribute('aria-label', m === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        btn.title = m === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
        btn.innerHTML = RH2.icon(m === 'dark' ? 'sun' : 'moon') + '<span class="v2-theme-label">' + (m === 'dark' ? 'Light' : 'Dark') + '</span>';
      });
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', m === 'dark' ? '#0b1620' : '#0b1f2a');
      // Sync Monaco Editor theme
      if (window.monaco) {
        window.monaco.editor.setTheme(m === 'dark' ? 'vs-dark' : 'vs');
      }
      RH2.emit('theme', m);
    },
    set(mode) { theme.apply(mode); },
    toggle() { theme.apply(theme.get() === 'dark' ? 'light' : 'dark'); },
    current() { return theme.get(); }
  };
  theme.apply(theme.get());
  RH2.theme = theme;
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (btn) theme.toggle();
  });

  /* ---------------- generic modal ---------------- */
  let modalState = null;
  function ensureModalRoot() {
    let root = document.getElementById('v2-modal-root');
    if (!root) { root = el('<div id="v2-modal-root" class="v2-modal-root" hidden></div>'); document.body.appendChild(root); }
    return root;
  }
  function closeModal() {
    const root = ensureModalRoot();
    if (root.hidden) return;
    root.hidden = true; root.innerHTML = '';
    document.body.classList.remove('v2-modal-open');
    if (modalState && modalState.onClose) { try { modalState.onClose(); } catch (e) { /* ignore */ } }
    const prev = modalState && modalState.prevFocus;
    modalState = null;
    if (prev && document.contains(prev)) prev.focus({ preventScroll: true });
  }
  function openModal(opts) {
    const o = opts || {};
    closeModal();
    const root = ensureModalRoot();
    const titleId = 'v2-modal-title-' + Math.random().toString(36).slice(2, 7);
    root.innerHTML =
      '<div class="v2-modal-backdrop" data-v2-modal-close></div>' +
      '<div class="v2-modal-card ' + (o.size === 'lg' ? 'is-lg' : o.size === 'xl' ? 'is-xl' : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + titleId + '" tabindex="-1">' +
        '<div class="v2-modal-head"><h2 id="' + titleId + '">' + esc(o.title || '') + '</h2>' +
          '<button type="button" class="v2-icon-btn" data-v2-modal-close aria-label="Close dialog">' + RH2.icon('x') + '</button></div>' +
        '<div class="v2-modal-body">' + (o.body || '') + '</div>' +
        (o.footer ? '<div class="v2-modal-foot">' + o.footer + '</div>' : '') +
      '</div>';
    root.hidden = false;
    document.body.classList.add('v2-modal-open');
    modalState = { prevFocus: document.activeElement, onClose: o.onClose };
    const card = root.querySelector('.v2-modal-card');
    const focusable = card.querySelector('input, select, textarea, button:not([data-v2-modal-close]), a[href]') || root.querySelector('.v2-modal-card');
    if (focusable) setTimeout(() => { try { focusable.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
    root.onclick = e => { if (e.target.closest('[data-v2-modal-close]')) closeModal(); };
    root.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key !== 'Tab') return;
      const items = qsa('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', card).filter(n => n.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    if (typeof o.onMount === 'function') { try { o.onMount(root.querySelector('.v2-modal-body'), closeModal, root); } catch (e) { console.error(e); } }
    return { close: closeModal, el: root };
  }
  RH2.openModal = openModal;
  RH2.closeModal = closeModal;

  /* ---------------- hash router ---------------- */
  RH2.routes = {};
  RH2.register = function (name, def) { RH2.routes[name] = def; };
  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '');
    const m = raw.match(/^\/([a-z0-9-]+)(?:\?(.*))?$/i);
    if (m) return { name: m[1].toLowerCase(), params: new URLSearchParams(m[2] || ''), anchor: '' };
    return { name: 'home', params: new URLSearchParams(), anchor: raw };
  }
  RH2.parseHash = parseHash;
  RH2.navigate = function (hash) {
    const h = String(hash || '#top');
    if (location.hash === h) { applyRoute(true); return; }
    location.hash = h;
  };

  let currentName = null;
  function hideIntroForRoute() {
    const overlay = document.getElementById('intro-overlay');
    if (overlay && !overlay.hidden) { overlay.hidden = true; overlay.classList.remove('is-leaving'); }
    document.body.classList.remove('intro-open');
  }
  function revealHome() {
    qsa('.reveal').forEach(n => n.classList.add('is-visible'));
  }
  function applyRoute(force) {
    const r = parseHash();
    let name = r.name;
    if (name !== 'home' && !RH2.routes[name]) {
      if (!force) { history.replaceState(null, '', '#top'); }
      name = 'home'; r.anchor = '';
    }
    const app = document.getElementById('v2-app');
    const main = document.querySelector('main#top');
    const prev = currentName;
    const def = name === 'home' ? null : RH2.routes[name];

    if (name === 'home') {
      qsa('.v2-view').forEach(v => { v.hidden = true; });
      if (app) app.hidden = true;
      const isLandingAnchor = r.anchor === 'top' || r.anchor === 'landing' || (r.anchor && document.getElementById(r.anchor));
      if (!isLandingAnchor) {
        /* Default home = premium dashboard (real user data). Landing page is at #top / #landing. */
        document.body.classList.add('v2-route');
        if (app) app.hidden = false;
        if (main) main.hidden = true;
        const view = qsa('.v2-view[data-view="dashboard"]')[0];
        if (view) {
          view.hidden = false;
          try { RH2.routes['dashboard'].show(view, r.params, prev === 'dashboard'); } catch (e) { console.error('[RH2 route dashboard]', e); }
        }
        document.title = 'Dashboard · ResumeHealth';
        qsa('[data-nav]').forEach(a => { const on = a.dataset.nav === 'dashboard'; a.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
        const changed = prev !== 'dashboard';
        currentName = 'dashboard';
        closeDrawer();
        window.scrollTo(0, 0);
        RH2.emit('route', { name: 'dashboard-premium', params: r.params });
        return;
      }
      /* Landing page route (#top, #landing, or empty with no anchor) */
      if (app) app.hidden = true;
      if (main) main.hidden = false;
      document.body.classList.remove('v2-route');
      if (prev && prev !== 'home' && RH2.routes[prev] && RH2.routes[prev].hide) { try { RH2.routes[prev].hide(); } catch (e) { /* ignore */ } }
      revealHome();
      document.title = prev === 'home' || prev === null ? document.title : 'ResumeHealth V2 — 20 Free Resume Designs, AI Analyzer & Career Tools';
      qsa('[data-nav]').forEach(a => { const on = a.dataset.nav === 'home'; a.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      const changed = prev !== 'home';
      currentName = 'home';
      closeDrawer();
      if (r.anchor && r.anchor !== 'top') {
        setTimeout(() => {
          const target = document.getElementById(r.anchor);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          else window.scrollTo(0, 0);
        }, changed ? 40 : 0);
      } else if (changed) window.scrollTo(0, 0);
      RH2.emit('route', { name: 'home', params: r.params });
      return;
    }

    /* V2 view */
    if (prev && prev !== 'home' && prev !== name && RH2.routes[prev] && RH2.routes[prev].hide) { try { RH2.routes[prev].hide(); } catch (e) { /* ignore */ } }
    hideIntroForRoute();
    document.body.classList.add('v2-route');
    if (main) main.hidden = true;
    if (app) app.hidden = false;
    qsa('.v2-view').forEach(v => { v.hidden = v.dataset.view !== name; });
    const view = qsa('.v2-view').filter(v => v.dataset.view === name)[0];
    if (view) {
      try { def.show(view, r.params, prev === name); }
      catch (e) { console.error('[RH2 route ' + name + ']', e); view.innerHTML = '<div class="container v2-section"><div class="v2-alert v2-alert-error">Something went wrong while opening this tool. Reload the page and try again.</div></div>'; }
    }
    document.title = (def.title || 'ResumeHealth') + ' · ResumeHealth V2';
    qsa('[data-nav]').forEach(a => { const on = a.dataset.nav === name; a.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const wasSame = prev === name;
    currentName = name;
    closeDrawer();
    if (!wasSame) window.scrollTo(0, 0);
    RH2.emit('route', { name: name, params: r.params });
  }
  RH2.reapplyRoute = function () { applyRoute(true); };
  RH2.startRouter = function () {
    window.addEventListener('hashchange', () => applyRoute(false));
    applyRoute(true);
  };

  /* ---------------- mobile drawer ---------------- */
  function closeDrawer() {
    const d = document.getElementById('mobile-drawer');
    const b = document.getElementById('nav-toggle');
    if (d) { d.hidden = true; }
    if (b) { b.setAttribute('aria-expanded', 'false'); }
    document.body.classList.remove('nav-open');
  }
  RH2.closeDrawer = closeDrawer;

  /* ---------------- builder bridge ---------------- */
  const builder = {
    available() { return Boolean(window.ResumeHealthApp); },
    app() { return window.ResumeHealthApp || null; },
    state() { const a = builder.app(); return a ? a.getState() : null; },
    setState(next) { const a = builder.app(); return a ? a.applyState(next) : false; },
    selectDesign(id, overrides) { const a = builder.app(); return a ? a.selectDesign(id, overrides) : false; },
    designs() { const a = builder.app(); return a ? a.getDesigns() : []; },
    text() { const a = builder.app(); return a ? a.getResumeText() : ''; },
    preview(id, overrides) { const a = builder.app(); return a ? a.previewMarkup(id, overrides) : { className: '', style: '', html: '' }; },
    hasContent() {
      const a = builder.app();
      return a ? a.hasContent() : false;
    },
    openEditor() {
      closeModal();
      if (location.hash === '#editor') { applyRoute(true); } else { location.hash = '#editor'; }
    }
  };
  RH2.builder = builder;

  /* ---------------- small shared UI snippets ---------------- */
  RH2.scoreRing = function (score, opts) {
    const o = opts || {};
    const value = Math.round(clamp(Number(score) || 0, 0, 100));
    const r = 42, c = 2 * Math.PI * r;
    const tone = value >= 80 ? 'good' : value >= 60 ? 'ok' : value >= 40 ? 'warn' : 'bad';
    const size = o.size || 132;
    return '<div class="v2-ring v2-ring-' + tone + '" style="width:' + size + 'px;height:' + size + 'px" role="img" aria-label="' + esc(o.label || 'Score') + ': ' + value + ' out of 100">' +
      '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="v2-ring-bg" cx="50" cy="50" r="' + r + '"/>' +
      '<circle class="v2-ring-fg" cx="50" cy="50" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - value / 100)).toFixed(1) + '"/></svg>' +
      '<div class="v2-ring-val"><strong>' + value + '</strong><span>' + esc(o.suffix || '/ 100') + '</span></div></div>';
  };
  RH2.barRow = function (label, value, right) {
    const v = Math.round(clamp(Number(value) || 0, 0, 100));
    const tone = v >= 80 ? 'good' : v >= 60 ? 'ok' : v >= 40 ? 'warn' : 'bad';
    return '<div class="v2-bar-row"><div class="v2-bar-top"><span>' + esc(label) + '</span><span>' + esc(right != null ? right : v + '%') + '</span></div>' +
      '<div class="v2-bar-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + v + '" aria-label="' + esc(label) + '"><span class="v2-bar-fill v2-bar-' + tone + '" style="width:' + v + '%"></span></div></div>';
  };
  RH2.pill = function (text, tone) { return '<span class="v2-pill' + (tone ? ' v2-pill-' + tone : '') + '">' + esc(text) + '</span>'; };
  RH2.loading = function (label) { return '<div class="v2-loading" role="status"><span class="v2-spinner" aria-hidden="true"></span><span>' + esc(label || 'Working…') + '</span></div>'; };
  RH2.empty = function (iconName, title, text, actionHtml) {
    return '<div class="v2-empty">' + RH2.icon(iconName || 'info', 'v2-empty-ico') + '<h3>' + esc(title || 'Nothing here yet') + '</h3><p>' + esc(text || '') + '</p>' + (actionHtml || '') + '</div>';
  };
  RH2.alert = function (tone, html) { return '<div class="v2-alert v2-alert-' + (tone || 'info') + '" role="' + (tone === 'error' ? 'alert' : 'note') + '">' + (tone === 'error' ? RH2.icon('alert') : tone === 'success' ? RH2.icon('check') : RH2.icon('info')) + '<div>' + html + '</div></div>'; };
})();
