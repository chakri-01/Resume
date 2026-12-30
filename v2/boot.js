/* ResumeHealth V2 — boot: router start, splash hand-off, mobile navigation drawer, global escape handling.
   Loaded last, after all v2 views are registered and after app.js. */
(function () {
  'use strict';
  const RH2 = window.RH2;
  if (!RH2) return;

  const drawer = () => document.getElementById('mobile-drawer');
  const toggle = () => document.getElementById('nav-toggle');
  const intro = () => document.getElementById('intro-overlay');

  function openDrawer() {
    const d = drawer(), b = toggle();
    if (!d) return;
    d.hidden = false;
    if (b) b.setAttribute('aria-expanded', 'true');
    document.body.classList.add('nav-open');
    const first = d.querySelector('a[href], button:not([disabled])');
    if (first) { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function setDrawer(open) {
    if (open) openDrawer();
    else RH2.closeDrawer();
  }

  /* Desktop "AI tools" dropdown (details.nav-more): close it on outside click,
     menu-link click, Escape or when the mobile drawer opens. */
  function closeMore(refocus) {
    document.querySelectorAll('details.nav-more[open]').forEach(d => {
      d.open = false;
      if (refocus) {
        const s = d.querySelector('summary');
        if (s) { try { s.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      }
    });
  }

  /* Dismiss the opening splash immediately when a deep link opens a V2 tool or the
     user navigates to one before the splash has auto-closed. Using the V1 skip
     button keeps its internal timers and scroll lock in sync. */
  function skipIntro() {
    const ov = intro();
    if (ov && !ov.hidden) {
      const skip = document.getElementById('intro-skip');
      if (skip) skip.click();
      else { ov.hidden = true; ov.classList.remove('is-leaving'); document.body.classList.remove('intro-open'); }
    } else {
      document.body.classList.remove('intro-open');
    }
  }

  function isV2Hash() {
    const r = RH2.parseHash();
    return r.name !== 'home' && Boolean(RH2.routes[r.name]);
  }

  function init() {
    /* Splash deep-link hand-off must happen before the router reveals the view. */
    if (isV2Hash()) skipIntro();

    RH2.startRouter();

    RH2.on('route', ev => {
      if (ev && ev.name !== 'home') skipIntro();
      RH2.closeModal();
      setDrawer(false);
      closeMore(false);
    });

    /* Mobile drawer */
    const tgl = toggle();
    if (tgl) {
      tgl.addEventListener('click', () => {
        const d = drawer();
        closeMore(false);
        setDrawer(!d || d.hidden);
      });
    }
    document.addEventListener('click', e => {
      const t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('#mobile-drawer [data-drawer-close]')) { setDrawer(false); return; }
      if (t.closest('#mobile-drawer a[href]')) { setDrawer(false); return; }
      const d = drawer();
      if (d && !d.hidden && !t.closest('#mobile-drawer') && !t.closest('#nav-toggle')) setDrawer(false);
      if (t.closest('.nav-more-menu a')) { closeMore(false); return; }
      if (!t.closest('details.nav-more')) closeMore(false);
    });
    window.addEventListener('resize', () => {
      const d = drawer();
      if (d && !d.hidden && window.innerWidth > 1000) setDrawer(false);
      if (window.innerWidth <= 1000) closeMore(false);
    });

    /* Escape closes an open V2 modal first, then the drawer. */
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const root = document.getElementById('v2-modal-root');
      if (root && !root.hidden) { e.preventDefault(); RH2.closeModal(); return; }
      const more = document.querySelector('details.nav-more[open]');
      if (more) { e.preventDefault(); closeMore(true); return; }
      const d = drawer();
      if (d && !d.hidden) { e.preventDefault(); setDrawer(false); if (tgl) tgl.focus(); }
    });

    /* Move keyboard focus to the page heading on in-app V2 navigation so screen
       reader and keyboard users land at the start of the new tool. */
    let lastRoute = RH2.parseHash().name;
    RH2.on('route', ev => {
      if (!ev || ev.name === lastRoute) { lastRoute = ev && ev.name; return; }
      lastRoute = ev.name;
      if (ev.name === 'home') return;
      setTimeout(() => {
        const view = document.querySelector('.v2-view[data-view="' + ev.name + '"]');
        if (!view || view.hidden) return;
        const h = view.querySelector('h1');
        if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
      }, 60);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
