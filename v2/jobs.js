/* ResumeHealth V2 — Jobs & Internships portal (#/jobs). Real listings only,
   aggregated server-side from Remotive, Arbeitnow and Jobicy via /api/jobs. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;

  const st = {
    loaded: false, loading: false, error: '', jobs: [], total: 0, sources: [], fetchedAt: '', cached: false,
    q: '', location: '', exp: '', skill: '', remoteOnly: false, sort: 'newest',
    saved: {}, savedLoaded: false, openId: null, view: null
  };
  const EXP_LABELS = { internship: 'Internship', fresher: 'Fresher / Entry level', mid: 'Mid-level', experienced: 'Experienced / Senior' };

  function matches(job) {
    if (st.remoteOnly && !job.remote) return false;
    if (st.exp && job.experience !== st.exp) return false;
    const hay = [job.title, job.company, job.category, (job.tags || []).join(' '), job.description || ''].join(' ').toLowerCase();
    if (st.q) { if (!st.q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.indexOf(w) >= 0)) return false; }
    if (st.skill && hay.indexOf(st.skill.trim().toLowerCase()) < 0) return false;
    if (st.location) {
      const loc = st.location.trim().toLowerCase();
      if (loc === 'remote') { if (!job.remote) return false; }
      else if ((job.location || '').toLowerCase().indexOf(loc) < 0 && !(job.remote && 'remote worldwide anywhere'.indexOf(loc) >= 0)) return false;
    }
    return true;
  }
  function filtered() {
    let list = st.jobs.filter(matches);
    if (st.sort === 'oldest') list = list.slice().sort((a, b) => (Date.parse(a.publishedAt) || 0) - (Date.parse(b.publishedAt) || 0));
    else if (st.sort === 'company') list = list.slice().sort((a, b) => String(a.company).localeCompare(String(b.company)));
    else list = list.slice().sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
    return list;
  }

  function jobCard(job) {
    const saved = Boolean(st.saved[job.id]);
    const exp = EXP_LABELS[job.experience] || 'Role';
    const initial = esc(String(job.company || '?').trim().charAt(0).toUpperCase() || '?');
    const pub = job.publishedAt ? RH2.timeAgo(job.publishedAt) : '';
    return '<article class="v2-job" data-job="' + esc(job.id) + '">' +
      '<div class="v2-job-logo" aria-hidden="true">' + (job.logo ? '<img src="' + esc(job.logo) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';this.parentNode.textContent=\'' + initial + '\'">' : initial) + '</div>' +
      '<div class="v2-job-main"><div class="v2-job-top"><h3 class="v2-job-title">' + esc(job.title) + '</h3><span class="v2-job-company">' + esc(job.company) + '</span></div>' +
      '<div class="v2-job-meta"><span>' + RH2.icon('globe') + esc(job.location || (job.remote ? 'Remote' : 'Location not stated')) + '</span>' +
        (job.jobType ? '<span>' + RH2.icon('briefcase') + esc(job.jobType) + '</span>' : '') +
        (pub ? '<span>' + RH2.icon('refresh') + 'Posted ' + esc(pub) + '</span>' : '') +
        (job.salary ? '<span>' + RH2.icon('trending') + esc(job.salary) + '</span>' : '') +
        (job.deadline ? '<span>' + RH2.icon('alert') + 'Apply by ' + esc(job.deadline) + '</span>' : '') + '</div>' +
      '<div class="v2-job-tags">' + RH2.pill(exp, job.experience === 'internship' ? 'ok' : job.experience === 'fresher' ? 'warn' : 'info') + (job.remote ? RH2.pill('Remote', 'good') : '') +
        (job.tags || []).slice(0, 6).map(t => '<span class="v2-tag">' + esc(t) + '</span>').join('') + '</div>' +
      (job.description ? '<details class="v2-job-desc"><summary>View description</summary><p>' + esc(job.description) + '</p></details>' : '') +
      '<div class="v2-job-foot"><span class="v2-fine">Source: ' + esc(job.sourceName || job.source) + ' · listing links to the original posting</span>' +
        '<div class="v2-job-actions"><button type="button" class="btn btn-secondary btn-sm' + (saved ? ' is-saved' : '') + '" data-act="save-job" data-id="' + esc(job.id) + '" aria-pressed="' + saved + '">' + RH2.icon('bookmark') + (saved ? ' Saved' : ' Save job') + '</button>' +
        '<a class="btn btn-primary btn-sm" href="' + esc(job.url) + '" target="_blank" rel="noopener noreferrer">Apply on ' + esc(job.sourceName || 'source') + ' ' + RH2.icon('external') + '</a></div></div>' +
      '</div></article>';
  }

  function resultsHtml() {
    if (st.loading) return RH2.loading('Fetching live listings from Remotive, Arbeitnow and Jobicy…');
    if (st.error && !st.jobs.length) return RH2.alert('error', '<strong>Could not load live jobs.</strong> ' + esc(st.error) + ' <button type="button" class="v2-link" data-act="reload">Try again</button>');
    if (!st.jobs.length) return RH2.empty('briefcase', 'No live listings came back', 'The job sources returned no listings right now. This portal only shows real, live postings — nothing is invented. Try refreshing in a few minutes.', '<button type="button" class="btn btn-secondary btn-sm" data-act="reload">Refresh listings</button>');
    const list = filtered();
    const sourceChips = (st.sources || []).map(s => RH2.pill(s.name + (s.ok ? ' · ' + s.count : ' · unavailable'), s.ok ? 'good' : 'warn')).join(' ');
    const head = '<div class="v2-jobs-summary"><div><strong>' + list.length + '</strong> of ' + st.jobs.length + ' live listing' + (st.jobs.length === 1 ? '' : 's') + ' shown' +
      (st.fetchedAt ? ' <span class="v2-fine">· fetched ' + esc(RH2.timeAgo(st.fetchedAt)) + (st.cached ? ' (cached)' : '') + '</span>' : '') + '</div>' +
      '<div class="v2-jobs-sources">' + sourceChips + '</div></div>' +
      '<p class="v2-fine">Listings are pulled live from public job APIs. Roles, locations and deadlines are set by the original poster — always confirm details on the source page before applying.</p>';
    if (!list.length) return head + RH2.empty('target', 'No listings match your filters', 'Try a broader role keyword, clear the skill or location filter, or switch experience level.', '<button type="button" class="btn btn-secondary btn-sm" data-act="clear-filters">Clear all filters</button>');
    return head + '<div class="v2-job-list">' + list.slice(0, 150).map(jobCard).join('') + '</div>' + (list.length > 150 ? '<p class="v2-fine">Showing the first 150 matches. Narrow your filters to see more relevant roles.</p>' : '');
  }

  function paintResults() { const host = st.view && st.view.querySelector('#jobs-results'); if (host) host.innerHTML = resultsHtml(); }
  function syncSavedButtons() {
    const host = st.view; if (!host) return;
    RH2.qsa('[data-act="save-job"]', host).forEach(btn => {
      const on = Boolean(st.saved[btn.dataset.id]);
      btn.classList.toggle('is-saved', on); btn.setAttribute('aria-pressed', String(on));
      btn.innerHTML = RH2.icon('bookmark') + (on ? ' Saved' : ' Save job');
    });
  }

  async function loadSaved() {
    await RH2.auth.ready();
    st.saved = {}; st.savedLoaded = false;
    if (!RH2.auth.currentUser()) return;
    const res = await RH2.db.list('saved_job');
    if (res.ok) res.items.forEach(it => { if (it.data && it.data.jobId) st.saved[it.data.jobId] = it.id; });
    st.savedLoaded = true;
  }

  async function fetchJobs(force) {
    if (st.loading) return;
    st.loading = true; st.error = ''; paintResults();
    if (st.view) { const rf = st.view.querySelector('#jobs-refresh'); if (rf) rf.disabled = true; }
    const res = await RH2.api('/api/jobs', { timeout: 45000 });
    st.loading = false;
    if (st.view) { const rf = st.view.querySelector('#jobs-refresh'); if (rf) rf.disabled = false; }
    if (!res.ok) { st.error = (res.data && res.data.error) || res.error || 'The jobs service is unavailable right now.'; paintResults(); return; }
    const d = res.data || {};
    st.jobs = Array.isArray(d.jobs) ? d.jobs : [];
    st.total = d.total || st.jobs.length;
    st.sources = Array.isArray(d.sources) ? d.sources : [];
    st.fetchedAt = d.fetchedAt || new Date().toISOString();
    st.cached = Boolean(d.cached);
    st.loaded = true;
    if (st.error) RH2.toast(st.error, 'warn');
    paintResults();
  }

  async function toggleSave(id) {
    const job = st.jobs.filter(j => j.id === id)[0]; if (!job) return;
    const user = RH2.auth.currentUser();
    if (!user) { RH2.toast('Sign in (free) to bookmark jobs to your dashboard.', 'info'); location.hash = '#/dashboard'; return; }
    if (!st.savedLoaded) await loadSaved();
    if (st.saved[id]) {
      const existingId = st.saved[id];
      const r = await RH2.db.remove('saved_job', existingId);
      if (!r.ok) { RH2.toast(r.error || 'Could not update bookmark.', 'error'); return; }
      delete st.saved[id]; RH2.toast('Removed from saved jobs.', 'info');
    } else {
      const r = await RH2.db.save('saved_job', { title: job.title + ' — ' + job.company, data: { jobId: id, title: job.title, company: job.company, location: job.location, remote: job.remote, url: job.url, source: job.sourceName || job.source, publishedAt: job.publishedAt, savedAt: new Date().toISOString() } });
      if (!r.ok) { RH2.toast(r.error || 'Could not save job.', 'error'); return; }
      st.saved[id] = (r.item && r.item.id) || 'saved'; RH2.toast('Job saved to your dashboard.', 'success');
    }
    syncSavedButtons();
  }

  function readFilters(view) {
    const g = s => { const n = view.querySelector(s); return n ? n.value : ''; };
    st.q = g('#jobs-q').trim(); st.location = g('#jobs-location').trim(); st.exp = g('#jobs-exp'); st.skill = g('#jobs-skill').trim(); st.sort = g('#jobs-sort') || 'newest';
    const rc = view.querySelector('#jobs-remote'); st.remoteOnly = Boolean(rc && rc.checked);
  }

  RH2.register('jobs', {
    title: 'Jobs & Internships',
    show(view) {
      st.view = view;
      view.innerHTML = '<div class="container v2-section">' +
        '<div class="v2-page-head"><div><span class="v2-eyebrow">Jobs & Internships</span><h1>Live jobs and internships, straight from the source</h1>' +
        '<p class="v2-lead">Search real, currently published roles aggregated from Remotive, Arbeitnow and Jobicy — with direct links to apply on the original posting. No invented listings, ever.</p></div>' +
        '<button type="button" class="btn btn-secondary" id="jobs-refresh" data-act="reload">' + RH2.icon('refresh') + ' Refresh live listings</button></div>' +
        '<form class="v2-card v2-jobs-filters" id="jobs-filters" role="search" aria-label="Filter jobs">' +
          '<div class="v2-grid v2-grid-3">' +
            '<label class="v2-field"><span>Role or keyword</span><input type="search" id="jobs-q" value="' + esc(st.q) + '" placeholder="e.g. frontend, data analyst, python" autocomplete="off"></label>' +
            '<label class="v2-field"><span>Location</span><input type="search" id="jobs-location" value="' + esc(st.location) + '" placeholder="e.g. remote, India, Berlin" autocomplete="off"></label>' +
            '<label class="v2-field"><span>Experience level</span><select id="jobs-exp"><option value="">All levels</option>' + Object.keys(EXP_LABELS).map(k => '<option value="' + k + '"' + (st.exp === k ? ' selected' : '') + '>' + EXP_LABELS[k] + '</option>').join('') + '</select></label>' +
          '</div><div class="v2-grid v2-grid-4 v2-jobs-filter-row">' +
            '<label class="v2-field"><span>Skill</span><input type="search" id="jobs-skill" value="' + esc(st.skill) + '" placeholder="e.g. React, SQL, Excel" autocomplete="off"></label>' +
            '<label class="v2-field"><span>Sort by</span><select id="jobs-sort"><option value="newest"' + (st.sort === 'newest' ? ' selected' : '') + '>Newest first</option><option value="oldest"' + (st.sort === 'oldest' ? ' selected' : '') + '>Oldest first</option><option value="company"' + (st.sort === 'company' ? ' selected' : '') + '>Company A–Z</option></select></label>' +
            '<label class="v2-check"><input type="checkbox" id="jobs-remote"' + (st.remoteOnly ? ' checked' : '') + '><span>Remote only</span></label>' +
            '<div class="v2-jobs-filter-actions"><button type="submit" class="btn btn-primary">' + RH2.icon('target') + ' Apply filters</button><button type="button" class="btn btn-secondary" data-act="clear-filters">Clear</button></div>' +
          '</div></form>' +
        '<div id="jobs-results" aria-live="polite">' + resultsHtml() + '</div>' +
        '<p class="v2-fine v2-jobs-foot">ResumeHealth V2 does not host or verify these jobs. Applying takes you to the original source. Never pay anyone to apply for a job.</p>' +
      '</div>';

      view.onclick = e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const act = b.dataset.act;
        if (act === 'reload') { st.loaded = false; st.jobs = []; fetchJobs(true); loadSaved().then(syncSavedButtons); }
        else if (act === 'save-job') toggleSave(b.dataset.id).catch(err => { console.error(err); RH2.toast('Could not update bookmark.', 'error'); });
        else if (act === 'clear-filters') {
          st.q = st.location = st.exp = st.skill = ''; st.remoteOnly = false; st.sort = 'newest';
          ['#jobs-q', '#jobs-location', '#jobs-skill'].forEach(s => { const n = view.querySelector(s); if (n) n.value = ''; });
          const ex = view.querySelector('#jobs-exp'); if (ex) ex.value = ''; const rc = view.querySelector('#jobs-remote'); if (rc) rc.checked = false; const so = view.querySelector('#jobs-sort'); if (so) so.value = 'newest';
          paintResults();
        }
      };
      view.onsubmit = e => { if (e.target.id === 'jobs-filters') { e.preventDefault(); readFilters(view); paintResults(); } };
      view.oninput = RH2.debounce(e => { if (e.target.closest('#jobs-filters')) { readFilters(view); paintResults(); } }, 250);
      view.onchange = e => { if (e.target.closest('#jobs-filters')) { readFilters(view); paintResults(); } };

      const ready = Promise.all([st.loaded ? Promise.resolve() : fetchJobs(false), loadSaved()]).then(() => { syncSavedButtons(); if (st.loaded) paintResults(); });
      if (!st.loaded && !st.loading) fetchJobs(false);
      return ready;
    },
    hide() { st.view = null; }
  });
})();
