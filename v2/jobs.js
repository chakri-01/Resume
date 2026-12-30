/* ResumeHealth V3 — Verified Jobs & Internships portals (#/jobs, #/internships).
   Data: GET /api/jobs?type=jobs|internships (public feeds screened server-side + official portal links).
   Rules: never invent vacancies; official portals without an authorised feed are link cards only;
   every card links to the original apply URL; reports go to POST /api/reports; saves use RH2.db. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;

  const REPORT_REASONS = [
    ['payment_request', 'Asks for a fee, deposit or payment'],
    ['fake_listing', 'Fake or fraudulent listing'],
    ['misleading', 'Misleading or impersonating employer'],
    ['expired', 'Expired or already closed'],
    ['incorrect_details', 'Incorrect job details'],
    ['other', 'Other problem']
  ];

  const JOB_EXP = [['', 'Any experience'], ['fresher', 'Fresher / Entry level'], ['mid', 'Mid-level'], ['experienced', 'Experienced / Senior']];
  const WORK_MODES = [['', 'Any work mode'], ['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'On-site']];
  const EMP_TYPES = [['', 'Any job type'], ['Full-time', 'Full-time'], ['Part-time', 'Part-time'], ['Contract', 'Contract'], ['Temporary', 'Temporary']];
  const RECENT = [['', 'Any date'], ['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days']];
  const GOV = [['', 'All employers'], ['private', 'Private / company listings'], ['government', 'Government / public sector portals']];
  const INT_DOMAINS = [
    ['', 'All domains'], ['cs-it', 'CS / IT'], ['ai-ml', 'AI / ML'], ['data', 'Data Science'], ['web', 'Web Development'],
    ['frontend', 'Frontend'], ['backend', 'Backend'], ['java', 'Java'], ['python', 'Python'],
    ['cyber', 'Cybersecurity'], ['uiux', 'UI / UX'], ['cloud', 'Cloud / DevOps']
  ];
  const DOMAIN_WORDS = {
    'cs-it': ['computer science', 'information technology', 'software engineer', 'software developer', 'it '],
    'ai-ml': ['artificial intelligence', 'machine learning', ' ai ', ' ml ', 'deep learning', 'nlp', 'llm', 'data scientist'],
    data: ['data science', 'data analyst', 'data engineer', 'analytics', 'business analyst', 'bi '],
    web: ['web developer', 'web development', 'full stack', 'full-stack', 'fullstack', 'web designer'],
    frontend: ['frontend', 'front-end', 'front end', 'react', 'angular', 'vue', 'ui developer', 'javascript'],
    backend: ['backend', 'back-end', 'back end', 'node', 'spring', 'api', 'server'],
    java: ['java', 'spring boot', 'hibernate', 'j2ee'],
    python: ['python', 'django', 'flask', 'fastapi', 'pandas'],
    cyber: ['cyber', 'security', 'infosec', 'soc ', 'penetration', 'vulnerability'],
    uiux: ['ui/ux', 'ux designer', 'ui designer', 'user experience', 'figma', 'product design', 'interaction design'],
    cloud: ['cloud', 'aws', 'azure', 'gcp', 'devops', 'kubernetes', 'docker', 'terraform']
  };

  function safeHttp(raw) {
    const v = String(raw || '').trim();
    if (!/^https?:\/\//i.test(v)) return '';
    try { const u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; } catch (e) { return ''; }
  }
  function stripTags(s) { return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function initialOf(name) { return esc(String(name || '?').trim().charAt(0).toUpperCase() || '?'); }
  function fmtDate(iso) {
    const d = new Date(iso); if (isNaN(d.getTime())) return '';
    try { return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return d.toISOString().slice(0, 10); }
  }
  function daysSince(iso) { const t = Date.parse(iso || ''); return isNaN(t) ? null : (Date.now() - t) / 86400000; }

  /* ---------------- honest stipend / salary handling ---------------- */
  function payInfo(item) {
    const raw = String((item && (item.stipend || item.salary)) || '').trim();
    if (!raw) return { known: false, paid: false, text: 'Stipend not disclosed' };
    if (/\b(unpaid|no stipend|stipend\s*:?\s*(0|₹\s*0|rs\.?\s*0)\b|₹\s*0\b|\$\s*0\b|0\s*(per|\/|a)?\s*(month|week|hour|stipend))/i.test(raw)) {
      return { known: true, paid: false, text: raw.length > 60 ? 'Unpaid / no stipend' : raw };
    }
    if (/\d/.test(raw)) return { known: true, paid: true, text: raw.length > 80 ? raw.slice(0, 80) + '…' : raw };
    return { known: false, paid: false, text: raw.length > 80 ? raw.slice(0, 80) + '…' : raw };
  }

  /* ---------------- local resume matching (transparent keyword overlap) ---------------- */
  const MATCH_STOP = { the: 1, and: 1, for: 1, with: 1, job: 1, role: 1, remote: 1, full: 1, time: 1, part: 1, from: 1, that: 1, this: 1, your: 1, our: 1, are: 1, you: 1, will: 1, team: 1, work: 1, hiring: 1, position: 1, experience: 1, years: 1, internship: 1, intern: 1 };
  function titleTokens(s) {
    const seen = {};
    return String(s || '').toLowerCase().replace(/[^a-z0-9+#. ]/g, ' ').split(/\s+/).filter(w => {
      if (w.length < 3 || MATCH_STOP[w]) return false;
      const k = w.replace(/\./g, ''); if (!k || seen[k]) return false; seen[k] = true; return true;
    });
  }
  function itemSkillNames(item) {
    const E = RH2.engine || {};
    const out = [], seen = {};
    const push = s => { const k = String(s || '').trim(); if (!k) return; const lk = k.toLowerCase(); if (seen[lk]) return; seen[lk] = true; out.push(k); };
    (Array.isArray(item.skills) ? item.skills : []).forEach(push);
    const text = [item.title, item.category, Array.isArray(item.tags) ? item.tags.join(' ') : item.tags, stripTags(item.description)].join(' ');
    if (typeof E.detectSkills === 'function') { try { E.detectSkills(text).forEach(push); } catch (e) { /* ignore */ } }
    return out.slice(0, 20);
  }
  function resumeProfile() {
    try { return (RH2.resumeSource && RH2.resumeSource.profile) ? RH2.resumeSource.profile() : null; } catch (e) { return null; }
  }
  function matchItem(item, profile) {
    if (!profile) return null;
    const my = {};
    (profile.skills || []).forEach(s => { my[String(s).toLowerCase()] = s; });
    (profile.explicitSkills || []).forEach(s => { my[String(s).toLowerCase()] = s; });
    const req = itemSkillNames(item);
    const matched = [], missing = [];
    req.forEach(s => { if (my[String(s).toLowerCase()]) matched.push(s); else missing.push(s); });
    const raw = String(profile.rawText || '').toLowerCase();
    const tt = titleTokens(item.title);
    const titleHits = tt.filter(t => raw.indexOf(t) >= 0);
    const skillRatio = req.length ? matched.length / req.length : 0;
    const titleRatio = tt.length ? titleHits.length / tt.length : 0;
    const score = Math.max(0, Math.min(100, Math.round(req.length ? 100 * (0.78 * skillRatio + 0.22 * titleRatio) : 100 * 0.5 * titleRatio)));
    return { score: score, matched: matched, missing: missing, titleHits: titleHits, req: req };
  }

  /* ===================================================================== */
  function createPortal(kind) {
    const isIntern = kind === 'internships';
    const routeName = isIntern ? 'internships' : 'jobs';
    const state = {
      loaded: false, loading: false, error: '', items: [], total: 0, sources: [], portals: [],
      fetchedAt: '', cached: false, stale: false, notice: '',
      q: '', location: '', mode: '', exp: '', emp: '', recent: '', gov: '',
      domain: '', paid: '', sort: 'newest', page: 1, perPage: 10,
      saved: {}, savedLoaded: false, view: null, matchOn: false, profile: null
    };

    /* ---------------- filtering ---------------- */
    function isGovernment(item) {
      const hay = [item.title, item.company, item.category, item.sourceName, (item.tags || []).join(' ')].join(' ').toLowerCase();
      return /(government|govt|public sector|psu|ministry|ncs|national career service|state govt|central govt)/.test(hay);
    }
    function domainMatch(item, key) {
      const words = DOMAIN_WORDS[key] || [];
      if (!words.length) return true;
      const hay = [' ' + String(item.title || '').toLowerCase() + ' ', ' ' + String(item.category || '').toLowerCase() + ' ',
        ' ' + ((item.tags || []).join(' ') + ' ' + (item.skills || []).join(' ')).toLowerCase() + ' ',
        ' ' + stripTags(item.description).toLowerCase().slice(0, 1600) + ' '].join(' ');
      return words.some(w => hay.indexOf(w) >= 0);
    }
    function passes(item) {
      if (state.mode && item.workMode !== state.mode) return false;
      if (state.exp && item.experience !== state.exp) return false;
      if (state.emp && String(item.employmentType || '').toLowerCase() !== state.emp.toLowerCase()) return false;
      if (state.recent) { const d = daysSince(item.publishedAt); if (d == null || d > Number(state.recent)) return false; }
      if (state.gov === 'government') return false; /* live feeds carry no verified government vacancies; portals handle this */
      if (state.gov === 'private' && isGovernment(item)) return false;
      if (isIntern) {
        if (state.domain && !domainMatch(item, state.domain)) return false;
        if (state.paid) { const p = payInfo(item); if (state.paid === 'paid' && !(p.known && p.paid)) return false; if (state.paid === 'unpaid' && !(p.known && !p.paid)) return false; }
      }
      if (state.location) {
        const loc = state.location.trim().toLowerCase();
        if (loc === 'remote') { if (!item.remote && item.workMode !== 'remote') return false; }
        else if (String(item.location || '').toLowerCase().indexOf(loc) < 0 && !(item.remote && /remote|worldwide|anywhere/.test(loc))) return false;
      }
      if (state.q) {
        const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
        const hay = [item.title, item.company, item.category, item.location, (item.tags || []).join(' '), (item.skills || []).join(' '), stripTags(item.description)].join(' ').toLowerCase();
        if (!words.every(w => hay.indexOf(w) >= 0)) return false;
      }
      return true;
    }
    function filtered() {
      let list = state.items.filter(passes);
      if (state.sort === 'oldest') list = list.slice().sort((a, b) => (Date.parse(a.publishedAt) || 0) - (Date.parse(b.publishedAt) || 0));
      else if (state.sort === 'company') list = list.slice().sort((a, b) => String(a.company).localeCompare(String(b.company)));
      else if (state.sort === 'match' && state.profile) {
        list = list.map(it => ({ it: it, m: matchItem(it, state.profile) })).filter(x => x.m).sort((a, b) => b.m.score - a.m.score).map(x => x.it);
      } else list = list.slice().sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
      return list;
    }

    /* ---------------- saved bookmarks ---------------- */
    async function loadSaved() {
      await RH2.auth.ready();
      state.saved = {}; state.savedLoaded = false;
      if (!RH2.auth.currentUser()) return;
      const res = await RH2.db.list(isIntern ? 'saved_internship' : 'saved_job');
      if (res.ok) res.items.forEach(it => { const key = (it.data && (it.data.listingId || it.data.jobId)) || it.title; if (key) state.saved[key] = it.id; });
      state.savedLoaded = true;
    }
    function snapshot(item) {
      return {
        listingId: item.id, jobId: item.id, title: item.title, company: item.company, logo: item.logo || '',
        location: item.location, remote: item.remote, workMode: item.workMode, jobType: item.jobType,
        employmentType: item.employmentType, url: item.url, source: item.source, sourceName: item.sourceName,
        publishedAt: item.publishedAt, deadline: item.deadline, salary: item.salary || '',
        stipend: item.stipend || item.salary || '', duration: item.duration || '',
        skills: item.skills || [], tags: item.tags || [], description: stripTags(item.description).slice(0, 4000),
        verification: item.verification || null, savedAt: new Date().toISOString()
      };
    }
    async function toggleSave(id) {
      const item = state.items.filter(j => j.id === id)[0]; if (!item) return;
      const user = RH2.auth.currentUser();
      if (!user) { RH2.toast('Sign in (free) to bookmark ' + (isIntern ? 'internships' : 'jobs') + ' to your dashboard.', 'info'); location.hash = '#/dashboard'; return; }
      if (!state.savedLoaded) await loadSaved();
      const kind = isIntern ? 'saved_internship' : 'saved_job';
      if (state.saved[id]) {
        const r = await RH2.db.remove(kind, state.saved[id]);
        if (!r.ok) { RH2.toast(r.error || 'Could not update bookmark.', 'error'); return; }
        delete state.saved[id]; RH2.toast('Removed from saved ' + (isIntern ? 'internships' : 'jobs') + '.', 'info');
      } else {
        const r = await RH2.db.save(kind, { title: item.title + ' — ' + item.company, data: snapshot(item) });
        if (!r.ok) { RH2.toast(r.error || 'Could not save.', 'error'); return; }
        state.saved[id] = (r.item && r.item.id) || 'saved';
        RH2.toast((isIntern ? 'Internship' : 'Job') + ' saved to your dashboard.', 'success');
      }
      syncSaveButtons();
    }
    function syncSaveButtons() {
      if (!state.view) return;
      RH2.qsa('[data-act="vp-save"]', state.view).forEach(btn => {
        const on = Boolean(state.saved[btn.dataset.id]);
        btn.classList.toggle('is-saved', on); btn.setAttribute('aria-pressed', String(on));
        btn.innerHTML = RH2.icon('bookmark') + (on ? ' Saved' : (isIntern ? 'Save internship' : 'Save job'));
      });
    }

    /* ---------------- data ---------------- */
    async function fetchListings() {
      if (state.loading) return;
      state.loading = true; state.error = ''; paintResults();
      const rf = state.view && state.view.querySelector('#vp-refresh'); if (rf) rf.disabled = true;
      const res = await RH2.api('/api/jobs?type=' + (isIntern ? 'internships' : 'jobs') + '&limit=300', { timeout: 45000 });
      state.loading = false;
      if (rf) rf.disabled = false;
      if (!res.ok) {
        state.error = (res.data && res.data.error) || res.error || 'The opportunities service is unavailable right now.';
        paintResults(); return;
      }
      const d = res.data || {};
      state.items = Array.isArray(d.items) ? d.items : (Array.isArray(d.jobs) ? d.jobs : []);
      state.total = d.total || state.items.length;
      state.sources = Array.isArray(d.sources) ? d.sources : [];
      state.portals = (d.portals && (isIntern ? d.portals.internships : d.portals.jobs)) || [];
      state.fetchedAt = d.fetchedAt || new Date().toISOString();
      state.cached = Boolean(d.cached); state.stale = Boolean(d.stale);
      state.notice = d.verificationNotice || '';
      state.loaded = true;
      paintAll();
    }

    /* ---------------- rendering: portals ---------------- */
    function portalCard(p) {
      const url = safeHttp(p.url);
      return '<a class="vp-portal" href="' + esc(url || '#') + '"' + (url ? ' target="_blank" rel="noopener noreferrer nofollow"' : ' aria-disabled="true"') + '>' +
        '<span class="vp-portal-top"><strong>' + esc(p.short || p.name) + '</strong><span class="vp-portal-country">' + esc(p.country || '') + '</span></span>' +
        '<span class="vp-portal-name">' + esc(p.name) + '</span>' +
        (p.note ? '<span class="vp-portal-note">' + esc(p.note) + '</span>' : '') +
        '<span class="vp-portal-go">Open official portal ' + RH2.icon('external') + '</span></a>';
    }
    function portalsHtml() {
      if (!state.portals.length) return '';
      const govCount = state.portals.filter(p => /government|national|ncs|aicte/i.test((p.category || '') + ' ' + (p.name || ''))).length;
      return '<section class="vp-portals" aria-labelledby="vp-portals-title">' +
        '<div class="vp-portals-head"><h2 id="vp-portals-title">Official career portals (' + state.portals.length + ')</h2>' +
        '<p>These government and company career sites do not provide an authorised live vacancy feed to ResumeHealth, so they are shown as <strong>official portal links only</strong> — never as invented vacancies. ' + (govCount ? 'Government portals such as NCS and AICTE are included here. ' : '') + 'Always search and apply on the official website.</p></div>' +
        '<div class="vp-portal-grid">' + state.portals.map(portalCard).join('') + '</div></section>';
    }

    /* ---------------- rendering: cards ---------------- */
    function verBlock(item) {
      const v = item.verification || {};
      const st = String(v.status || 'PENDING').toUpperCase();
      const tone = st === 'VERIFIED' ? 'good' : st === 'REJECTED' ? 'bad' : 'warn';
      const checks = Array.isArray(v.checks) ? v.checks : [];
      const reasons = Array.isArray(v.reasons) ? v.reasons : [];
      const checked = v.checkedAt || '';
      return '<div class="vp-ver">' + RH2.pill(st, tone) +
        (checked ? '<span class="vp-checked">Last checked ' + esc(fmtDate(checked)) + '</span>' : '') +
        (checks.length ? '<details class="vp-checks"><summary>Verification checks</summary><ul>' +
          checks.map(c => '<li class="' + (c.passed ? 'is-pass' : 'is-fail') + '"><span aria-hidden="true">' + (c.passed ? '✓' : '!') + '</span> ' + esc(c.label || c.id) + (c.detail ? ' <small>' + esc(c.detail) + '</small>' : '') + '</li>').join('') +
          '</ul>' + (reasons.length ? '<p class="vp-check-reasons">' + reasons.map(esc).join('<br>') + '</p>' : '') + '</details>' : '') +
      '</div>';
    }

    function cardHtml(item) {
      const saved = Boolean(state.saved[item.id]);
      const url = safeHttp(item.url);
      const pay = isIntern ? payInfo(item) : null;
      const meta = [];
      if (item.location) meta.push(['globe', item.location]);
      if (item.workMode && item.workMode !== 'unspecified') meta.push(['briefcase', item.workMode === 'onsite' ? 'On-site' : item.workMode[0].toUpperCase() + item.workMode.slice(1)]);
      if (item.employmentType) meta.push(['briefcase', item.employmentType]);
      else if (item.jobType) meta.push(['briefcase', item.jobType]);
      if (!isIntern && item.experience && item.experience !== 'mid') meta.push(['target', item.experience === 'fresher' ? 'Fresher / Entry' : item.experience === 'experienced' ? 'Experienced' : item.experience]);
      if (!isIntern && item.salary) meta.push(['trending', item.salary]);
      if (isIntern && pay && pay.text) meta.push(['trending', pay.text]);
      if (item.deadline) meta.push(['alert', 'Deadline ' + fmtDate(item.deadline)]);
      const posted = item.publishedAt ? fmtDate(item.publishedAt) : '';
      const m = state.matchOn && state.profile ? matchItem(item, state.profile) : null;
      return '<article class="vp-card" data-id="' + esc(item.id) + '">' +
        '<div class="vp-logo" aria-hidden="true">' + (item.logo ? '<img src="' + esc(item.logo) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\';this.parentNode.textContent=\'' + initialOf(item.company) + '\'">' : initialOf(item.company)) + '</div>' +
        '<div class="vp-card-body">' +
          '<div class="vp-card-head"><div class="vp-title-wrap"><h3 class="vp-title">' + esc(item.title) + '</h3>' +
            '<p class="vp-company">' + esc(item.company || 'Unknown employer') + (item.category ? ' <span class="vp-cat">· ' + esc(item.category) + '</span>' : '') + '</p></div>' +
            (m ? '<div class="vp-match-badge" title="Keyword-overlap match with your resume"><strong>' + m.score + '%</strong><span>match</span></div>' : '') +
          '</div>' +
          '<div class="vp-meta">' + meta.map(x => '<span class="vp-meta-item">' + RH2.icon(x[0]) + esc(x[1]) + '</span>').join('') +
            (posted ? '<span class="vp-meta-item vp-posted">' + RH2.icon('refresh') + 'Posted ' + esc(posted) + '</span>' : '') + '</div>' +
          ((item.skills || []).length ? '<div class="vp-skills">' + item.skills.slice(0, 10).map(s => '<span class="vp-skill">' + esc(s) + '</span>').join('') + '</div>' : '') +
          (item.description ? '<details class="vp-desc"><summary>View description &amp; verification details</summary><p>' + esc(stripTags(item.description).slice(0, 2200)) + '</p>' + verBlock(item) + '</details>' : verBlock(item)) +
          '<div class="vp-card-foot"><span class="vp-source">Source: <strong>' + esc(item.sourceName || item.source || 'Public feed') + '</strong>' + (state.fetchedAt ? ' · checked ' + esc(fmtDate(state.fetchedAt)) : '') + '</span>' +
            '<div class="vp-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm vp-save' + (saved ? ' is-saved' : '') + '" data-act="vp-save" data-id="' + esc(item.id) + '" aria-pressed="' + saved + '">' + RH2.icon('bookmark') + (saved ? ' Saved' : (isIntern ? 'Save internship' : 'Save job')) + '</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-act="vp-match" data-id="' + esc(item.id) + '">' + RH2.icon('target') + ' Match resume</button>' +
              '<button type="button" class="btn btn-ghost btn-sm vp-report" data-act="vp-report" data-id="' + esc(item.id) + '">Report</button>' +
              (url ? '<a class="btn btn-primary btn-sm vp-apply" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow">Apply on Official Website ' + RH2.icon('external') + '</a>' : '<span class="vp-no-url">Official link unavailable</span>') +
            '</div>' +
          '</div>' +
          '<div class="vp-match-panel" data-match-panel="' + esc(item.id) + '" hidden></div>' +
        '</div>' +
      '</article>';
    }

    function matchPanelHtml(item) {
      const profile = resumeProfile();
      if (!profile) {
        return '<div class="vp-match-inner">' + RH2.alert('info', 'Add your resume first — fill in the Resume Builder, or upload/paste a resume in the Analyzer — then open Match resume again.') +
          '<div class="vp-row"><a class="btn btn-primary btn-sm" href="#editor">Open Resume Builder</a><a class="btn btn-secondary btn-sm" href="#/analyzer">Upload / paste resume</a></div></div>';
      }
      const m = matchItem(item, profile);
      if (!m) return '';
      return '<div class="vp-match-inner">' +
        '<div class="vp-match-score"><strong>' + m.score + '%</strong><span>keyword overlap</span></div>' +
        '<div class="vp-match-cols"><div><h4>Matched in your resume</h4><div class="v2-chips">' + (m.matched.length ? m.matched.slice(0, 14).map(s => RH2.pill(s, 'good')).join('') : '<span class="v2-muted">No listed skills matched yet.</span>') + '</div></div>' +
        '<div><h4>Missing from your resume</h4><div class="v2-chips">' + (m.missing.length ? m.missing.slice(0, 14).map(s => RH2.pill(s, 'warn')).join('') : '<span class="v2-muted">No listed skills are missing.</span>') + '</div></div></div>' +
        '<p class="vp-match-note">This is a transparent writing aid based on skills and title words — not a hiring prediction. Only add missing skills if you genuinely have them.</p>' +
        '<div class="vp-row"><button type="button" class="btn btn-primary btn-sm" data-act="vp-tailor" data-id="' + esc(item.id) + '">Tailor my resume for this role</button><a class="btn btn-secondary btn-sm" href="#/matcher">Open full Job Matcher</a></div>' +
      '</div>';
    }

    /* ---------------- rendering: results + pagination ---------------- */
    function paginationHtml(totalPages, page) {
      if (totalPages <= 1) return '';
      const pages = [];
      const push = n => pages.push(n);
      const win = 2;
      for (let n = 1; n <= totalPages; n++) {
        if (n === 1 || n === totalPages || (n >= page - win && n <= page + win)) push(n);
        else if (pages[pages.length - 1] !== '…') push('…');
      }
      return '<nav class="vp-pager" aria-label="Pagination">' +
        '<button type="button" class="vp-page-btn" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>Previous</button>' +
        pages.map(n => n === '…' ? '<span class="vp-page-gap">…</span>' : '<button type="button" class="vp-page-btn' + (n === page ? ' is-current' : '') + '" data-page="' + n + '" aria-current="' + (n === page ? 'page' : 'false') + '">' + n + '</button>').join('') +
        '<button type="button" class="vp-page-btn" data-page="' + (page + 1) + '"' + (page >= totalPages ? ' disabled' : '') + '>Next</button></nav>';
    }

    function resultsHtml() {
      if (state.loading && !state.items.length) return '<div class="vp-results-card">' + RH2.loading('Fetching verified ' + (isIntern ? 'internships' : 'jobs') + ' from public feeds…') + '</div>';
      if (state.error && !state.items.length) {
        return '<div class="vp-results-card">' + RH2.alert('error', '<strong>Could not load verified listings.</strong> ' + esc(state.error)) +
          '<div class="vp-row"><button type="button" class="btn btn-primary btn-sm" data-act="vp-reload">Try again</button><a class="btn btn-secondary btn-sm" href="#/jobs">Jobs</a><a class="btn btn-secondary btn-sm" href="#/internships">Internships</a></div></div>';
      }
      if (!state.items.length) {
        return '<div class="vp-results-card">' + RH2.empty('briefcase', 'No live listings came back',
          'The public job feeds returned no listings right now. This portal only shows real, screened postings plus official portal links — nothing is invented. Try refreshing in a few minutes, or open an official portal above.',
          '<button type="button" class="btn btn-secondary btn-sm" data-act="vp-reload">Refresh listings</button>') + '</div>';
      }
      const all = filtered();
      const totalPages = Math.max(1, Math.ceil(all.length / state.perPage));
      if (state.page > totalPages) state.page = totalPages;
      const start = (state.page - 1) * state.perPage;
      const pageItems = all.slice(start, start + state.perPage);
      const sourceChips = state.sources.map(s => '<span class="vp-source-chip ' + (s.ok ? 'is-ok' : 'is-bad') + '" title="' + esc(s.ok ? (s.verified + ' verified · ' + s.pending + ' pending · ' + (s.rejected || 0) + ' rejected') : (s.error || 'unavailable')) + '">' +
        '<strong>' + esc(s.name) + '</strong> ' + (s.ok ? s.count + ' listings' : 'unavailable') + '</span>').join('');
      const summary = '<div class="vp-summary"><div class="vp-summary-text"><strong>' + (all.length ? start + 1 + '–' + Math.min(start + state.perPage, all.length) : '0') + '</strong> of <strong>' + all.length + '</strong> matching · ' + state.items.length + ' total screened' +
        (state.fetchedAt ? ' <span class="vp-fine">· updated ' + esc(fmtDate(state.fetchedAt)) + (state.cached ? ' (cached)' : '') + '</span>' : '') +
        (state.stale ? ' <span class="vp-stale">Some feeds are stale — confirm on the official site.</span>' : '') + '</div>' +
        '<div class="vp-sources">' + sourceChips + '</div></div>';
      if (state.gov === 'government') {
        return summary + '<div class="vp-results-card vp-gov-note">' + RH2.alert('info', '<strong>Government vacancies are not scraped or invented.</strong> Official government and public-sector openings (including NCS and AICTE-linked programmes) live on their own portals. Use the <a href="#vp-portals-title">official portal cards above</a> to search and apply on the government website.') + '</div>';
      }
      if (!all.length) {
        return summary + '<div class="vp-results-card">' + RH2.empty('target', 'No listings match your filters',
          'Try a broader keyword, clear the location or domain filter, or switch work mode / experience.',
          '<button type="button" class="btn btn-secondary btn-sm" data-act="vp-clear">Clear all filters</button>') + '</div>';
      }
      return summary + '<div class="vp-list">' + pageItems.map(cardHtml).join('') + '</div>' + paginationHtml(totalPages, state.page);
    }

    function filtersHtml() {
      const sel = (id, label, options, val) => '<label class="vp-field"><span>' + label + '</span><select id="' + id + '">' + options.map(o => '<option value="' + esc(o[0]) + '"' + (val === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
      const common =
        '<label class="vp-field vp-grow2"><span>Keyword — title, company or skill</span><input type="search" id="vp-q" value="' + esc(state.q) + '" placeholder="' + (isIntern ? 'e.g. python, data science, web' : 'e.g. frontend, React, data analyst') + '" autocomplete="off"></label>' +
        '<label class="vp-field"><span>Location</span><input type="search" id="vp-location" value="' + esc(state.location) + '" placeholder="City, country or Remote" autocomplete="off"></label>' +
        sel('vp-mode', 'Work mode', WORK_MODES, state.mode) +
        (isIntern
          ? sel('vp-domain', 'Internship domain', INT_DOMAINS, state.domain) + sel('vp-paid', 'Stipend', [['', 'Any stipend'], ['paid', 'Paid (disclosed)'], ['unpaid', 'Unpaid / no stipend']], state.paid)
          : sel('vp-exp', 'Experience', JOB_EXP, state.exp) + sel('vp-emp', 'Job type', EMP_TYPES, state.emp)) +
        sel('vp-recent', 'Posted', RECENT, state.recent) +
        sel('vp-gov', 'Employer', GOV, state.gov) +
        sel('vp-sort', 'Sort', [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['company', 'Company A–Z'], ['match', 'Best resume match']], state.sort);
      return '<form class="vp-filters" id="vp-filters" role="search" aria-label="Filter ' + (isIntern ? 'internships' : 'jobs') + '">' +
        '<div class="vp-filter-grid">' + common + '</div>' +
        '<div class="vp-filter-actions"><button type="submit" class="btn btn-primary btn-sm">' + RH2.icon('target') + ' Apply filters</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-act="vp-clear">Clear</button>' +
        '<label class="vp-match-toggle"><input type="checkbox" id="vp-match-on"' + (state.matchOn ? ' checked' : '') + '> <span>Show resume match scores</span></label>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="vp-refresh" data-act="vp-reload">' + RH2.icon('refresh') + ' Refresh</button></div></form>';
    }

    function heroHtml() {
      return '<div class="vp-hero"><div><span class="v2-eyebrow">' + (isIntern ? 'Verified Internships' : 'Verified Jobs') + '</span>' +
        '<h1>' + (isIntern ? 'Verified internships from sources you can check' : 'Verified jobs from sources you can check') + '</h1>' +
        '<p class="v2-lead">' + (isIntern
          ? 'Search real internship postings from public feeds, each screened by our verification engine, plus official AICTE and company portal links. Stipends are shown exactly as disclosed — unpaid roles are never labelled paid.'
          : 'Search real job postings from public feeds, each screened by our verification engine, plus official NCS, government and company portal links. Every apply button opens the original employer or government page.') +
        '</p></div></div>';
    }

    function paintResults() { const host = state.view && state.view.querySelector('#vp-results'); if (host) host.innerHTML = resultsHtml(); }
    function paintAll() {
      if (!state.view) return;
      const f = state.view.querySelector('#vp-filters');
      if (f) { const tmp = document.createElement('div'); tmp.innerHTML = filtersHtml(); const nf = tmp.firstElementChild; f.replaceWith(nf); }
      const p = state.view.querySelector('#vp-portals-slot'); if (p) p.innerHTML = portalsHtml();
      paintResults();
      syncSaveButtons();
    }

    function readFilters() {
      const v = state.view; if (!v) return;
      const val = id => { const n = v.querySelector('#' + id); return n ? n.value : ''; };
      const chk = id => { const n = v.querySelector('#' + id); return Boolean(n && n.checked); };
      state.q = val('vp-q').trim(); state.location = val('vp-location').trim();
      state.mode = val('vp-mode'); state.recent = val('vp-recent'); state.gov = val('vp-gov'); state.sort = val('vp-sort');
      state.matchOn = chk('vp-match-on');
      if (isIntern) { state.domain = val('vp-domain'); state.paid = val('vp-paid'); }
      else { state.exp = val('vp-exp'); state.emp = val('vp-emp'); }
      state.page = 1;
      state.profile = state.matchOn ? resumeProfile() : null;
    }
    function clearFilters() {
      state.q = state.location = state.mode = state.exp = state.emp = state.recent = state.gov = state.domain = state.paid = '';
      state.sort = 'newest'; state.page = 1; state.matchOn = false; state.profile = null;
      paintAll();
    }

    /* ---------------- report modal ---------------- */
    function openReport(id) {
      const item = state.items.filter(x => x.id === id)[0];
      if (!item) return;
      const body = '<form class="v2-form vp-report-form" data-form="vp-report">' +
        '<div class="vp-report-listing"><strong>' + esc(item.title) + '</strong><span>' + esc(item.company || '') + '</span>' +
        '<a href="' + esc(safeHttp(item.url) || '#') + '" target="_blank" rel="noopener noreferrer nofollow">Original posting ↗</a></div>' +
        '<label class="v2-field"><span>What is wrong? *</span><select name="reason" required><option value="">Choose a reason…</option>' +
        REPORT_REASONS.map(r => '<option value="' + r[0] + '">' + esc(r[1]) + '</option>').join('') + '</select></label>' +
        '<label class="v2-field"><span>Details (optional, required for “Other”)</span><textarea name="details" rows="4" maxlength="1200" placeholder="Describe what you saw — e.g. asked for a registration fee, link is broken, role is closed…"></textarea></label>' +
        '<label class="v2-field"><span>Email (optional, for follow-up)</span><input type="email" name="email" maxlength="200" placeholder="you@example.com" autocomplete="email"></label>' +
        '<p class="v2-fine">Reports are stored securely and reviewed by an administrator. We never fetch the listing URL from our server based on your report.</p>' +
        '<div class="vp-report-out" data-report-out></div>' +
        '<div class="v2-row"><button type="submit" class="btn btn-primary">Submit report</button><button type="button" class="btn btn-secondary" data-v2-modal-close>Cancel</button></div></form>';
      RH2.openModal({
        title: 'Report this ' + (isIntern ? 'internship' : 'job') + ' listing', size: 'lg', body: body,
        onMount: function (bodyEl, close, root) {
          const form = root.querySelector('form[data-form="vp-report"]');
          form.addEventListener('submit', async function (ev) {
            ev.preventDefault();
            const fd = new FormData(form);
            const reason = String(fd.get('reason') || '');
            const details = String(fd.get('details') || '').trim();
            const email = String(fd.get('email') || '').trim();
            if (!reason) { RH2.toast('Please choose a reason.', 'warn'); return; }
            if (reason === 'other' && details.length < 3) { RH2.toast('Please describe the problem in a few words.', 'warn'); return; }
            if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { RH2.toast('That email address looks invalid.', 'warn'); return; }
            const out = root.querySelector('[data-report-out]');
            const btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
            if (out) out.innerHTML = RH2.loading('Submitting report…');
            const payload = {
              listingId: item.id, url: item.url, reason: reason, details: details, email: email,
              title: item.title, company: item.company, source: item.sourceName || item.source, kind: isIntern ? 'internship' : 'job'
            };
            const r = await RH2.api('/api/reports', { method: 'POST', body: payload, timeout: 15000 });
            btn.disabled = false;
            if (r.ok && r.data && r.data.ok) {
              if (out) out.innerHTML = RH2.alert('success', esc(r.data.message || 'Thank you. Your report was received.'));
              RH2.toast('Report submitted — thank you.', 'success');
              setTimeout(close, 1400);
              return;
            }
            const code = r.code || (r.data && r.data.code) || '';
            if (code === 'DB_NOT_CONFIGURED' || r.status === 503) {
              try {
                const key = 'reports-local';
                const list = RH2.store.get(key, []);
                list.push(Object.assign({ at: new Date().toISOString() }, payload));
                RH2.store.set(key, list.slice(-50));
              } catch (e) { /* ignore */ }
              if (out) out.innerHTML = RH2.alert('warn', 'The report database is not configured on this server, so your report was saved only in this browser. You can also email it to the site owner.') +
                '<div class="v2-row"><a class="btn btn-secondary btn-sm" href="mailto:chakraphanidharbellani@gmail.com?subject=' + encodeURIComponent('Report: ' + item.title) + '&body=' + encodeURIComponent([item.title, item.company, item.url, reason, details].join('\n')) + '">Email report to owner</a></div>';
              RH2.toast('Report saved locally; email fallback offered.', 'info');
              return;
            }
            if (out) out.innerHTML = RH2.alert('error', esc((r.data && r.data.error) || r.error || 'Could not submit the report. Please try again.'));
          });
        }
      });
    }

    /* ---------------- events ---------------- */
    function onCardClick(e) {
      const root = (e.currentTarget && e.currentTarget.nodeType === 1) ? e.currentTarget : state.view;
      if (!root) return;
      const pageBtn = e.target.closest && e.target.closest('.vp-page-btn[data-page]');
      if (pageBtn && root.contains(pageBtn) && !pageBtn.disabled) {
        const n = parseInt(pageBtn.dataset.page, 10);
        if (!isNaN(n)) { state.page = n; paintResults(); const top = root.querySelector('#vp-results'); if (top && top.scrollIntoView) top.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
        return;
      }
      const btn = e.target.closest('[data-act]'); if (!btn || !root.contains(btn)) return;
      const act = btn.dataset.act;
      if (act === 'vp-reload') { state.loaded = false; state.items = []; fetchListings(); loadSaved().then(syncSaveButtons); return; }
      if (act === 'vp-clear') { clearFilters(); return; }
      if (act === 'vp-save') { toggleSave(btn.dataset.id).catch(err => { console.error(err); RH2.toast('Could not update bookmark.', 'error'); }); return; }
      if (act === 'vp-report') { openReport(btn.dataset.id); return; }
      if (act === 'vp-match') {
        const card = btn.closest('.vp-card'); const panel = card && card.querySelector('[data-match-panel]');
        if (!panel) return;
        const item = state.items.filter(x => x.id === btn.dataset.id)[0];
        if (panel.hidden) { panel.innerHTML = matchPanelHtml(item); panel.hidden = false; btn.classList.add('is-on'); }
        else { panel.hidden = true; panel.innerHTML = ''; btn.classList.remove('is-on'); }
        return;
      }
      if (act === 'vp-tailor') {
        const item = state.items.filter(x => x.id === btn.dataset.id)[0]; if (!item) return;
        RH2.store.set('matcher:prefill', [item.title, item.company, item.location, (item.skills || []).join(', '), stripTags(item.description).slice(0, 4000)].filter(Boolean).join('\n'));
        RH2.toast('Opening the Job Matcher with this role’s description.', 'info');
        if (location.hash === '#/matcher' && RH2.reapplyRoute) RH2.reapplyRoute(); else location.hash = '#/matcher';
        return;
      }
    }

    const api = {
      title: isIntern ? 'Verified Internships' : 'Verified Jobs',
      state: state,
      show(view) {
        state.view = view;
        view.innerHTML = '<div class="container v2-section vp-page" data-kind="' + kind + '">' +
          heroHtml() +
          '<div id="vp-filters-slot"></div>' +
          '<div id="vp-portals-slot"></div>' +
          '<div id="vp-results" aria-live="polite">' + (state.loaded ? resultsHtml() : RH2.loading('Fetching verified opportunities…')) + '</div>' +
          '<p class="vp-disclaimer">' + RH2.icon('shield') + ' Verification is an automated best-effort signal, not a guarantee that a listing is fraud-free. Never pay a fee to apply, and always confirm the role on the official employer or government website. Report suspicious listings so an administrator can review them.</p>' +
        '</div>';
        const slot = view.querySelector('#vp-filters-slot'); slot.innerHTML = filtersHtml();
        const pSlot = view.querySelector('#vp-portals-slot'); pSlot.innerHTML = portalsHtml();

        view.onclick = onCardClick;
        view.onsubmit = e => { if (e.target && e.target.id === 'vp-filters') { e.preventDefault(); readFilters(); state.page = 1; paintResults(); } };
        view.oninput = RH2.debounce(e => { if (e.target.closest && e.target.closest('#vp-filters')) { readFilters(); paintResults(); } }, 280);
        view.onchange = e => { if (e.target.closest && e.target.closest('#vp-filters')) { readFilters(); paintResults(); } };

        const p = Promise.all([state.loaded ? Promise.resolve() : fetchListings(), loadSaved()]).then(() => { syncSaveButtons(); if (state.loaded) paintResults(); });
        if (!state.loaded && !state.loading) fetchListings();
        return p;
      },
      hide() { state.view = null; }
    };
    return api;
  }

  const jobsPortal = createPortal('jobs');
  RH2.register('jobs', jobsPortal);
  RH2.jobsUI = { createPortal: createPortal, matchItem: matchItem, itemSkillNames: itemSkillNames, REPORT_REASONS: REPORT_REASONS };
})();
