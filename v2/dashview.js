/* ResumeHealth V2 — Personal Career Dashboard view (#/dashboard). */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;

  const state = { tab: 'overview', authTab: 'signin', cache: null, busy: false, error: '', authError: '', authInfo: '', letter: null };

  function clone(x) { try { return JSON.parse(JSON.stringify(x)); } catch (e) { return x; } }
  function letterFromItem(it) {
    const d = (it && it.data) || {};
    if (d.letter && Array.isArray(d.letter.paragraphs)) return d.letter;
    if (Array.isArray(d.paragraphs)) return d;
    return { subject: d.subject || it.title || 'Cover letter', greeting: d.greeting || 'Dear Hiring Manager,', paragraphs: [d.text || ''], closing: d.closing || 'Sincerely,', signature: d.signature || '', contact: d.contact || '' };
  }
  function letterText(l) {
    if (RH2.docs && RH2.docs.coverLetterText) return RH2.docs.coverLetterText(l);
    return [l.signature, l.contact, '', l.subject, '', l.greeting, '', (l.paragraphs || []).join('\n\n'), '', l.closing || 'Sincerely,', l.signature].filter(Boolean).join('\n');
  }
  function appStatusTone(s) { return s === 'Offer' ? 'good' : s === 'Interview' ? 'ok' : s === 'Rejected' ? 'bad' : s === 'Applied' ? 'info' : ''; }

  function tabsHtml(counts) {
    const tabs = [['overview', 'Overview'], ['resumes', 'Resumes' + (counts.resumes ? ' (' + counts.resumes + ')' : '')], ['applications', 'Applications' + (counts.apps ? ' (' + counts.apps + ')' : '')], ['library', 'Cover letters & jobs'], ['progress', 'Interview & skills']];
    return '<div class="v2-tabs" role="tablist" aria-label="Dashboard sections">' + tabs.map(t => '<button type="button" role="tab" aria-selected="' + (state.tab === t[0]) + '" class="v2-tab' + (state.tab === t[0] ? ' is-on' : '') + '" data-act="tab" data-tab="' + t[0] + '">' + esc(t[1]) + '</button>').join('') + '</div>';
  }

  function authPanelHtml() {
    const remote = RH2.auth.isRemote();
    const tab = state.authTab;
    return '<div class="v2-auth-wrap"><div class="v2-auth-card">' +
      '<div class="v2-auth-head">' + RH2.icon('user') + '<div><h2>' + (tab === 'signin' ? 'Sign in to your career workspace' : 'Create your career workspace') + '</h2>' +
      '<p>' + (remote ? 'Secured by Supabase Auth — your resumes, applications and progress sync across devices.' : 'Local-only account: your data stays in this browser on this device. No server account is created.') + '</p></div></div>' +
      '<div class="v2-seg" role="tablist" aria-label="Sign in or create account">' +
        '<button type="button" class="v2-seg-btn' + (tab === 'signin' ? ' is-on' : '') + '" data-act="auth-tab" data-auth="signin" aria-pressed="' + (tab === 'signin') + '">Sign in</button>' +
        '<button type="button" class="v2-seg-btn' + (tab === 'signup' ? ' is-on' : '') + '" data-act="auth-tab" data-auth="signup" aria-pressed="' + (tab === 'signup') + '">Create account</button>' +
      '</div>' +
      (state.authError ? RH2.alert('error', esc(state.authError)) : '') +
      (state.authInfo ? RH2.alert('success', esc(state.authInfo)) : '') +
      '<form class="v2-form" data-form="auth" novalidate>' +
        (tab === 'signup' ? '<label class="v2-field"><span>Full name</span><input type="text" name="fullName" autocomplete="name" placeholder="e.g. Priya Sharma" required></label>' : '') +
        '<label class="v2-field"><span>Email</span><input type="email" name="email" autocomplete="email" placeholder="you@email.com" required></label>' +
        '<label class="v2-field"><span>Password</span><input type="password" name="password" autocomplete="' + (tab === 'signup' ? 'new-password' : 'current-password') + '" placeholder="At least 8 characters" minlength="8" required></label>' +
        '<button type="submit" class="btn btn-primary v2-btn-block">' + (tab === 'signin' ? 'Sign in' : 'Create account') + '</button>' +
      '</form>' +
      '<p class="v2-fine">' + (remote ? 'Cloud mode: accounts and workspace items are stored in your configured Supabase project, protected by Row Level Security.' : 'Local mode: accounts are salted and hashed (PBKDF2) in this browser. Clearing browser data removes them permanently. Add Supabase keys to enable cloud accounts.') + '</p>' +
      '</div>' +
      '<div class="v2-auth-side"><h3>One workspace for your whole job search</h3><ul class="v2-check-list">' +
        '<li>Save multiple resume versions and reload them in the builder</li><li>Keep generated cover letters and bookmarked jobs together</li><li>Track every application from applied to offer</li><li>See interview scores and skill-roadmap progress</li>' +
      '</ul><p class="v2-fine">No account? The analyzer, ATS checker, matcher, cover-letter generator, interview prep and templates all work without signing in.</p></div></div>';
  }

  function statCard(label, value, sub, icon) {
    return '<div class="v2-stat"><span class="v2-stat-ico">' + RH2.icon(icon) + '</span><strong>' + esc(String(value)) + '</strong><span class="v2-stat-label">' + esc(label) + '</span>' + (sub ? '<span class="v2-stat-sub">' + esc(sub) + '</span>' : '') + '</div>';
  }
  function computeStats(c) {
    const apps = c.application || [], ints = c.interview || [], skills = c.skill_progress || [];
    const sessions = ints.reduce((a, it) => a.concat((it.data && it.data.sessions) || []), []);
    const avg = sessions.length ? Math.round(sessions.reduce((a, s) => a + (s.score || 0), 0) / sessions.length) : 0;
    const skillDone = skills.reduce((a, it) => a + (((it.data && it.data.completed) || []).length), 0);
    const offers = apps.filter(a => (a.data && a.data.status) === 'Offer').length;
    return { apps: apps.length, offers: offers, sessions: sessions.length, avgInterview: avg, skillDone: skillDone, resumes: (c.resume || c.resumes || []).length, letters: (c.cover_letter || []).length, jobs: (c.saved_job || []).length, skills: skills.length };
  }

  function overviewHtml(c, s) {
    const recent = [];
    (c.resume || []).forEach(it => recent.push({ at: it.updated_at, icon: 'doc', text: 'Resume saved: ' + it.title, href: '#/dashboard' }));
    (c.cover_letter || []).forEach(it => recent.push({ at: it.updated_at, icon: 'mail', text: 'Cover letter: ' + it.title }));
    (c.application || []).forEach(it => recent.push({ at: it.updated_at, icon: 'briefcase', text: 'Application: ' + it.title + ' (' + ((it.data && it.data.status) || 'Wishlist') + ')' }));
    (c.interview || []).forEach(it => { const last = ((it.data && it.data.sessions) || []).slice(-1)[0]; if (last) recent.push({ at: last.at, icon: 'mic', text: 'Interview answer scored ' + last.score + (it.data.roleName ? ' · ' + it.data.roleName : '') }); });
    (c.skill_progress || []).forEach(it => recent.push({ at: it.updated_at, icon: 'trending', text: 'Skill roadmap: ' + it.title }));
    recent.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
    const pipeline = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'].map(st => ({ st: st, n: (c.application || []).filter(a => ((a.data && a.data.status) || 'Wishlist') === st).length }));
    return '<div class="v2-grid v2-grid-4 v2-stats">' +
        statCard('Saved resumes', s.resumes, 'in your workspace', 'doc') + statCard('Applications', s.apps, s.offers + ' offer' + (s.offers === 1 ? '' : 's'), 'briefcase') +
        statCard('Interview answers', s.sessions, s.sessions ? 'avg score ' + s.avgInterview + '/100' : 'not practised yet', 'mic') + statCard('Skills completed', s.skillDone, s.skills ? s.skills + ' roadmap' + (s.skills === 1 ? '' : 's') : 'no roadmap yet', 'trending') +
      '</div>' +
      '<div class="v2-grid v2-grid-2 v2-dash-cols">' +
        '<div class="v2-card"><h3>Application pipeline</h3><div class="v2-pipeline">' + pipeline.map(p => '<div class="v2-pipe"><strong>' + p.n + '</strong><span>' + RH2.pill(p.st, appStatusTone(p.st)) + '</span></div>').join('') + '</div>' +
          '<p class="v2-fine">Add and update applications in the Applications tab. Statuses are yours to keep accurate.</p>' +
          '<div class="v2-row"><button type="button" class="btn btn-primary btn-sm" data-act="tab" data-tab="applications">Open applications</button><button type="button" class="btn btn-secondary btn-sm" data-act="tab" data-tab="resumes">Manage resumes</button></div></div>' +
        '<div class="v2-card"><h3>Recent activity</h3>' + (recent.length ? '<ul class="v2-timeline">' + recent.slice(0, 7).map(r => '<li><span class="v2-tl-ico">' + RH2.icon(r.icon) + '</span><div><span>' + esc(r.text) + '</span><small>' + esc(r.at ? RH2.timeAgo(r.at) : '') + '</small></div></li>').join('') + '</ul>' : '<p class="v2-muted">Nothing saved yet. Save a resume, generate a cover letter, bookmark a job or practise an interview and it will show up here.</p>') + '</div>' +
      '</div>';
  }

  function resumesHtml(c) {
    const items = c.resume || [];
    const profile = (c.profile && c.profile.data) || {};
    const suggested = profile.targetRole || '';
    return '<div class="v2-card"><div class="v2-card-head"><div><h3>My resumes</h3><p class="v2-muted">Save snapshots from the Resume Builder, keep version history and reload any version back into the editor.</p></div></div>' +
      '<div class="v2-inline-form"><label class="v2-field v2-grow"><span>Name this resume</span><input type="text" id="dash-resume-title" maxlength="90" placeholder="e.g. Frontend Developer — 2026' + (suggested ? ' (' + esc(suggested) + ')' : '') + '"></label>' +
      '<button type="button" class="btn btn-primary" data-act="resume-save">' + RH2.icon('plus') + ' Save current builder resume</button></div>' +
      (items.length ? '<div class="v2-item-list">' + items.map(it => {
        const d = it.data || {}; const versions = Array.isArray(d.versions) ? d.versions : [];
        return '<article class="v2-item"><div class="v2-item-main"><div class="v2-item-title">' + RH2.icon('doc') + '<strong>' + esc(it.title || 'Untitled resume') + '</strong>' + (versions.length ? RH2.pill(versions.length + ' version' + (versions.length === 1 ? '' : 's'), 'info') : '') + '</div>' +
          '<div class="v2-item-meta">Updated ' + esc(RH2.timeAgo(it.updated_at)) + (d.state && d.state.design ? ' · design: ' + esc(d.state.design) : '') + (d.state && d.state.fullName ? ' · ' + esc(d.state.fullName) : '') + '</div>' +
          (versions.length ? '<details class="v2-versions"><summary>' + versions.length + ' saved version' + (versions.length === 1 ? '' : 's') + '</summary><ul>' + versions.slice().reverse().map(v => '<li><span>' + esc(v.label || 'Version') + ' · ' + esc(RH2.fmtDate(v.at)) + '</span><button type="button" class="v2-link" data-act="resume-restore" data-id="' + esc(it.id) + '" data-vid="' + esc(v.id) + '">Restore to builder</button></li>').join('') + '</ul></details>' : '') +
          '</div><div class="v2-item-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-act="resume-load" data-id="' + esc(it.id) + '">Load in builder</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-act="resume-version" data-id="' + esc(it.id) + '">Save current as new version</button>' +
          '<button type="button" class="v2-icon-btn v2-danger" data-act="resume-del" data-id="' + esc(it.id) + '" aria-label="Delete resume" title="Delete">' + RH2.icon('trash') + '</button>' +
          '</div></article>';
      }).join('') + '</div>' : RH2.empty('doc', 'No saved resumes yet', 'Fill in the Resume Builder, then come back and save a snapshot here. Each save can become a version you can restore later.', '<a href="#editor" class="btn btn-secondary btn-sm">Open the Resume Builder</a>')) +
      '</div>';
  }

  function appsHtml(c) {
    const items = c.application || [];
    const statuses = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'];
    return '<div class="v2-card"><h3>Add an application</h3><form class="v2-form v2-app-form" data-form="app">' +
      '<div class="v2-grid v2-grid-3"><label class="v2-field"><span>Company *</span><input name="company" required maxlength="80" placeholder="e.g. Acme Corp"></label>' +
      '<label class="v2-field"><span>Role *</span><input name="role" required maxlength="90" placeholder="e.g. Frontend Developer"></label>' +
      '<label class="v2-field"><span>Status</span><select name="status">' + statuses.map(s => '<option value="' + s + '">' + s + '</option>').join('') + '</select></label></div>' +
      '<div class="v2-grid v2-grid-2"><label class="v2-field"><span>Job link (optional)</span><input name="url" type="url" maxlength="500" placeholder="https://…"></label>' +
      '<label class="v2-field"><span>Notes (optional)</span><input name="notes" maxlength="240" placeholder="Recruiter name, deadline, next step…"></label></div>' +
      '<button type="submit" class="btn btn-primary">' + RH2.icon('plus') + ' Add application</button></form></div>' +
      '<div class="v2-card"><h3>Tracked applications (' + items.length + ')</h3>' +
      (items.length ? '<div class="v2-table-wrap"><table class="v2-table"><thead><tr><th>Role / company</th><th>Status</th><th>Added</th><th>Notes</th><th><span class="v2-sr">Actions</span></th></tr></thead><tbody>' +
        items.map(it => { const d = it.data || {}; const url = /^https?:\/\//i.test(d.url || '') ? d.url : ''; return '<tr><td><strong>' + esc(d.role || it.title) + '</strong><br><span class="v2-muted">' + esc(d.company || '') + '</span>' + (url ? '<br><a class="v2-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Job link ' + RH2.icon('external') + '</a>' : '') + '</td>' +
          '<td><select class="v2-status-select" data-role="app-status" data-id="' + esc(it.id) + '" aria-label="Application status">' + statuses.map(s => '<option value="' + s + '"' + ((d.status || 'Wishlist') === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></td>' +
          '<td>' + esc(RH2.fmtDate(d.addedAt || it.created_at)) + '</td><td>' + esc(d.notes || '—') + '</td>' +
          '<td><button type="button" class="v2-icon-btn v2-danger" data-act="app-del" data-id="' + esc(it.id) + '" aria-label="Delete application" title="Delete">' + RH2.icon('trash') + '</button></td></tr>'; }).join('') +
        '</tbody></table></div>' : RH2.empty('briefcase', 'No applications tracked', 'Add the roles you have applied to (or plan to apply to) and keep their status up to date.')) + '</div>';
  }

  function libraryHtml(c) {
    const letters = c.cover_letter || [], jobs = c.saved_job || [];
    return '<div class="v2-card"><h3>Saved cover letters (' + letters.length + ')</h3>' +
      (letters.length ? '<div class="v2-item-list">' + letters.map(it => '<article class="v2-item"><div class="v2-item-main"><div class="v2-item-title">' + RH2.icon('mail') + '<strong>' + esc(it.title || 'Cover letter') + '</strong></div><div class="v2-item-meta">Saved ' + esc(RH2.timeAgo(it.updated_at)) + '</div></div>' +
        '<div class="v2-item-actions"><button type="button" class="btn btn-secondary btn-sm" data-act="cl-view" data-id="' + esc(it.id) + '">Read</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-act="cl-txt" data-id="' + esc(it.id) + '">' + RH2.icon('download') + ' TXT</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-act="cl-docx" data-id="' + esc(it.id) + '">' + RH2.icon('download') + ' DOCX</button>' +
        '<button type="button" class="v2-icon-btn v2-danger" data-act="cl-del" data-id="' + esc(it.id) + '" aria-label="Delete cover letter" title="Delete">' + RH2.icon('trash') + '</button></div></article>').join('') + '</div>'
        : RH2.empty('mail', 'No saved cover letters', 'Generate a cover letter in the Cover Letter builder and save it to find it here.', '<a href="#/cover-letter" class="btn btn-secondary btn-sm">Write a cover letter</a>')) + '</div>' +
      '<div class="v2-card"><h3>Saved jobs (' + jobs.length + ')</h3>' +
      (jobs.length ? '<div class="v2-item-list">' + jobs.map(it => { const d = it.data || {}; return '<article class="v2-item"><div class="v2-item-main"><div class="v2-item-title">' + RH2.icon('briefcase') + '<strong>' + esc(d.title || it.title) + '</strong></div><div class="v2-item-meta">' + esc([d.company, d.location, d.source].filter(Boolean).join(' · ')) + ' · saved ' + esc(RH2.timeAgo(it.updated_at)) + '</div></div>' +
        '<div class="v2-item-actions">' + (d.url ? '<a class="btn btn-primary btn-sm" href="' + esc(d.url) + '" target="_blank" rel="noopener noreferrer">Apply ' + RH2.icon('external') + '</a>' : '') +
        '<button type="button" class="v2-icon-btn v2-danger" data-act="job-del" data-id="' + esc(it.id) + '" aria-label="Remove saved job" title="Remove">' + RH2.icon('trash') + '</button></div></article>'; }).join('') + '</div>'
        : RH2.empty('briefcase', 'No bookmarked jobs', 'Bookmark real, live listings from the Jobs & Internships portal and they will be saved here.', '<a href="#/jobs" class="btn btn-secondary btn-sm">Browse jobs</a>')) + '</div>';
  }

  function progressHtml(c) {
    const ints = c.interview || [], skills = c.skill_progress || [];
    return '<div class="v2-card"><h3>Interview practice progress</h3>' +
      (ints.length ? ints.map(it => {
        const d = it.data || {}; const sessions = d.sessions || [];
        const avg = sessions.length ? Math.round(sessions.reduce((a, s) => a + (s.score || 0), 0) / sessions.length) : 0;
        const best = sessions.reduce((m, s) => Math.max(m, s.score || 0), 0);
        return '<article class="v2-item"><div class="v2-item-main"><div class="v2-item-title">' + RH2.icon('mic') + '<strong>' + esc(d.roleName || it.title) + '</strong>' + (sessions.length ? RH2.pill(avg + '/100 average', avg >= 70 ? 'good' : avg >= 50 ? 'ok' : 'warn') : '') + '</div>' +
          '<div class="v2-item-meta">' + sessions.length + ' answer' + (sessions.length === 1 ? '' : 's') + ' scored · best ' + best + '/100 · last practised ' + esc(RH2.timeAgo(it.updated_at)) + '</div>' +
          (sessions.length ? RH2.barRow('Average score', avg) + '<details class="v2-versions"><summary>Recent answers</summary><ul>' + sessions.slice(-6).reverse().map(s => '<li><span>' + esc(s.question) + ' — <strong>' + esc(String(s.score)) + '/100</strong> (' + esc(s.level) + ')</span></li>').join('') + '</ul></details>' : '') +
          '</div><div class="v2-item-actions"><a class="btn btn-secondary btn-sm" href="#/interview">Practise</a><button type="button" class="v2-icon-btn v2-danger" data-act="interview-del" data-id="' + esc(it.id) + '" aria-label="Delete interview progress" title="Delete">' + RH2.icon('trash') + '</button></div></article>';
      }).join('') : RH2.empty('mic', 'No interview practice yet', 'Answer mock interview questions for your target role and your scores will be tracked here.', '<a href="#/interview" class="btn btn-secondary btn-sm">Start practising</a>')) + '</div>' +
      '<div class="v2-card"><h3>Skill roadmap progress</h3>' +
      (skills.length ? skills.map(it => { const d = it.data || {}; const done = d.completed || []; const adj = d.adjustedPercent != null ? d.adjustedPercent : (d.matchPercent || 0);
        return '<article class="v2-item"><div class="v2-item-main"><div class="v2-item-title">' + RH2.icon('trending') + '<strong>' + esc(d.roleName || it.title) + '</strong>' + RH2.pill(adj + '% ready', adj >= 70 ? 'good' : adj >= 40 ? 'ok' : 'warn') + '</div>' +
          '<div class="v2-item-meta">' + done.length + ' skill' + (done.length === 1 ? '' : 's') + ' marked as learned · updated ' + esc(RH2.timeAgo(it.updated_at)) + '</div>' + RH2.barRow('Readiness estimate', adj) +
          (done.length ? '<div class="v2-chips">' + done.slice(0, 16).map(s => RH2.pill(s, 'good')).join('') + '</div>' : '') +
          '</div><div class="v2-item-actions"><a class="btn btn-secondary btn-sm" href="#/skills">Open roadmap</a><button type="button" class="v2-icon-btn v2-danger" data-act="skill-del" data-id="' + esc(it.id) + '" aria-label="Delete skill progress" title="Delete">' + RH2.icon('trash') + '</button></div></article>';
      }).join('') : RH2.empty('trending', 'No skill roadmap saved', 'Run the Skill Gap Analyzer for a target role and mark skills as you learn them — progress is saved here when you are signed in.', '<a href="#/skills" class="btn btn-secondary btn-sm">Analyze skill gaps</a>')) + '</div>';
  }

  function shellHtml(user, c) {
    const s = computeStats(c);
    const p = (c.profile && c.profile.data) || {};
    const tabs = { overview: () => overviewHtml(c, s), resumes: () => resumesHtml(c), applications: () => appsHtml(c), library: () => libraryHtml(c), progress: () => progressHtml(c) };
    return '<div class="container v2-section v2-dash">' +
      '<div class="v2-dash-head"><div><span class="v2-eyebrow">My Dashboard</span><h1>' + esc((user.fullName || user.email.split('@')[0]) + '’s career workspace') + '</h1>' +
      '<p class="v2-lead">' + esc(user.email) + ' · ' + (RH2.auth.isRemote() ? RH2.pill('Cloud sync · Supabase', 'good') : RH2.pill('Local browser workspace', 'info')) + '</p>' +
      '<p class="v2-fine">' + (RH2.auth.isRemote() ? 'Your workspace is stored in your configured Supabase project and protected by Row Level Security.' : 'This workspace is stored only in this browser on this device — sign in from the same browser to see it. It is not synced to a server.') + '</p></div>' +
      '<div class="v2-dash-head-actions"><a class="btn btn-secondary btn-sm" href="#editor">Open Resume Builder</a><button type="button" class="btn btn-secondary btn-sm" data-act="signout">' + RH2.icon('logout') + ' Sign out</button></div></div>' +
      '<div class="v2-card v2-profile-card"><h3>Career profile</h3><form class="v2-form" data-form="profile">' +
        '<div class="v2-grid v2-grid-4"><label class="v2-field"><span>Full name</span><input name="fullName" maxlength="80" value="' + esc(user.fullName || p.fullName || '') + '" placeholder="Your name"></label>' +
        '<label class="v2-field"><span>Headline</span><input name="headline" maxlength="100" value="' + esc(p.headline || '') + '" placeholder="e.g. Frontend Developer"></label>' +
        '<label class="v2-field"><span>Target role</span><input name="targetRole" maxlength="100" value="' + esc(p.targetRole || '') + '" placeholder="e.g. Full Stack Developer"></label>' +
        '<label class="v2-field"><span>Location</span><input name="location" maxlength="80" value="' + esc(p.location || '') + '" placeholder="e.g. Bengaluru, India"></label></div>' +
        '<button type="submit" class="btn btn-secondary btn-sm">Save profile</button></form></div>' +
      tabsHtml({ resumes: s.resumes, apps: s.apps }) +
      '<div class="v2-tab-panel" role="tabpanel">' + (tabs[state.tab] || tabs.overview)() + '</div>' +
      '</div>';
  }

  function render(view) {
    const user = RH2.auth.currentUser();
    if (!user) { view.innerHTML = '<div class="container v2-section">' + authPanelHtml() + '</div>'; return; }
    if (!state.cache) { view.innerHTML = '<div class="container v2-section">' + RH2.loading('Loading your workspace…') + '</div>'; return; }
    view.innerHTML = shellHtml(user, state.cache);
  }

  async function loadAll(view) {
    const user = RH2.auth.currentUser();
    if (!user) { state.cache = null; render(view); return; }
    state.cache = null; render(view);
    const kinds = ['resume', 'cover_letter', 'saved_job', 'application', 'interview', 'skill_progress'];
    const results = await Promise.all(kinds.map(k => RH2.db.list(k)));
    const profile = await RH2.db.get('profile');
    const cache = { profile: profile };
    let err = '';
    results.forEach((r, i) => { cache[kinds[i]] = r.items || []; if (!r.ok) err = r.error || 'Could not load workspace.'; });
    state.cache = cache;
    state.error = err;
    if (err) RH2.toast(err, 'error');
    render(view);
  }

  function findItem(kind, id) { return ((state.cache && state.cache[kind]) || []).filter(x => x.id === id)[0] || null; }
  function goTab(t) { state.tab = t; const v = document.getElementById('v2-app') && RH2.qs('.v2-view[data-view="dashboard"]'); if (v) render(v); }

  async function handleClick(e, view) {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const act = btn.dataset.act, id = btn.dataset.id;
    if (act === 'auth-tab') { state.authTab = btn.dataset.auth; state.authError = ''; state.authInfo = ''; render(view); return; }
    if (act === 'tab') { state.tab = btn.dataset.tab; render(view); return; }
    if (act === 'signout') { await RH2.auth.signOut(); state.cache = null; state.tab = 'overview'; state.authTab = 'signin'; state.authError = ''; state.authInfo = ''; render(view); RH2.toast('Signed out.', 'info'); return; }
    const user = RH2.auth.currentUser(); if (!user) return;

    if (act === 'resume-save') {
      if (!RH2.builder.hasContent()) { RH2.toast('Your Resume Builder is empty. Fill in some details first, then save it here.', 'warn'); return; }
      const titleEl = view.querySelector('#dash-resume-title');
      const st = RH2.builder.state() || {};
      const title = (titleEl && titleEl.value.trim()) || [st.fullName, st.jobTitle, RH2.fmtDate(Date.now())].filter(Boolean).join(' — ').slice(0, 120) || 'My resume';
      const snap = clone(st);
      const res = await RH2.db.save('resume', { title: title, data: { state: snap, versions: [{ id: RH2.uid('v'), at: Date.now(), label: 'Saved ' + RH2.fmtDate(Date.now()), state: snap }] } });
      if (!res.ok) { RH2.toast(res.error || 'Could not save.', 'error'); return; }
      RH2.toast('Saved “' + title + '” to your workspace.', 'success'); await loadAll(view); return;
    }
    if (act === 'resume-version') {
      const it = findItem('resume', id); if (!it) return;
      if (!RH2.builder.hasContent()) { RH2.toast('Your Resume Builder is empty — nothing to save as a new version.', 'warn'); return; }
      const snap = clone(RH2.builder.state() || {});
      const versions = (Array.isArray(it.data.versions) ? it.data.versions : []).slice(-11);
      versions.push({ id: RH2.uid('v'), at: Date.now(), label: 'Revision ' + (versions.length + 1) + ' · ' + RH2.fmtDate(Date.now()), state: snap });
      const res = await RH2.db.save('resume', { id: it.id, title: it.title, data: Object.assign({}, it.data, { state: snap, versions: versions }) });
      if (!res.ok) { RH2.toast(res.error || 'Could not save version.', 'error'); return; }
      RH2.toast('New version saved to “' + it.title + '”.', 'success'); await loadAll(view); return;
    }
    if (act === 'resume-load' || act === 'resume-restore') {
      const it = findItem('resume', id); if (!it) return;
      let snap = it.data && it.data.state;
      if (act === 'resume-restore') { const v = (it.data.versions || []).filter(x => x.id === btn.dataset.vid)[0]; if (!v) { RH2.toast('Version not found.', 'error'); return; } snap = v.state; }
      if (!snap) { RH2.toast('This saved resume has no content.', 'error'); return; }
      const ok = RH2.builder.setState(clone(snap));
      if (!ok) { RH2.toast('Could not load it into the builder.', 'error'); return; }
      RH2.toast(act === 'resume-restore' ? 'Restored that version into the Resume Builder.' : 'Loaded “' + it.title + '” into the Resume Builder.', 'success');
      RH2.builder.openEditor(); return;
    }
    if (act === 'resume-del') { if (!window.confirm('Delete this saved resume and its version history?')) return; const r = await RH2.db.remove('resume', id); if (!r.ok) RH2.toast(r.error || 'Could not delete.', 'error'); else { RH2.toast('Resume deleted.', 'info'); await loadAll(view); } return; }
    if (act === 'app-del') { if (!window.confirm('Delete this application from your tracker?')) return; const r = await RH2.db.remove('application', id); if (!r.ok) RH2.toast(r.error || 'Could not delete.', 'error'); else { RH2.toast('Application removed.', 'info'); await loadAll(view); } return; }
    if (act === 'cl-del' || act === 'job-del' || act === 'interview-del' || act === 'skill-del') {
      const kind = act === 'cl-del' ? 'cover_letter' : act === 'job-del' ? 'saved_job' : act === 'interview-del' ? 'interview' : 'skill_progress';
      if (!window.confirm('Delete this item from your workspace?')) return;
      const r = await RH2.db.remove(kind, id); if (!r.ok) RH2.toast(r.error || 'Could not delete.', 'error'); else { RH2.toast('Removed.', 'info'); await loadAll(view); } return;
    }
    if (act === 'cl-view' || act === 'cl-txt' || act === 'cl-docx') {
      const it = findItem('cover_letter', id); if (!it) return;
      const letter = letterFromItem(it);
      if (act === 'cl-view') {
        state.letter = letter;
        RH2.openModal({ title: it.title || 'Cover letter', size: 'lg', body: '<pre class="v2-letter-preview">' + esc(letterText(letter)) + '</pre>', footer: '<button type="button" class="btn btn-secondary" data-v2-modal-close>Close</button><button type="button" class="btn btn-primary" id="dash-letter-copy">' + RH2.icon('copy') + ' Copy text</button><button type="button" class="btn btn-secondary" id="dash-letter-txt">' + RH2.icon('download') + ' Download TXT</button>', onMount: (body) => { const cp = body.parentNode.querySelector('#dash-letter-copy'); if (cp) cp.addEventListener('click', () => RH2.copy(letterText(letter))); const dl = body.parentNode.querySelector('#dash-letter-txt'); if (dl) dl.addEventListener('click', () => RH2.download(letterText(letter), RH2.safeFilename('Cover-Letter-' + (letter.signature || 'ResumeHealth')) + '.txt', 'text/plain')); } });
      } else if (act === 'cl-txt') {
        RH2.download(letterText(letter), RH2.safeFilename('Cover-Letter-' + (letter.signature || 'ResumeHealth')) + '.txt', 'text/plain');
      } else {
        try { const blob = RH2.docs.coverLetterDocx(letter); RH2.download(blob, RH2.safeFilename('Cover-Letter-' + (letter.signature || 'ResumeHealth')) + '.docx', blob.type); RH2.toast('DOCX downloaded.', 'success'); } catch (err) { RH2.toast('Could not build the DOCX file in this browser.', 'error'); }
      }
      return;
    }
  }

  async function handleSubmit(e, view) {
    const form = e.target.closest('form[data-form]'); if (!form) return;
    e.preventDefault();
    const kind = form.dataset.form;
    const fd = new FormData(form);
    if (kind === 'auth') {
      const email = String(fd.get('email') || '').trim(), password = String(fd.get('password') || ''), fullName = String(fd.get('fullName') || '').trim();
      state.authError = ''; state.authInfo = '';
      const btn = form.querySelector('button[type="submit"]'); if (btn) { btn.disabled = true; btn.textContent = state.authTab === 'signin' ? 'Signing in…' : 'Creating account…'; }
      const res = state.authTab === 'signin' ? await RH2.auth.signIn(email, password) : await RH2.auth.signUp(email, password, fullName);
      if (!res.ok) { state.authError = res.error || 'Something went wrong.'; render(view); return; }
      if (res.needsConfirm) { state.authInfo = res.message || 'Check your email to confirm your account, then sign in.'; state.authTab = 'signin'; state.authError = ''; render(view); return; }
      state.authError = ''; state.cache = null; state.tab = 'overview'; RH2.toast(state.authTab === 'signin' ? 'Signed in.' : 'Account created — welcome!', 'success'); await loadAll(view); return;
    }
    const user = RH2.auth.currentUser(); if (!user) return;
    if (kind === 'profile') {
      const fullName = String(fd.get('fullName') || '').trim();
      if (fullName) await RH2.auth.updateProfile({ fullName: fullName });
      const data = { headline: String(fd.get('headline') || '').trim(), targetRole: String(fd.get('targetRole') || '').trim(), location: String(fd.get('location') || '').trim(), fullName: fullName };
      const res = await RH2.db.save('profile', { id: state.cache && state.cache.profile ? state.cache.profile.id : undefined, title: fullName || user.email, data: data });
      if (!res.ok) { RH2.toast(res.error || 'Could not save profile.', 'error'); return; }
      RH2.toast('Profile saved.', 'success'); await loadAll(view); return;
    }
    if (kind === 'app') {
      const company = String(fd.get('company') || '').trim(), role = String(fd.get('role') || '').trim(), status = String(fd.get('status') || 'Wishlist');
      if (!company || !role) { RH2.toast('Company and role are required.', 'warn'); return; }
      const data = { company: company, role: role, status: status, url: String(fd.get('url') || '').trim(), notes: String(fd.get('notes') || '').trim(), addedAt: new Date().toISOString() };
      const res = await RH2.db.save('application', { title: role + ' — ' + company, data: data });
      if (!res.ok) { RH2.toast(res.error || 'Could not add application.', 'error'); return; }
      RH2.toast('Application added.', 'success'); await loadAll(view); return;
    }
  }

  async function handleChange(e, view) {
    const sel = e.target.closest('[data-role="app-status"]'); if (!sel) return;
    const it = findItem('application', sel.dataset.id); if (!it) return;
    const res = await RH2.db.save('application', { id: it.id, title: it.title, data: Object.assign({}, it.data, { status: sel.value }) });
    if (!res.ok) { RH2.toast(res.error || 'Could not update status.', 'error'); return; }
    RH2.toast('Status updated to ' + sel.value + '.', 'success'); await loadAll(view);
  }

  RH2.register('dashboard', {
    title: 'My Dashboard',
    show(view) {
      view.onclick = e => { handleClick(e, view).catch(err => { console.error(err); RH2.toast('Something went wrong. Please try again.', 'error'); }); };
      view.onsubmit = e => { handleSubmit(e, view).catch(err => { console.error(err); RH2.toast('Something went wrong. Please try again.', 'error'); }); };
      view.onchange = e => { handleChange(e, view).catch(err => { console.error(err); RH2.toast('Something went wrong. Please try again.', 'error'); }); };
      view.innerHTML = '<div class="container v2-section">' + RH2.loading('Checking your session…') + '</div>';
      RH2.auth.ready().then(() => loadAll(view)).catch(err => { console.error(err); view.innerHTML = '<div class="container v2-section">' + RH2.alert('error', 'Could not open the dashboard. Reload the page and try again.') + '</div>'; });
    }
  });
})();
