/* ResumeHealth V3 — Secure Admin Dashboard (#/admin).
   Auth: ADMIN_TOKEN checked server-side via x-admin-token header (api/admin.js).
   The token is kept only in sessionStorage (never localStorage, never logged).
   Every write goes through the audited admin API; nothing is hard-deleted. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;
  const TOKEN_KEY = 'rh-admin-token';

  const TABS = [
    ['overview', 'Overview'], ['sources', 'Sources'], ['listings', 'Listings'], ['reports', 'Reports'],
    ['logs', 'Verification logs'], ['sync-logs', 'Sync logs'], ['reviews', 'Audit trail'],
    ['duplicates', 'Duplicates'], ['expired', 'Expired']
  ];
  const LISTING_STATUSES = ['active', 'pending', 'expired', 'rejected', 'closed'];
  const REPORT_STATUSES = ['open', 'reviewing', 'resolved', 'dismissed'];

  const state = {
    token: '', authed: false, checking: false, authError: '', configured: null,
    tab: 'overview', data: {}, loading: false, error: '',
    listKind: 'job', listStatus: '', listQ: '', listOffset: 0, listLimit: 50,
    showAddListing: false, showAddSource: false, busy: false
  };

  function loadToken() { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function saveToken(t) { try { if (t) sessionStorage.setItem(TOKEN_KEY, t); else sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ } }
  state.token = loadToken();

  function fmt(iso) { if (!iso) return '—'; const d = new Date(iso); if (isNaN(d.getTime())) return String(iso).slice(0, 16); try { return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return d.toISOString().slice(0, 16); } }
  function short(v, n) { const s = String(v == null ? '' : v); return s.length > (n || 90) ? s.slice(0, n || 90) + '…' : s; }
  function safeUrl(u) { try { const x = new URL(String(u || '')); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : ''; } catch (e) { return ''; } }
  function pill(text, tone) { return RH2.pill(text, tone || ''); }

  async function apiGet(resource, params) {
    const q = Object.assign({ resource: resource }, params || {});
    const qs = Object.keys(q).filter(k => q[k] !== '' && q[k] != null).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(q[k])).join('&');
    return RH2.api('/api/admin?' + qs, { headers: { 'x-admin-token': state.token }, timeout: 30000 });
  }
  async function apiPost(body) {
    return RH2.api('/api/admin', { method: 'POST', headers: { 'x-admin-token': state.token }, body: body, timeout: 45000 });
  }

  /* ===================================================================== */
  function loginHtml() {
    return '<div class="container v2-section ad-wrap">' +
      '<div class="v2-card ad-login"><div class="ad-login-head">' + RH2.icon('shield') + '<div><h1>Admin Dashboard</h1><p>Authorized administrators only. Every approval, rejection, import and sync is audited.</p></div></div>' +
      (state.configured === false ? RH2.alert('warn', '<strong>Admin API is not configured.</strong> The server has no <code>ADMIN_TOKEN</code> environment variable, so <code>/api/admin</code> returns 503. Set <code>ADMIN_TOKEN</code> in your local <code>.env</code> or Vercel project settings (a long random secret), restart the server, then reload.') : '') +
      (state.authError ? RH2.alert('error', esc(state.authError)) : '') +
      '<form class="v2-form" data-ad-form="login"><label class="v2-field"><span>Admin token</span>' +
        '<input type="password" name="token" autocomplete="current-password" placeholder="Paste ADMIN_TOKEN" required></label>' +
        '<button type="submit" class="btn btn-primary">Sign in securely</button></form>' +
      '<p class="v2-fine">The token is stored only in this tab’s sessionStorage and sent as the <code>x-admin-token</code> header. Close the tab to clear it. Failed attempts are rate-limited.</p>' +
      '</div></div>';
  }

  function headHtml() {
    return '<div class="ad-head"><div><span class="v2-eyebrow">Restricted area</span><h1>Admin Dashboard</h1>' +
      '<p class="v2-muted">Sources, verified listings, reports, sync and audit. Nothing is hard-deleted; suspicious sources are suspended and listings are status-changed only.</p></div>' +
      '<div class="ad-head-actions"><button type="button" class="btn btn-primary btn-sm" data-ad-act="run-sync"' + (state.busy ? ' disabled' : '') + '>' + RH2.icon('refresh') + ' Run sync now</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-ad-act="signout">Sign out</button></div></div>';
  }

  function tabsHtml() {
    return '<div class="ad-tabs" role="tablist" aria-label="Admin sections">' + TABS.map(t =>
      '<button type="button" role="tab" aria-selected="' + (state.tab === t[0]) + '" class="ad-tab' + (state.tab === t[0] ? ' is-on' : '') + '" data-ad-tab="' + t[0] + '">' + esc(t[1]) + '</button>').join('') + '</div>';
  }

  /* ---------------- Overview ---------------- */
  function overviewHtml(d) {
    const o = d || {};
    const live = o.live || {};
    const cat = Array.isArray(o.catalog) ? o.catalog : [];
    const reachable = (live.sources || []).filter(s => s.ok).length;
    const cards = [
      ['Live jobs', live.jobs || 0, 'screened in cache'],
      ['Live internships', live.internships || 0, 'screened in cache'],
      ['Feeds reachable', reachable + ' / ' + ((live.sources || []).length || 0), 'last sync ' + fmt(live.fetchedAt)],
      ['Rejected / expired', (live.rejectedCount || 0) + ' / ' + (live.expiredCount || 0), 'fraud or closed']
    ];
    return '<div class="ad-grid4">' + cards.map(c => '<div class="v2-stat"><strong>' + esc(String(c[1])) + '</strong><span class="v2-stat-label">' + esc(c[0]) + '</span><span class="v2-stat-sub">' + esc(c[2]) + '</span></div>').join('') + '</div>' +
      '<div class="v2-card"><h3>System status</h3>' +
        '<p>' + (o.configured && o.configured.database ? pill('Database configured', 'good') : pill('Database not configured', 'warn')) + ' ' +
        (live.ok ? pill('Job feeds OK', 'good') : pill('Job feeds error', 'bad')) + '</p>' +
        (live.error ? RH2.alert('error', esc(live.error)) : '') +
        '<p class="v2-fine">' + esc(o.adminNotice || '') + '</p></div>' +
      '<div class="v2-card"><h3>Official source catalog (' + cat.length + ' portals)</h3>' +
        '<div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>Key</th><th>Name</th><th>Kinds</th><th>Category</th><th>Country</th><th>Link</th><th>Note</th></tr></thead><tbody>' +
        cat.map(s => '<tr><td><code>' + esc(s.key) + '</code></td><td><strong>' + esc(s.name) + '</strong></td><td>' + (s.kinds || []).map(k => pill(k, 'info')).join(' ') + '</td><td>' + esc(s.category || '') + '</td><td>' + esc(s.country || '') + '</td>' +
          '<td>' + (safeUrl(s.url) ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer nofollow">Open ↗</a>' : '—') + '</td><td class="ad-note">' + esc(short(s.note, 140)) + '</td></tr>').join('') +
        '</tbody></table></div></div>';
  }

  /* ---------------- Sources ---------------- */
  function sourceFormHtml() {
    return '<form class="v2-form ad-form" data-ad-form="add-source"><h3>Add official source</h3>' +
      '<div class="ad-grid2"><label class="v2-field"><span>Name *</span><input name="name" required maxlength="100" placeholder="e.g. National Career Service"></label>' +
      '<label class="v2-field"><span>Short label</span><input name="short" maxlength="30" placeholder="NCS"></label>' +
      '<label class="v2-field"><span>Category</span><input name="category" maxlength="40" placeholder="government / company / job-board"></label>' +
      '<label class="v2-field"><span>Country</span><input name="country" maxlength="40" placeholder="India"></label>' +
      '<label class="v2-field ad-span2"><span>Official portal URL *</span><input name="url" type="url" required placeholder="https://www.ncs.gov.in/"></label>' +
      '<label class="v2-field ad-span2"><span>Approved domains (comma separated; defaults to URL host)</span><input name="domains" placeholder="ncs.gov.in"></label>' +
      '<label class="v2-field"><span>Kinds</span><select name="kinds"><option value="jobs,internships">Jobs + Internships</option><option value="jobs">Jobs only</option><option value="internships">Internships only</option></select></label>' +
      '<label class="v2-field"><span>Note</span><input name="note" maxlength="300" placeholder="Why this source is trusted"></label></div>' +
      '<button type="submit" class="btn btn-primary btn-sm">Add source</button></form>';
  }
  function sourcesHtml(d) {
    const items = (d && d.items) || [];
    return (state.showAddSource ? sourceFormHtml() : '<button type="button" class="btn btn-secondary btn-sm" data-ad-act="toggle-add-source">+ Add official source</button>') +
      '<div class="v2-card" style="margin-top:12px"><h3>Database sources (' + items.length + ')</h3>' +
      (items.length ? '<div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>Key</th><th>Name</th><th>Category</th><th>URL / domains</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
        items.map(s => '<tr><td><code>' + esc(s.key) + '</code></td><td><strong>' + esc(s.name) + '</strong><br><span class="ad-note">' + esc(short(s.note, 100)) + '</span></td><td>' + esc(s.category || '') + '</td>' +
          '<td>' + (safeUrl(s.url) ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(short(s.url, 48)) + ' ↗</a>' : '—') + '<br><span class="ad-note">' + esc((s.domains || []).join(', ')) + '</span></td>' +
          '<td>' + (s.active === false ? pill('Suspended', 'bad') : pill('Active', 'good')) + '</td>' +
          '<td><button type="button" class="btn btn-secondary btn-sm" data-ad-act="source-toggle" data-key="' + esc(s.key) + '" data-active="' + (s.active === false ? '1' : '0') + '">' + (s.active === false ? 'Activate' : 'Suspend') + '</button></td></tr>').join('') +
        '</tbody></table></div>' : '<p class="v2-muted">No sources stored in the database yet. The built-in catalog of 14 official portals is shown on Overview; add a source to persist and manage it here.</p>') + '</div>';
  }

  /* ---------------- Listings ---------------- */
  function listingFormHtml() {
    const catalog = ((state.data.overview && state.data.overview.catalog) || []);
    return '<form class="v2-form ad-form" data-ad-form="add-listing"><h3>Import an official listing</h3>' +
      '<p class="v2-fine">The apply URL host must match the chosen source’s approved domains. The verification engine runs on import; REJECTED fraud listings cannot be approved later.</p>' +
      '<div class="ad-grid3">' +
      '<label class="v2-field"><span>Kind</span><select name="kind"><option value="job">Job</option><option value="internship">Internship</option></select></label>' +
      '<label class="v2-field"><span>Official source *</span><select name="source_key" required>' + catalog.map(s => '<option value="' + esc(s.key) + '">' + esc(s.name) + ' (' + esc(s.key) + ')</option>').join('') + '</select></label>' +
      '<label class="v2-field"><span>Title *</span><input name="title" required maxlength="160"></label>' +
      '<label class="v2-field"><span>Company *</span><input name="company" required maxlength="120"></label>' +
      '<label class="v2-field ad-span2"><span>Official apply URL *</span><input name="url" type="url" required placeholder="https://…"></label>' +
      '<label class="v2-field"><span>Location</span><input name="location" maxlength="120"></label>' +
      '<label class="v2-field"><span>Work mode</span><select name="work_mode"><option value="">Unspecified</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label>' +
      '<label class="v2-field"><span>Experience</span><select name="experience"><option value="">Unspecified</option><option value="fresher">Fresher</option><option value="mid">Mid</option><option value="experienced">Experienced</option></select></label>' +
      '<label class="v2-field"><span>Employment type</span><input name="employment_type" placeholder="Full-time / Internship"></label>' +
      '<label class="v2-field"><span>Job type</span><input name="job_type" placeholder="Full-time"></label>' +
      '<label class="v2-field"><span>Category</span><input name="category" maxlength="80"></label>' +
      '<label class="v2-field"><span>Tags (comma)</span><input name="tags"></label>' +
      '<label class="v2-field"><span>Skills (comma)</span><input name="skills"></label>' +
      '<label class="v2-field"><span>Salary / stipend</span><input name="salary" placeholder="e.g. ₹25,000/month"></label>' +
      '<label class="v2-field"><span>Duration (internship)</span><input name="duration" placeholder="e.g. 3 months"></label>' +
      '<label class="v2-field"><span>Deadline</span><input name="deadline" placeholder="2026-03-31 or 31 Mar 2026"></label>' +
      '<label class="v2-field ad-span3"><span>Description</span><textarea name="description" rows="4" maxlength="6000"></textarea></label>' +
      '</div><button type="submit" class="btn btn-primary btn-sm">Verify &amp; import</button></form>';
  }
  function listingsHtml(d) {
    const items = (d && d.items) || [];
    const total = d && d.total;
    return '<form class="ad-filters" data-ad-form="listings-filter">' +
      '<label class="v2-field"><span>Kind</span><select name="kind"><option value="job"' + (state.listKind === 'job' ? ' selected' : '') + '>Jobs</option><option value="internship"' + (state.listKind === 'internship' ? ' selected' : '') + '>Internships</option></select></label>' +
      '<label class="v2-field"><span>Status</span><select name="status"><option value="">All</option>' + LISTING_STATUSES.map(s => '<option value="' + s + '"' + (state.listStatus === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
      '<label class="v2-field ad-grow"><span>Search title / company</span><input name="q" value="' + esc(state.listQ) + '" placeholder="Keyword"></label>' +
      '<button type="submit" class="btn btn-primary btn-sm">Filter</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-ad-act="toggle-add-listing">+ Import listing</button></form>' +
      (state.showAddListing ? listingFormHtml() : '') +
      '<div class="v2-card" style="margin-top:12px"><h3>' + (state.listKind === 'internship' ? 'Internship' : 'Job') + ' listings (' + items.length + (total ? ' of ' + total : '') + ')</h3>' +
      (items.length ? '<div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>Title / company</th><th>Status</th><th>Verification</th><th>Source</th><th>Posted / deadline</th><th>Actions</th></tr></thead><tbody>' +
        items.map(x => {
          const key = x.external_key || x.id;
          const vs = x.verification_status || (x.verification && x.verification.status) || '';
          return '<tr><td><strong>' + esc(short(x.title, 60)) + '</strong><br><span class="ad-note">' + esc(short(x.company, 40)) + '</span>' + (safeUrl(x.apply_url) ? '<br><a href="' + esc(x.apply_url) + '" target="_blank" rel="noopener noreferrer nofollow">Apply URL ↗</a>' : '') + '</td>' +
            '<td>' + pill(x.status || '—', x.status === 'active' ? 'good' : x.status === 'rejected' ? 'bad' : x.status === 'expired' ? 'warn' : 'info') + '</td>' +
            '<td>' + (vs ? pill(vs, vs === 'VERIFIED' ? 'good' : vs === 'REJECTED' ? 'bad' : 'warn') : '—') + '</td>' +
            '<td><code>' + esc(x.source_key || x.source || '') + '</code></td>' +
            '<td class="ad-note">' + fmt(x.published_at) + '<br>Deadline: ' + fmt(x.deadline) + '</td>' +
            '<td class="ad-row-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-ad-act="approve" data-kind="' + esc(state.listKind) + '" data-key="' + esc(key) + '">Approve</button>' +
              '<button type="button" class="btn btn-secondary btn-sm ad-danger" data-ad-act="reject" data-kind="' + esc(state.listKind) + '" data-key="' + esc(key) + '">Reject</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-ad-act="expire" data-kind="' + esc(state.listKind) + '" data-key="' + esc(key) + '">Expire</button>' +
            '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="v2-muted">No listings match. Import an official listing or run a sync.</p>') +
      '<div class="ad-pager"><button type="button" class="btn btn-secondary btn-sm" data-ad-act="list-prev"' + (state.listOffset <= 0 ? ' disabled' : '') + '>Previous</button>' +
      '<span class="ad-note">Offset ' + state.listOffset + '</span>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-ad-act="list-next"' + (items.length < state.listLimit ? ' disabled' : '') + '>Next</button></div></div>';
  }

  /* ---------------- Reports ---------------- */
  function reportsHtml(d) {
    const items = (d && d.items) || [];
    if (!items.length) return '<div class="v2-card"><h3>User reports</h3><p class="v2-muted">No reports yet.</p></div>';
    return '<div class="ad-cards">' + items.map(r =>
      '<article class="v2-card ad-report"><div class="ad-report-head"><strong>' + esc(short(r.listing_title || r.listing_external_key || 'Listing', 80)) + '</strong>' +
        pill(r.status || 'open', r.status === 'resolved' ? 'good' : r.status === 'dismissed' ? '' : r.status === 'reviewing' ? 'info' : 'warn') + '</div>' +
        '<p class="ad-note">' + esc(r.company || '') + ' · ' + esc(r.reason || '') + ' · ' + fmt(r.created_at) + '</p>' +
        (r.listing_url ? '<p><a href="' + esc(r.listing_url) + '" target="_blank" rel="noopener noreferrer nofollow">Reported URL ↗</a></p>' : '') +
        (r.details ? '<p class="ad-report-details">' + esc(r.details) + '</p>' : '') +
        '<form class="ad-report-form" data-ad-form="report" data-id="' + esc(r.id) + '"><div class="ad-grid2">' +
        '<label class="v2-field"><span>Status</span><select name="status">' + REPORT_STATUSES.map(s => '<option value="' + s + '"' + (r.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
        '<label class="v2-field"><span>Admin notes</span><input name="notes" value="' + esc(r.admin_notes || '') + '" maxlength="1500"></label></div>' +
        '<button type="submit" class="btn btn-primary btn-sm">Save review</button></form></article>').join('') + '</div>';
  }

  /* ---------------- Generic table resources ---------------- */
  function genericTable(d, columns, empty) {
    const items = (d && d.items) || [];
    if (!items.length) return '<div class="v2-card"><p class="v2-muted">' + esc(empty || 'No records.') + '</p></div>';
    return '<div class="v2-card"><div class="ad-table-wrap"><table class="ad-table"><thead><tr>' + columns.map(c => '<th>' + esc(c[0]) + '</th>').join('') + '</tr></thead><tbody>' +
      items.map(row => '<tr>' + columns.map(c => '<td>' + (c[2] ? c[2](row) : esc(short(row[c[1]], 120))) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div></div>';
  }
  function logsHtml(d) {
    return genericTable(d, [
      ['When', 'checked_at', r => esc(fmt(r.checked_at || r.created_at))],
      ['Kind', 'listing_kind', r => pill(r.listing_kind || '', 'info')],
      ['Key', 'listing_external_key', r => '<code>' + esc(short(r.listing_external_key, 48)) + '</code>'],
      ['Source', 'source'], ['Status', 'status', r => pill(r.status || '', r.status === 'VERIFIED' ? 'good' : r.status === 'REJECTED' ? 'bad' : 'warn')],
      ['Action', 'action'], ['Reasons', 'reasons', r => esc(short(Array.isArray(r.reasons) ? r.reasons.join('; ') : r.reasons, 160))]
    ], 'No verification logs yet.');
  }
  function syncLogsHtml(d) {
    return genericTable(d, [
      ['When', 'created_at', r => esc(fmt(r.created_at))],
      ['Source', 'source_key'], ['Status', 'status', r => pill(r.status || '', r.status === 'ok' || r.status === 'success' ? 'good' : 'warn')],
      ['Checked', 'checked_count', r => esc(String(r.checked_count != null ? r.checked_count : ''))],
      ['Added', 'added_count'], ['Updated', 'updated_count'], ['Error', 'error', r => esc(short(r.error, 140))]
    ], 'No sync logs yet. Run “Sync now”.');
  }
  function reviewsHtml(d) {
    return genericTable(d, [
      ['When', 'created_at', r => esc(fmt(r.created_at))],
      ['Kind', 'listing_kind'], ['Key', 'listing_external_key', r => '<code>' + esc(short(r.listing_external_key, 40)) + '</code>'],
      ['Decision', 'decision', r => pill(r.decision || '', r.decision === 'approve' || r.decision === 'add' ? 'good' : r.decision === 'reject' ? 'bad' : 'info')],
      ['Reason', 'reason', r => esc(short(r.reason, 140))], ['Notes', 'notes', r => esc(short(r.notes, 160))]
    ], 'No admin actions recorded yet.');
  }
  function duplicatesHtml(d) {
    const items = (d && d.items) || [];
    if (!items.length) return '<div class="v2-card"><h3>Duplicates</h3><p class="v2-muted">No duplicate title + company groups among active listings. Scanned ' + (d.scanned || 0) + ' rows.</p></div>';
    return '<div class="v2-card"><h3>Duplicate groups (' + items.length + ')</h3>' + items.map(g =>
      '<div class="ad-dup"><strong>' + esc(g.key) + '</strong> <span class="ad-note">×' + g.count + '</span><ul>' +
      g.listings.map(l => '<li>' + pill(l.kind, 'info') + ' <code>' + esc(l.external_key) + '</code> · ' + esc(l.source || '') + ' · ' + esc(l.status || '') + '</li>').join('') + '</ul></div>').join('') + '</div>';
  }
  function expiredHtml(d) {
    const items = (d && d.items) || [];
    if (!items.length) return '<div class="v2-card"><h3>Expired candidates</h3><p class="v2-muted">No active listings past their deadline.</p></div>';
    return '<div class="v2-card"><h3>Active listings past deadline (' + items.length + ')</h3><div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>Title / company</th><th>Kind</th><th>Deadline</th><th>Action</th></tr></thead><tbody>' +
      items.map(x => '<tr><td><strong>' + esc(short(x.title, 60)) + '</strong><br>' + esc(short(x.company, 40)) + '</td><td>' + pill(x.kind, 'info') + '</td><td>' + fmt(x.deadline) + '</td>' +
        '<td><button type="button" class="btn btn-secondary btn-sm" data-ad-act="expire" data-kind="' + esc(x.kind === 'internship' ? 'internship' : 'job') + '" data-key="' + esc(x.external_key) + '">Mark expired</button></td></tr>').join('') +
      '</tbody></table></div></div>';
  }

  function contentHtml() {
    if (state.loading && !state.data[state.tab]) return '<div class="v2-card">' + RH2.loading('Loading ' + state.tab + '…') + '</div>';
    if (state.error && !state.data[state.tab]) return '<div class="v2-card">' + RH2.alert('error', esc(state.error)) + ' <button type="button" class="btn btn-secondary btn-sm" data-ad-act="reload">Retry</button></div>';
    const d = state.data[state.tab];
    switch (state.tab) {
      case 'overview': return overviewHtml(d);
      case 'sources': return sourcesHtml(d);
      case 'listings': return listingsHtml(d);
      case 'reports': return reportsHtml(d);
      case 'logs': return logsHtml(d);
      case 'sync-logs': return syncLogsHtml(d);
      case 'reviews': return reviewsHtml(d);
      case 'duplicates': return duplicatesHtml(d);
      case 'expired': return expiredHtml(d);
      default: return '<div class="v2-card"><p class="v2-muted">Unknown tab.</p></div>';
    }
  }

  function shellHtml() {
    return '<div class="container v2-section ad-wrap">' + headHtml() + tabsHtml() + '<div id="ad-content" class="ad-content" aria-live="polite">' + contentHtml() + '</div></div>';
  }

  function render(view) {
    if (!view) return;
    if (state.authed) { view.innerHTML = shellHtml(); return; }
    if (state.checking) { view.innerHTML = '<div class="container v2-section"><div class="v2-card">' + RH2.loading('Checking admin token…') + '</div></div>'; return; }
    view.innerHTML = loginHtml();
  }

  /* ---------------- data loading ---------------- */
  async function loadTab(tab, view) {
    state.tab = tab || state.tab;
    state.error = '';
    if (state.tab === 'overview' && state.data.overview) { render(view); return; }
    if (state.data[state.tab] && state.tab !== 'listings' && state.tab !== 'reports') { render(view); return; }
    state.loading = true; render(view);
    let res;
    if (state.tab === 'overview') res = await apiGet('overview');
    else if (state.tab === 'listings') res = await apiGet('listings', { kind: state.listKind, status: state.listStatus, q: state.listQ, limit: state.listLimit, offset: state.listOffset });
    else if (state.tab === 'logs') res = await apiGet('logs', { type: 'verification' });
    else res = await apiGet(state.tab);
    state.loading = false;
    if (res.ok) { state.data[state.tab] = res.data; state.configured = true; }
    else {
      state.error = (res.data && res.data.error) || res.error || 'Request failed.';
      if (res.status === 401) { state.authed = false; state.authError = 'Token rejected. Sign in again.'; saveToken(''); state.token = ''; }
      if (res.code === 'ADMIN_NOT_CONFIGURED' || res.status === 503 && /ADMIN_TOKEN/.test(state.error)) state.configured = false;
    }
    render(view);
  }

  async function refreshAfterAction(view, keepTab) {
    state.data[state.tab] = null;
    if (state.tab === 'overview') state.data.overview = null;
    await loadTab(keepTab || state.tab, view);
    if (state.tab !== 'overview') { const ov = await apiGet('overview'); if (ov.ok) state.data.overview = ov.data; }
  }

  /* ---------------- actions ---------------- */
  async function runSync(view) {
    if (state.busy) return;
    state.busy = true; RH2.toast('Running sync — fetching feeds and checking portals…', 'info');
    const res = await apiPost({ action: 'run-sync' });
    state.busy = false;
    if (res.ok) {
      const d = res.data || {};
      RH2.toast('Sync complete: ' + (d.activeListings != null ? d.activeListings + ' active listings' : 'done') + '.', 'success');
      state.data.overview = null; state.data['sync-logs'] = null;
      await loadTab(state.tab, view);
      if (state.tab === 'overview') render(view);
    } else RH2.toast((res.data && res.data.error) || res.error || 'Sync failed.', 'error');
  }

  async function reviewListing(view, kind, key, decision) {
    let reason = '';
    if (decision === 'reject') { reason = window.prompt('Reason for rejection (required, stored in audit log):', 'Fraud signals / not an official source'); if (reason === null) return; if (reason.trim().length < 2) { RH2.toast('A rejection reason is required.', 'warn'); return; } }
    const res = await apiPost({ action: 'review', kind: kind, external_key: key, decision: decision, reason: reason, notes: '' });
    if (res.ok) { RH2.toast('Listing ' + (decision === 'approve' ? 'approved' : 'rejected') + '.', 'success'); await refreshAfterAction(view); }
    else RH2.toast((res.data && res.data.error) || res.error || 'Review failed.', 'error');
  }
  async function expireListing(view, kind, key) {
    if (!window.confirm('Mark this listing as expired/closed? It will leave active results but remain in the database.')) return;
    const res = await apiPost({ action: 'expire', kind: kind, external_key: key, reason: 'Admin marked expired from dashboard' });
    if (res.ok) { RH2.toast('Listing marked expired.', 'success'); await refreshAfterAction(view); }
    else RH2.toast((res.data && res.data.error) || res.error || 'Action failed.', 'error');
  }
  async function toggleSource(view, key, activate) {
    const res = await apiPost({ action: 'update-source', key: key, active: activate });
    if (res.ok) { RH2.toast(activate ? 'Source activated.' : 'Source suspended.', 'success'); await refreshAfterAction(view); }
    else RH2.toast((res.data && res.data.error) || res.error || 'Update failed.', 'error');
  }

  /* ---------------- forms ---------------- */
  async function handleForm(e, view) {
    const form = e.target.closest('form[data-ad-form]'); if (!form) return;
    e.preventDefault();
    const name = form.dataset.adForm;
    const fd = new FormData(form);
    const get = k => String(fd.get(k) || '').trim();
    if (name === 'login') {
      state.token = get('token'); saveToken(state.token); state.authError = ''; state.checking = true; render(view);
      const res = await apiGet('overview');
      state.checking = false;
      if (res.ok) { state.authed = true; state.configured = true; state.data.overview = res.data; state.tab = 'overview'; render(view); RH2.toast('Welcome, admin.', 'success'); }
      else {
        state.authed = false; saveToken(''); state.token = '';
        state.authError = res.status === 401 ? 'Invalid admin token.' : ((res.data && res.data.error) || res.error || 'Could not reach admin API.');
        if (res.code === 'ADMIN_NOT_CONFIGURED' || res.status === 503) state.configured = false;
        render(view);
      }
      return;
    }
    if (!state.authed) return;
    if (name === 'listings-filter') {
      state.listKind = get('kind') === 'internship' ? 'internship' : 'job';
      state.listStatus = get('status'); state.listQ = get('q'); state.listOffset = 0;
      state.data.listings = null; await loadTab('listings', view); return;
    }
    if (name === 'report') {
      const id = form.dataset.id;
      const res = await apiPost({ action: 'review-report', id: id, status: get('status'), notes: get('notes') });
      if (res.ok) { RH2.toast('Report review saved.', 'success'); state.data.reports = null; await loadTab('reports', view); }
      else RH2.toast((res.data && res.data.error) || res.error || 'Could not save review.', 'error');
      return;
    }
    if (name === 'add-source') {
      const kinds = get('kinds') || 'jobs,internships';
      const body = { action: 'add-source', name: get('name'), short: get('short'), category: get('category'), country: get('country'), url: get('url'), domains: get('domains'), kinds: kinds.split(','), note: get('note') };
      const res = await apiPost(body);
      if (res.ok) { RH2.toast('Source added.', 'success'); state.showAddSource = false; await refreshAfterAction(view, 'sources'); }
      else RH2.toast((res.data && res.data.error) || res.error || 'Could not add source.', 'error');
      return;
    }
    if (name === 'add-listing') {
      const body = { action: 'add-listing' };
      ['kind', 'source_key', 'title', 'company', 'url', 'location', 'work_mode', 'experience', 'employment_type', 'job_type', 'category', 'tags', 'skills', 'salary', 'stipend', 'duration', 'deadline', 'description'].forEach(k => { const v = get(k); if (v) body[k] = v; });
      if (body.kind === 'internship' && body.salary) body.stipend = body.salary;
      const res = await apiPost(body);
      if (res.ok) { RH2.toast('Listing verified and imported as ' + ((res.data.verification && res.data.verification.status) || 'pending') + '.', 'success'); state.showAddListing = false; state.data.listings = null; await loadTab('listings', view); }
      else RH2.toast((res.data && res.data.error) || res.error || 'Could not import listing.', 'error');
      return;
    }
  }

  RH2.register('admin', {
    title: 'Admin Dashboard',
    show(view) {
      view.onclick = e => {
        const tab = e.target.closest('[data-ad-tab]');
        if (tab) { loadTab(tab.dataset.adTab, view); return; }
        const btn = e.target.closest('[data-ad-act]'); if (!btn) return;
        const act = btn.dataset.adAct;
        if (act === 'signout') { state.authed = false; saveToken(''); state.token = ''; state.data = {}; state.authError = ''; render(view); return; }
        if (!state.authed) return;
        if (act === 'reload') { state.data[state.tab] = null; loadTab(state.tab, view); return; }
        if (act === 'run-sync') { runSync(view); return; }
        if (act === 'toggle-add-source') { state.showAddSource = !state.showAddSource; render(view); return; }
        if (act === 'toggle-add-listing') { state.showAddListing = !state.showAddListing; render(view); return; }
        if (act === 'source-toggle') { toggleSource(view, btn.dataset.key, btn.dataset.active !== '1'); return; }
        if (act === 'approve') { reviewListing(view, btn.dataset.kind, btn.dataset.key, 'approve'); return; }
        if (act === 'reject') { reviewListing(view, btn.dataset.kind, btn.dataset.key, 'reject'); return; }
        if (act === 'expire') { expireListing(view, btn.dataset.kind, btn.dataset.key); return; }
        if (act === 'list-prev') { state.listOffset = Math.max(0, state.listOffset - state.listLimit); state.data.listings = null; loadTab('listings', view); return; }
        if (act === 'list-next') { state.listOffset += state.listLimit; state.data.listings = null; loadTab('listings', view); return; }
      };
      view.onsubmit = e => { handleForm(e, view).catch(err => { console.error(err); RH2.toast('Something went wrong.', 'error'); }); };

      if (state.token && !state.authed) {
        state.checking = true;
        render(view);
        apiGet('overview').then(res => {
          state.checking = false;
          if (res.ok) { state.authed = true; state.configured = true; state.data.overview = res.data; render(view); }
          else {
            state.authed = false;
            if (res.status === 401) { state.authError = 'Saved token was rejected. Sign in again.'; saveToken(''); state.token = ''; }
            if (res.code === 'ADMIN_NOT_CONFIGURED' || res.status === 503) state.configured = false;
            render(view);
          }
        }).catch(() => { state.checking = false; render(view); });
      } else {
        render(view);
        if (state.authed && !state.data[state.tab]) loadTab(state.tab, view);
        else if (!state.authed && state.configured === null) {
          /* Public health flag tells us whether the admin API exists without counting a failed token attempt. */
          RH2.health().then(h => {
            state.configured = Boolean(h && h.admin && h.admin.configured);
            if (!state.authed && document.body.contains(view)) render(view);
          }).catch(() => { /* leave neutral login */ });
        }
      }
    }
  });
})();
