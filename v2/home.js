/* ResumeHealth V2 — homepage extras: genuine testimonials + verified opportunities preview.
   Testimonials come ONLY from the browser's own feedback store
   (localStorage key `resumehealth-feedback-v1`). Nothing is imported or invented.
   Verified opportunities come from GET /api/jobs (live public feeds + official portal links). */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const FEEDBACK_KEY = 'resumehealth-feedback-v1';

  function escFallback(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const esc = (typeof RH2.esc === 'function' && RH2.esc) || escFallback;

  function safeHttpUrl(raw) {
    try {
      const u = new URL(String(raw || ''), location.href);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
      return u.href;
    } catch (e) { return ''; }
  }

  function readFeedback() {
    try {
      const raw = localStorage.getItem(FEEDBACK_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list.filter(e => e && typeof e === 'object' && Number(e.rating) >= 1 && Number(e.rating) <= 5 && String(e.message || '').trim().length > 0);
    } catch (e) { return []; }
  }

  function fmtDay(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try { return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch (e) { return d.toISOString().slice(0, 10); }
  }

  /* ---------------- Testimonials ---------------- */
  function starsHtml(rating) {
    const n = Math.max(1, Math.min(5, Math.round(Number(rating) || 0)));
    let out = '';
    for (let i = 1; i <= 5; i++) out += '<span class="v3-star' + (i <= n ? ' is-on' : '') + '" aria-hidden="true">&#9733;</span>';
    return out;
  }

  function renderTestimonials() {
    const listEl = document.getElementById('home-testimonials-list');
    if (!listEl) return;
    const entries = readFeedback().slice().sort((a, b) => {
      const ta = Date.parse(a.date || '') || 0, tb = Date.parse(b.date || '') || 0;
      return tb - ta;
    });
    if (!entries.length) {
      listEl.innerHTML =
        '<div class="v3-testimonial-empty">' +
          '<h3>No feedback yet</h3>' +
          '<p>There are no testimonials to show because nobody has shared feedback in this browser yet. ResumeHealth never writes or imports testimonials — when a real note is left through the optional feedback form, it appears here exactly as submitted.</p>' +
          '<button type="button" class="btn btn-secondary btn-sm v3-testimonial-open" data-v3-feedback>Share optional feedback</button>' +
        '</div>';
      return;
    }
    const shown = entries.slice(0, 8);
    const avg = Math.round((entries.reduce((s, e) => s + Number(e.rating || 0), 0) / entries.length) * 10) / 10;
    const summary = '<p class="v3-testimonial-summary">' + entries.length + (entries.length === 1 ? ' genuine note' : ' genuine notes') +
      ' left in this browser &middot; average ' + avg.toFixed(1) + ' / 5. Nothing here is edited or invented.</p>';
    const cards = shown.map(e => {
      const rating = Math.max(1, Math.min(5, Math.round(Number(e.rating) || 0)));
      const name = String(e.name || '').trim() || 'Anonymous';
      const when = fmtDay(e.date);
      return '<figure class="v3-testimonial">' +
        '<div class="v3-testimonial-stars" role="img" aria-label="Rated ' + rating + ' out of 5">' + starsHtml(rating) + '</div>' +
        '<blockquote><p>' + esc(String(e.message || '').trim()) + '</p></blockquote>' +
        '<figcaption><strong>' + esc(name) + '</strong>' + (when ? ' <span class="v3-testimonial-date">&middot; ' + esc(when) + '</span>' : '') + '</figcaption>' +
      '</figure>';
    }).join('');
    listEl.innerHTML = summary + '<div class="v3-testimonials-grid">' + cards + '</div>' +
      '<div class="v3-testimonial-foot">' +
        '<span>Shown from this browser only.</span>' +
        '<button type="button" class="btn btn-ghost btn-sm v3-testimonial-open" data-v3-feedback>Share optional feedback</button>' +
      '</div>';
  }

  /* ---------------- Verified opportunities preview ---------------- */
  const STATUS_CLASS = { VERIFIED: 'is-verified', PENDING: 'is-pending', REJECTED: 'is-rejected' };

  function fmtWhen(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try { return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
    catch (e) { return ''; }
  }

  function statusPill(v) {
    const st = String((v && v.status) || 'PENDING').toUpperCase();
    const cls = STATUS_CLASS[st] || 'is-pending';
    return '<span class="v3-ver ' + cls + '">' + esc(st) + '</span>';
  }

  function miniJob(item) {
    const url = safeHttpUrl(item && item.url);
    const v = (item && item.verification) || {};
    const meta = [item.company, item.location].filter(Boolean).map(x => esc(String(x))).join(' &middot; ');
    const posted = fmtWhen(item.publishedAt);
    const title = esc(String(item.title || 'Untitled role'));
    const inner =
      '<div class="v3-vjob-top">' + statusPill(v) + (posted ? '<span class="v3-vjob-date">Posted ' + esc(posted) + '</span>' : '') + '</div>' +
      '<h4>' + title + '</h4>' +
      '<p class="v3-vjob-meta">' + meta + '</p>' +
      '<p class="v3-vjob-source">Source: ' + esc(String(item.sourceName || item.source || 'Public feed')) + '</p>';
    if (!url) return '<div class="v3-vjob">' + inner + '</div>';
    return '<div class="v3-vjob">' + inner +
      '<a class="v3-vjob-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow">Apply on official website <span aria-hidden="true">&rarr;</span></a>' +
    '</div>';
  }

  function columnHtml(title, items, allHash, allLabel) {
    const body = items.length
      ? items.slice(0, 3).map(miniJob).join('')
      : '<p class="v3-vjob-none">No live listings from public feeds right now.</p>';
    return '<div class="v3-vcol">' +
      '<div class="v3-vcol-head"><h3>' + esc(title) + '</h3><a href="' + allHash + '">' + esc(allLabel) + ' <span aria-hidden="true">&rarr;</span></a></div>' +
      body +
    '</div>';
  }

  function portalChips(portals) {
    const seen = new Set();
    const out = [];
    (portals || []).forEach(p => {
      if (!p || seen.has(p.key)) return;
      seen.add(p.key);
      const url = safeHttpUrl(p.url);
      if (!url) return;
      out.push('<a class="v3-portal-chip" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow" title="' +
        esc(String(p.note || ('Official ' + (p.name || p.short || 'portal')))) + '">' + esc(String(p.short || p.name || 'Portal')) + '</a>');
    });
    return out.join('');
  }

  function renderVerified(jobsRes, intRes) {
    const body = document.getElementById('home-verified-body');
    if (!body) return;
    const jobsOk = jobsRes && jobsRes.ok;
    const intOk = intRes && intRes.ok;
    if (!jobsOk && !intOk) {
      body.innerHTML =
        '<div class="v3-vfallback">' +
          '<h3>Live listings are unavailable right now</h3>' +
          '<p>We could not reach the job feeds from this browser. Nothing is shown rather than guessing — open the Jobs or Internships page to retry, or use the official portals linked there.</p>' +
          '<div class="v3-vfallback-actions"><a class="btn btn-secondary btn-sm" href="#/jobs">Open Jobs</a> <a class="btn btn-secondary btn-sm" href="#/internships">Open Internships</a></div>' +
        '</div>';
      return;
    }
    const jData = jobsOk ? jobsRes : { items: [], total: 0, portals: {}, sources: [] };
    const iData = intOk ? intRes : { items: [], total: 0, portals: {}, sources: [] };
    const portals = [].concat(
      (jData.portals && jData.portals.jobs) || [],
      (iData.portals && iData.portals.internships) || []
    );
    const sources = (jData.sources && jData.sources.length ? jData.sources : iData.sources) || [];
    const sourcesOk = sources.filter(s => s && s.ok).length;
    const uniquePortals = new Set(portals.map(p => p && p.key).filter(Boolean));
    const stale = Boolean(jData.stale || iData.stale);
    const fetchedAt = jData.fetchedAt || iData.fetchedAt || '';
    const checkedTxt = fetchedAt ? fmtDay(fetchedAt) : '';

    const stats =
      '<div class="v3-vstats">' +
        '<div class="v3-vstat"><strong>' + (Number(jData.total) || 0).toLocaleString() + '</strong><span>Live jobs screened</span></div>' +
        '<div class="v3-vstat"><strong>' + (Number(iData.total) || 0).toLocaleString() + '</strong><span>Live internships screened</span></div>' +
        '<div class="v3-vstat"><strong>' + sourcesOk + ' / ' + sources.length + '</strong><span>Public feeds reachable</span></div>' +
        '<div class="v3-vstat"><strong>' + uniquePortals.size + '</strong><span>Official portals linked</span></div>' +
      '</div>';

    const staleNote = stale
      ? '<p class="v3-vstale" role="status">These results may be out of date: the latest refresh could not reach every feed. Opening a listing takes you to the official source, where you can confirm it is still open.</p>'
      : '';

    const cols = '<div class="v3-vgrid">' +
      columnHtml('Latest jobs', Array.isArray(jData.items) ? jData.items : [], '#/jobs', 'All jobs') +
      columnHtml('Latest internships', Array.isArray(iData.items) ? iData.items : [], '#/internships', 'All internships') +
    '</div>';

    const chips = portalChips(portals);
    const portalNote = chips
      ? '<p class="v3-vportals-note"><strong>Official portal links only:</strong> these government and company career portals do not provide an authorised live vacancy feed to ResumeHealth, so they are listed as official links — never as invented vacancies. ' +
        (checkedTxt ? 'Feeds last refreshed ' + esc(checkedTxt) + '. ' : '') + '</p>' +
        '<div class="v3-portals" aria-label="Official career portals">' + chips + '</div>'
      : '';

    body.innerHTML =
      stats + staleNote + cols +
      '<div class="v3-vmore"><a class="btn btn-primary" href="#/jobs">Find Jobs</a> <a class="btn btn-secondary" href="#/internships">Find Internships</a></div>' +
      portalNote +
      '<p class="v3-vdisclaimer">Verification is an automated best-effort signal, not a guarantee that a listing is fraud-free. Always apply on the official employer or government website and never pay any fee.</p>';
  }

  let verifiedStarted = false;
  function loadVerified() {
    if (verifiedStarted) return;
    verifiedStarted = true;
    const body = document.getElementById('home-verified-body');
    if (!body) return;
    const get = url => {
      try {
        return fetch(url, { headers: { 'Accept': 'application/json' } }).then(r => {
          if (!r.ok) return { ok: false, status: r.status };
          return r.json().then(d => (d && d.ok ? Object.assign({ ok: true }, d) : { ok: false, status: r.status })).catch(() => ({ ok: false, status: 0 }));
        }).catch(() => ({ ok: false, status: 0 }));
      } catch (e) { return Promise.resolve({ ok: false, status: 0 }); }
    };
    Promise.all([
      get('/api/jobs?type=jobs&limit=6'),
      get('/api/jobs?type=internships&limit=6')
    ]).then(([j, i]) => {
      renderVerified(j, i);
      verifiedStarted = false; /* allow a retry on a later visit if both failed */
    }).catch(() => {
      renderVerified({ ok: false }, { ok: false });
      verifiedStarted = false;
    });
  }

  /* ---------------- Wiring ---------------- */
  function init() {
    renderTestimonials();
    const listEl = document.getElementById('home-testimonials-list');
    if (listEl) {
      listEl.addEventListener('click', e => {
        const btn = e.target && e.target.closest ? e.target.closest('[data-v3-feedback]') : null;
        if (!btn) return;
        const trigger = document.querySelector('footer.site-footer [data-open-feedback]') || document.querySelector('[data-open-feedback]');
        if (trigger) trigger.click();
      });
    }
    window.addEventListener('resumehealth:feedback', renderTestimonials);
    window.addEventListener('storage', e => {
      if (!e || e.key === FEEDBACK_KEY || e.key === null) renderTestimonials();
    });

    loadVerified();
    window.addEventListener('hashchange', () => {
      /* When the visitor returns to the homepage, refresh both previews. */
      const h = location.hash || '';
      if (h === '' || h === '#top' || h === '#') {
        renderTestimonials();
        verifiedStarted = false;
        loadVerified();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  RH2.home = { renderTestimonials: renderTestimonials, loadVerified: loadVerified };
})();
