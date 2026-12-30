/* ResumeHealth V2 — Premium Template Marketplace (#/templates).
   20 free designs come from the Resume Builder; 6 premium variants layer extra
   typography/colour presets on top of builder layouts. Payments are real Stripe
   Checkout when configured server-side; otherwise premium templates stay in
   clearly-labelled preview mode. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;

  const FONTS = ['Calibri', 'Georgia', 'Arial', 'Cambria', 'Garamond', 'Segoe UI', 'Trebuchet MS'];
  const ACCENTS = ['#0f8a5f', '#0b1f2a', '#1d4ed8', '#b45309', '#7c3aed', '#be123c'];
  const ENT_KEY = 'entitlements';

  const BASE_META = {
    'modern': { style: 'modern', industry: 'IT', desc: 'Clean single-column layout with a strong headline and accent rules.' },
    'classic': { style: 'professional', industry: 'non-IT', desc: 'Traditional centred serif resume trusted in finance, law and government.' },
    'minimal': { style: 'minimal', industry: 'IT', desc: 'Quiet, typography-first layout with plenty of white space.' },
    'sidebar': { style: 'modern', industry: 'non-IT', desc: 'Two-column layout with a tinted sidebar for skills and contact.' },
    'executive': { style: 'professional', industry: 'non-IT', desc: 'Senior, authoritative layout with a strong summary banner.' },
    'creative': { style: 'creative', industry: 'IT', desc: 'Bold accent shapes for design, marketing and product roles.' },
    'modern-photo': { style: 'modern', industry: 'non-IT', desc: 'Modern layout with a profile photo in the header.' },
    'classic-photo': { style: 'professional', industry: 'non-IT', desc: 'Classic layout with a profile photo in the header.' },
    'sidebar-photo': { style: 'modern', industry: 'IT', desc: 'Sidebar layout with a profile photo in the sidebar.' },
    'executive-photo': { style: 'professional', industry: 'non-IT', desc: 'Executive layout with a profile photo in the header.' },
    'fresher-clean': { style: 'modern', industry: 'IT', desc: 'Bright fresher layout that highlights education, projects and skills.' },
    'fresher-classic': { style: 'professional', industry: 'non-IT', desc: 'Classic fresher layout for campus and government applications.' },
    'fresher-minimal': { style: 'minimal', industry: 'IT', desc: 'Minimal fresher layout — lets projects and internships speak.' },
    'fresher-sidebar': { style: 'modern', industry: 'non-IT', desc: 'Fresher sidebar layout with contact, skills and education up front.' },
    'fresher-tech': { style: 'modern', industry: 'IT', desc: 'Tech-flavoured fresher layout with a skills grid for software roles.' },
    'fresher-hackathon': { style: 'creative', industry: 'IT', desc: 'Fresher layout with room for hackathons, awards and projects.' },
    'fresher-creative': { style: 'creative', industry: 'non-IT', desc: 'Friendly fresher design for marketing, design and media roles.' },
    'fresher-photo-modern': { style: 'modern', industry: 'non-IT', desc: 'Modern fresher layout with a profile photo.' },
    'fresher-photo-sidebar': { style: 'modern', industry: 'IT', desc: 'Fresher sidebar layout with a profile photo.' },
    'fresher-photo-executive': { style: 'professional', industry: 'non-IT', desc: 'Polished fresher layout with a profile photo.' }
  };
  const PREMIUM = [
    { id: 'premium-emerald-exec', base: 'executive', name: 'Emerald Executive', mode: 'experienced', industry: 'non-IT', style: 'professional', tier: 'premium', desc: 'Deep green accents and a stately serif for leadership and consulting roles.', overrides: { font: 'Georgia', accent: '#0f8a5f', align: 'left' } },
    { id: 'premium-midnight-dev', base: 'fresher-tech', name: 'Midnight Developer', mode: 'fresher', industry: 'IT', style: 'modern', tier: 'premium', desc: 'High-contrast navy and emerald tech layout for software and data freshers.', overrides: { font: 'Segoe UI', accent: '#0b6b4a', align: 'left' } },
    { id: 'premium-navy-consultant', base: 'classic', name: 'Navy Consultant', mode: 'experienced', industry: 'non-IT', style: 'professional', tier: 'premium', desc: 'Centred Garamond layout with navy accents for consulting, finance and policy.', overrides: { font: 'Garamond', accent: '#14284b', align: 'center' } },
    { id: 'premium-graduate-edge', base: 'fresher-clean', name: 'Graduate Edge', mode: 'fresher', industry: 'non-IT', style: 'modern', tier: 'premium', desc: 'Fresh teal palette for graduates entering business, operations and HR.', overrides: { font: 'Calibri', accent: '#0f766e', align: 'left' } },
    { id: 'premium-design-portfolio', base: 'creative', name: 'Design Portfolio', mode: 'experienced', industry: 'IT', style: 'creative', tier: 'premium', desc: 'Warm amber accents for designers, marketers and creative technologists.', overrides: { font: 'Trebuchet MS', accent: '#b45309', align: 'left' } },
    { id: 'premium-data-analyst', base: 'minimal', name: 'Data Analyst Pro', mode: 'fresher', industry: 'IT', style: 'minimal', tier: 'premium', desc: 'Minimal cyan-accent layout tuned for analytics and research profiles.', overrides: { font: 'Calibri', accent: '#0e7490', align: 'left' } }
  ];

  const st = { track: '', industry: '', style: '', tier: '', preview: null, unlocked: {} };
  function list() {
    const designs = (RH2.builder && RH2.builder.designs && RH2.builder.designs()) || [];
    const free = designs.map(d => {
      const m = BASE_META[d.id] || {};
      return { id: d.id, base: d.id, name: d.name || d.id, mode: d.mode === 'fresher' ? 'fresher' : 'experienced', industry: m.industry || (d.mode === 'fresher' ? 'IT' : 'non-IT'), style: m.style || 'modern', tier: 'free', desc: m.desc || 'Free ResumeHealth template included in the builder.', overrides: {} };
    });
    return free.concat(PREMIUM.map(p => Object.assign({}, p)));
  }
  function entitlements() { return RH2.store.get(ENT_KEY, {}); }
  function isUnlocked(t) { if (!t) return false; if (t.tier === 'free') return true; const e = st.unlocked[t.id]; return Boolean(e && (!e.expiresAt || e.expiresAt > Date.now())); }
  function filtered(list) {
    return list.filter(t => (!st.track || t.mode === st.track) && (!st.industry || t.industry === st.industry) && (!st.style || t.style === st.style) && (!st.tier || t.tier === st.tier));
  }
  function previewOf(base, overrides) {
    try { return RH2.builder.preview(base, overrides || {}) || { className: '', style: '', html: '' }; }
    catch (e) { return { className: '', style: '', html: '' }; }
  }
  function thumbHtml(t) {
    const pv = previewOf(t.base || t.id, t.overrides);
    if (!pv.html) return '<div class="v2-tpl-blank"><span>' + esc(t.name) + '</span></div>';
    return '<div class="v2-tpl-paper ' + esc(pv.className || '') + '" style="' + esc(pv.style || '') + '">' + pv.html + '</div>';
  }

  function cardHtml(t) {
    const locked = t.tier === 'premium' && !isUnlocked(t);
    return '<article class="v2-tpl-card" data-tpl="' + esc(t.id) + '">' +
      '<div class="v2-tpl-thumb" aria-hidden="true">' + thumbHtml(t) + '<div class="v2-tpl-badges">' + (t.tier === 'premium' ? RH2.pill(isUnlocked(t) ? 'Premium · unlocked' : 'Premium', isUnlocked(t) ? 'good' : 'warn') : RH2.pill('Free', 'info')) + '</div></div>' +
      '<div class="v2-tpl-body"><div class="v2-tpl-title"><h3>' + esc(t.name) + '</h3>' + (locked ? RH2.icon('lock') : '') + '</div>' +
      '<p class="v2-tpl-desc">' + esc(t.desc) + '</p>' +
      '<div class="v2-tpl-tags"><span class="v2-tag">' + (t.mode === 'fresher' ? 'Fresher' : 'Experienced') + '</span><span class="v2-tag">' + (t.industry === 'IT' ? 'IT / Tech' : 'Non-IT') + '</span><span class="v2-tag">' + esc(RH2.titleCase(t.style)) + '</span></div>' +
      '<div class="v2-tpl-foot"><button type="button" class="btn btn-secondary btn-sm v2-btn-block" data-act="open-tpl" data-id="' + esc(t.id) + '">' + RH2.icon('layout') + ' Preview &amp; customize</button></div>' +
      '</div></article>';
  }

  /* ---------------- preview modal with live customization ---------------- */
  function paintPreviewModal(t, cfg) {
    const base = t.base || t.id;
    const overrides = Object.assign({}, t.overrides, cfg);
    const pv = previewOf(base, overrides);
    const host = document.getElementById('tpl-pv-paper');
    if (host) { host.className = 'v2-tpl-pv-paper ' + (pv.className || ''); host.style.cssText = pv.style || ''; host.innerHTML = pv.html || '<div class="v2-tpl-blank"><span>Resume preview</span></div>'; }
    const label = document.getElementById('tpl-pv-name');
    if (label) label.textContent = t.name;
  }
  function openTemplateModal(t) {
    st.preview = { t: t, cfg: Object.assign({ font: t.overrides.font || 'Calibri', accent: t.overrides.accent || '#0f8a5f', align: t.overrides.align || 'left' }, {}) };
    const cfg = st.preview.cfg;
    const unlocked = isUnlocked(t);
    const body = '<div class="v2-tpl-modal">' +
      '<div class="v2-tpl-pv-wrap"><div id="tpl-pv-paper" class="v2-tpl-pv-paper"></div></div>' +
      '<div class="v2-tpl-controls"><h3 id="tpl-pv-name">' + esc(t.name) + '</h3><p class="v2-muted">' + esc(t.desc) + '</p>' +
      '<div class="v2-tpl-tags"><span class="v2-tag">' + (t.mode === 'fresher' ? 'Fresher' : 'Experienced') + '</span><span class="v2-tag">' + (t.industry === 'IT' ? 'IT / Tech' : 'Non-IT') + '</span><span class="v2-tag">' + esc(RH2.titleCase(t.style)) + '</span>' + (t.tier === 'premium' ? (unlocked ? RH2.pill('Premium · unlocked', 'good') : RH2.pill('Premium', 'warn')) : RH2.pill('Free', 'info')) + '</div>' +
      '<div class="v2-field"><label for="tpl-pv-font">Font</label><select id="tpl-pv-font">' + FONTS.map(f => '<option value="' + esc(f) + '"' + (cfg.font === f ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></div>' +
      '<div class="v2-field"><span>Accent colour</span><div class="v2-swatches" role="group" aria-label="Accent colour">' + ACCENTS.map(c => '<button type="button" class="v2-swatch' + (cfg.accent.toLowerCase() === c.toLowerCase() ? ' is-on' : '') + '" style="background:' + c + '" data-swatch="' + c + '" aria-label="Accent colour ' + c + '" aria-pressed="' + (cfg.accent.toLowerCase() === c.toLowerCase()) + '"></button>').join('') + '<input type="color" id="tpl-pv-accent" value="' + esc(/^#[0-9a-f]{6}$/i.test(cfg.accent) ? cfg.accent : '#0f8a5f') + '" aria-label="Custom accent colour"></div></div>' +
      '<div class="v2-field"><span>Heading alignment</span><div class="v2-seg" role="group" aria-label="Alignment"><button type="button" class="v2-seg-btn' + (cfg.align === 'left' ? ' is-on' : '') + '" data-align="left" aria-pressed="' + (cfg.align === 'left') + '">Left</button><button type="button" class="v2-seg-btn' + (cfg.align === 'center' ? ' is-on' : '') + '" data-align="center" aria-pressed="' + (cfg.align === 'center') + '">Centred</button></div></div>' +
      '<div id="tpl-pv-note">' + (t.tier === 'premium' ? (unlocked ? RH2.alert('success', 'Premium unlocked on this browser. You can apply it and all customization options.') : RH2.alert('info', '<strong>Premium template.</strong> You can preview and customize it here. Unlocking is a one-time payment that requires payments to be configured on the server.')) : '') + '</div>' +
      '<div class="v2-tpl-modal-actions">' +
        (unlocked ? '<button type="button" class="btn btn-primary" id="tpl-pv-apply">' + RH2.icon('check') + ' Use in Resume Builder</button>'
          : '<button type="button" class="btn btn-primary" id="tpl-pv-unlock">' + RH2.icon('lock') + ' Unlock premium</button>') +
        '<button type="button" class="btn btn-secondary" data-v2-modal-close>Close</button>' +
      '</div>' +
      '<p class="v2-fine">Applying a template switches the design and typography in the Resume Builder — your content is untouched.</p>' +
      '</div></div>';
    RH2.openModal({
      title: t.tier === 'premium' ? 'Premium template — ' + t.name : 'Template — ' + t.name, size: 'xl', body: body,
      onMount: (modalBody) => {
        paintPreviewModal(t, cfg);
        const cfgNow = () => {
          const f = modalBody.querySelector('#tpl-pv-font'), ac = modalBody.querySelector('#tpl-pv-accent');
          if (f) cfg.font = f.value; if (ac) cfg.accent = ac.value;
          paintPreviewModal(t, cfg);
        };
        const fSel = modalBody.querySelector('#tpl-pv-font'); if (fSel) fSel.addEventListener('change', cfgNow);
        const aIn = modalBody.querySelector('#tpl-pv-accent'); if (aIn) aIn.addEventListener('input', () => { cfg.accent = aIn.value; modalBody.querySelectorAll('[data-swatch]').forEach(b => { b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); }); paintPreviewModal(t, cfg); });
        modalBody.querySelectorAll('[data-swatch]').forEach(b => b.addEventListener('click', () => { cfg.accent = b.dataset.swatch; modalBody.querySelectorAll('[data-swatch]').forEach(x => { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true'); if (aIn) aIn.value = b.dataset.swatch; paintPreviewModal(t, cfg); }));
        modalBody.querySelectorAll('[data-align]').forEach(b => b.addEventListener('click', () => { cfg.align = b.dataset.align; modalBody.querySelectorAll('[data-align]').forEach(x => { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true'); paintPreviewModal(t, cfg); }));
        const apply = modalBody.querySelector('#tpl-pv-apply');
        if (apply) apply.addEventListener('click', () => {
          const ok = RH2.builder.selectDesign(t.base || t.id, { font: cfg.font, accent: cfg.accent, align: cfg.align });
          if (!ok) { RH2.toast('Could not apply that template in the builder.', 'error'); return; }
          RH2.closeModal(); RH2.toast('Applied “' + t.name + '”. Your content is unchanged — customize further in the builder.', 'success');
          RH2.builder.openEditor();
        });
        const unlock = modalBody.querySelector('#tpl-pv-unlock');
        if (unlock) unlock.addEventListener('click', () => startCheckout(t, unlock, modalBody));
      }
    });
  }

  async function startCheckout(t, btn, modalBody) {
    const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = RH2.loadingInline ? RH2.loadingInline('Opening secure checkout…') : 'Opening secure checkout…';
    const user = RH2.auth.currentUser();
    const res = await RH2.api('/api/checkout', { method: 'POST', body: { templateId: t.id, title: t.name, email: user ? user.email : '' } });
    btn.disabled = false; btn.innerHTML = old;
    if (res.ok && res.data && res.data.url) { location.href = res.data.url; return; }
    let msg;
    if (res.code === 'PAYMENTS_NOT_CONFIGURED') {
      msg = '<strong>Payments are not configured yet.</strong> This premium template stays in preview mode: you can customize it here, but cannot unlock or download it until the site owner adds Stripe keys. <a href="#/templates" class="v2-link">Learn what is needed</a>.<br><span class="v2-fine">Setup: set STRIPE_SECRET_KEY and ENTITLEMENT_SECRET on the server, deploy, then try again.</span>';
    } else {
      msg = '<strong>Checkout could not start.</strong> ' + esc((res.data && res.data.error) || res.error || 'Please try again in a moment.');
    }
    const note = modalBody.querySelector('#tpl-pv-note');
    if (note) note.innerHTML = RH2.alert('warn', msg);
    RH2.toast(res.code === 'PAYMENTS_NOT_CONFIGURED' ? 'Payments are not configured yet — premium stays in preview.' : 'Could not start checkout. Please try again.', 'warn');
  }

  async function verifyEntitlements() {
    const saved = entitlements(); st.unlocked = {};
    Object.keys(saved).forEach(id => { const e = saved[id]; if (e && e.token && (!e.expiresAt || e.expiresAt > Date.now())) st.unlocked[id] = e; });
    await RH2.health().catch(() => null);
    if (!(await RH2.health()).payments || !(await RH2.health()).payments.configured) return;
    const ids = Object.keys(st.unlocked);
    for (const id of ids) {
      const r = await RH2.api('/api/entitlement?token=' + encodeURIComponent(st.unlocked[id].token) + '&template=' + encodeURIComponent(id), { timeout: 12000 });
      if (!r.ok || !r.data || !r.data.valid) { delete st.unlocked[id]; const next = entitlements(); delete next[id]; RH2.store.set(ENT_KEY, next); }
    }
  }
  async function handleCheckoutReturn() {
    const qs = new URLSearchParams(location.search);
    const outcome = qs.get('checkout');
    if (!outcome) return;
    const tplId = qs.get('template') || '';
    const sessionId = qs.get('session_id') || '';
    const clean = () => { try { history.replaceState(null, '', location.pathname + (location.hash || '#/templates')); } catch (e) { /* ignore */ } };
    if (outcome === 'cancelled') { clean(); RH2.toast('Checkout cancelled — no payment was taken.', 'info'); return; }
    if (outcome === 'success' && sessionId && tplId) {
      RH2.toast('Payment received — verifying your unlock…', 'info');
      const r = await RH2.api('/api/entitlement', { method: 'POST', body: { sessionId: sessionId, templateId: tplId } });
      clean();
      if (r.ok && r.data && r.data.token) {
        const saved = entitlements(); saved[tplId] = { token: r.data.token, expiresAt: r.data.expiresAt || (Date.now() + 365 * 86400000), at: Date.now() };
        RH2.store.set(ENT_KEY, saved); st.unlocked[tplId] = saved[tplId];
        RH2.toast('Premium template unlocked. Thank you!', 'success');
        const t = list().filter(x => x.id === tplId)[0]; if (t) setTimeout(() => openTemplateModal(t), 350);
      } else {
        RH2.toast((r.data && r.data.error) || 'Could not verify the payment session. If you were charged, contact support with your receipt.', 'error');
      }
    } else { clean(); }
  }

  function paintGrid(view) {
    const grid = view.querySelector('#tpl-grid'); if (!grid) return;
    const all = list(); const items = filtered(all);
    const count = view.querySelector('#tpl-count'); if (count) count.textContent = items.length + ' of ' + all.length + ' templates';
    grid.innerHTML = items.length ? items.map(cardHtml).join('') : RH2.empty('layout', 'No templates match those filters', 'Try clearing one of the filters to see more designs.', '<button type="button" class="btn btn-secondary btn-sm" data-act="clear-tpl">Clear filters</button>');
  }

  RH2.register('templates', {
    title: 'Template Marketplace',
    async show(view) {
      await verifyEntitlements();
      await handleCheckoutReturn();
      const all = list(); const freeN = all.filter(t => t.tier === 'free').length, premN = all.filter(t => t.tier === 'premium').length;
      view.innerHTML = '<div class="container v2-section">' +
        '<div class="v2-page-head"><div><span class="v2-eyebrow">Template Marketplace</span><h1>Pick a resume design that fits the role</h1>' +
        '<p class="v2-lead">' + freeN + ' free templates included with the Resume Builder plus ' + premN + ' premium variants with extra font, colour and alignment presets. Preview any template live with your own resume before you choose.</p></div></div>' +
        '<div class="v2-card v2-tpl-toolbar"><div class="v2-grid v2-grid-4">' +
          '<label class="v2-field"><span>Career stage</span><select data-tplfilter="track"><option value="">All stages</option><option value="fresher"' + (st.track === 'fresher' ? ' selected' : '') + '>Fresher / early career</option><option value="experienced"' + (st.track === 'experienced' ? ' selected' : '') + '>Experienced</option></select></label>' +
          '<label class="v2-field"><span>Industry</span><select data-tplfilter="industry"><option value="">All industries</option><option value="IT"' + (st.industry === 'IT' ? ' selected' : '') + '>IT / Tech</option><option value="non-IT"' + (st.industry === 'non-IT' ? ' selected' : '') + '>Non-IT</option></select></label>' +
          '<label class="v2-field"><span>Style</span><select data-tplfilter="style"><option value="">All styles</option>' + ['modern', 'minimal', 'professional', 'creative'].map(s => '<option value="' + s + '"' + (st.style === s ? ' selected' : '') + '>' + RH2.titleCase(s) + '</option>').join('') + '</select></label>' +
          '<label class="v2-field"><span>Price</span><select data-tplfilter="tier"><option value="">Free &amp; premium</option><option value="free"' + (st.tier === 'free' ? ' selected' : '') + '>Free only</option><option value="premium"' + (st.tier === 'premium' ? ' selected' : '') + '>Premium only</option></select></label>' +
        '</div><div class="v2-tpl-count-row"><span id="tpl-count" class="v2-muted"></span><button type="button" class="v2-link" data-act="clear-tpl">Clear filters</button></div></div>' +
        '<div class="v2-tpl-grid" id="tpl-grid"></div>' +
        '<div class="v2-card v2-tpl-note"><h3>How free and premium templates work</h3><div class="v2-grid v2-grid-2"><div><h4>Free — ' + freeN + ' templates</h4><p class="v2-muted">Every free design is fully usable in the Resume Builder: edit content, fonts, colours and alignment, then export to PDF, Word, HTML or TXT. No account or payment needed.</p></div>' +
        '<div><h4>Premium — ' + premN + ' templates</h4><p class="v2-muted">Premium variants add curated typography and colour presets on top of the layout library. Preview and customize them for free. Unlocking is a one-time payment through Stripe Checkout — if payments are not configured on this deployment, premium templates remain in preview and are never unlocked for free.</p></div></div></div>' +
        '</div>';

      view.onclick = e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'open-tpl') { const t = list().filter(x => x.id === b.dataset.id)[0]; if (t) openTemplateModal(t); }
        else if (b.dataset.act === 'clear-tpl') { st.track = st.industry = st.style = st.tier = ''; view.querySelectorAll('[data-tplfilter]').forEach(s => { s.value = ''; }); paintGrid(view); }
      };
      view.onchange = e => {
        const s = e.target.closest('[data-tplfilter]'); if (!s) return;
        st[s.dataset.tplfilter] = s.value; paintGrid(view);
      };
      paintGrid(view);
    }
  });
})();
