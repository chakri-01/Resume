/* ResumeHealth V2/V3 — Personal Career Dashboard view (#/dashboard).
   Sections: Overview · My Resumes · Recommended Opportunities · Saved Jobs · Saved Internships ·
   Application Tracker · Cover Letters · Interview & Skills · Resume Templates · Profile Settings. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;

  const STATUSES = ['Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];
  const state = {
    tab: 'overview', authTab: 'signin', cache: null, busy: false, error: '',
    authError: '', authInfo: '', letter: null,
    rec: { loading: false, error: '', data: null, sig: '', usable: null, profile: null, pref: null, jobs: [], internships: [], fetchedAt: '', stale: false }
  };

  function clone(x) { try { return JSON.parse(JSON.stringify(x)); } catch (e) { return x; } }
  function dashView() { return document.querySelector('.v2-view[data-view="dashboard"]'); }
  function normStatus(s) {
    const raw = String(s || '').trim();
    if (!raw) return 'Saved';
    if (/^wishlist$/i.test(raw)) return 'Saved';
    const hit = STATUSES.filter(x => x.toLowerCase() === raw.toLowerCase())[0];
    return hit || 'Saved';
  }
  function appStatusTone(s) {
    return s === 'Offer' ? 'good' : s === 'Interview' ? 'ok' : s === 'Rejected' ? 'bad' : s === 'Applied' ? 'info' : s === 'Assessment' ? 'warn' : '';
  }
  function safeHttp(raw) {
    const v = String(raw || '').trim();
    if (!/^https?:\/\//i.test(v)) return '';
    try { const u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; } catch (e) { return ''; }
  }
  function stripTags(s) { return String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function dateOnly(v) { const s = String(v || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
  function todayIso() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function verStatus(d) {
    const v = d && d.verification;
    if (v && typeof v === 'object' && v.status) return String(v.status).toUpperCase();
    if (typeof v === 'string') return v.toUpperCase();
    if (d && d.verificationStatus) return String(d.verificationStatus).toUpperCase();
    return '';
  }
  function verPill(st) {
    const tone = st === 'VERIFIED' ? 'good' : st === 'REJECTED' ? 'bad' : st === 'PENDING' ? 'warn' : '';
    return st ? RH2.pill(st, tone) : '';
  }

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

  /* =====================================================================
     TABS + AUTH
     ===================================================================== */
  function tabsHtml(counts) {
    const tabs = [
      ['overview', 'Overview'],
      ['resumes', 'My Resumes' + (counts.resumes ? ' (' + counts.resumes + ')' : '')],
      ['recommended', 'Recommended'],
      ['saved-jobs', 'Saved Jobs' + (counts.jobs ? ' (' + counts.jobs + ')' : '')],
      ['saved-internships', 'Saved Internships' + (counts.internships ? ' (' + counts.internships + ')' : '')],
      ['applications', 'Application Tracker' + (counts.apps ? ' (' + counts.apps + ')' : '')],
      ['letters', 'Cover Letters' + (counts.letters ? ' (' + counts.letters + ')' : '')],
      ['progress', 'Interview & Skills'],
      ['templates', 'Resume Templates'],
      ['profile', 'Profile Settings']
    ];
    return '<div class="v2-tabs v3-dash-tabs" role="tablist" aria-label="Dashboard sections">' + tabs.map(t => '<button type="button" role="tab" aria-selected="' + (state.tab === t[0]) + '" class="v2-tab' + (state.tab === t[0] ? ' is-on' : '') + '" data-act="tab" data-tab="' + t[0] + '">' + esc(t[1]) + '</button>').join('') + '</div>';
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
        '<li>Keep multiple resume versions and load any of them back into the builder</li><li>See verified jobs and internships recommended from your own resume</li><li>Bookmark jobs and internships and track every application through to offer</li><li>Keep cover letters, interview scores and skill-roadmap progress together</li>' +
      '</ul><p class="v2-fine">No account? The resume builder, AI Resume Writer, analyzer, ATS checker, matcher, cover-letter generator, interview prep, jobs and internships portals all work without signing in.</p></div></div>';
  }

  /* =====================================================================
     STATS + OVERVIEW
     ===================================================================== */
  function statCard(label, value, sub, icon) {
    return '<div class="v2-stat"><span class="v2-stat-ico">' + RH2.icon(icon) + '</span><strong>' + esc(String(value)) + '</strong><span class="v2-stat-label">' + esc(label) + '</span>' + (sub ? '<span class="v2-stat-sub">' + esc(sub) + '</span>' : '') + '</div>';
  }
  function computeStats(c) {
    const apps = c.application || [], ints = c.interview || [], skills = c.skill_progress || [];
    const sessions = ints.reduce((a, it) => a.concat((it.data && it.data.sessions) || []), []);
    const avg = sessions.length ? Math.round(sessions.reduce((a, s) => a + (s.score || 0), 0) / sessions.length) : 0;
    const skillDone = skills.reduce((a, it) => a + (((it.data && it.data.completed) || []).length), 0);
    const offers = apps.filter(a => normStatus(a.data && a.data.status) === 'Offer').length;
    return {
      apps: apps.length, offers: offers, sessions: sessions.length, avgInterview: avg, skillDone: skillDone,
      resumes: (c.resume || c.resumes || []).length, letters: (c.cover_letter || []).length,
      jobs: (c.saved_job || []).length, internships: (c.saved_internship || []).length, skills: skills.length
    };
  }

  function overviewHtml(c, s) {
    const recent = [];
    (c.resume || []).forEach(it => recent.push({ at: it.updated_at, icon: 'doc', text: 'Resume saved: ' + it.title }));
    (c.cover_letter || []).forEach(it => recent.push({ at: it.updated_at, icon: 'mail', text: 'Cover letter: ' + it.title }));
    (c.saved_job || []).forEach(it => recent.push({ at: it.updated_at, icon: 'bookmark', text: 'Saved job: ' + ((it.data && it.data.title) || it.title) }));
    (c.saved_internship || []).forEach(it => recent.push({ at: it.updated_at, icon: 'bookmark', text: 'Saved internship: ' + ((it.data && it.data.title) || it.title) }));
    (c.application || []).forEach(it => recent.push({ at: it.updated_at, icon: 'briefcase', text: 'Application: ' + it.title + ' (' + normStatus(it.data && it.data.status) + ')' }));
    (c.interview || []).forEach(it => { const last = ((it.data && it.data.sessions) || []).slice(-1)[0]; if (last) recent.push({ at: last.at, icon: 'mic', text: 'Interview answer scored ' + last.score + (it.data.roleName ? ' · ' + it.data.roleName : '') }); });
    (c.skill_progress || []).forEach(it => recent.push({ at: it.updated_at, icon: 'trending', text: 'Skill roadmap: ' + it.title }));
    recent.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
    const pipeline = STATUSES.map(st => ({ st: st, n: (c.application || []).filter(a => normStatus(a.data && a.data.status) === st).length }));
    return '<div class="v2-grid v2-grid-4 v2-stats">' +
        statCard('Saved resumes', s.resumes, 'in your workspace', 'doc') + statCard('Applications', s.apps, s.offers + ' offer' + (s.offers === 1 ? '' : 's'), 'briefcase') +
        statCard('Interview answers', s.sessions, s.sessions ? 'avg score ' + s.avgInterview + '/100' : 'not practised yet', 'mic') + statCard('Skills completed', s.skillDone, s.skills ? s.skills + ' roadmap' + (s.skills === 1 ? '' : 's') : 'no roadmap yet', 'trending') +
      '</div>' +
      '<div class="v3-dash-quick" aria-label="Saved items at a glance">' +
        '<button type="button" class="v3-dq" data-act="tab" data-tab="saved-jobs"><strong>' + s.jobs + '</strong><span>Saved jobs</span></button>' +
        '<button type="button" class="v3-dq" data-act="tab" data-tab="saved-internships"><strong>' + s.internships + '</strong><span>Saved internships</span></button>' +
        '<button type="button" class="v3-dq" data-act="tab" data-tab="letters"><strong>' + s.letters + '</strong><span>Cover letters</span></button>' +
        '<button type="button" class="v3-dq" data-act="tab" data-tab="recommended"><strong>' + (state.rec.data ? (state.rec.shownJobs || 0) + (state.rec.shownInternships || 0) : '—') + '</strong><span>Recommended matches</span></button>' +
      '</div>' +
      '<div class="v2-grid v2-grid-2 v2-dash-cols">' +
        '<div class="v2-card"><h3>Application pipeline</h3><div class="v2-pipeline is-6">' + pipeline.map(p => '<div class="v2-pipe"><strong>' + p.n + '</strong><span>' + RH2.pill(p.st, appStatusTone(p.st)) + '</span></div>').join('') + '</div>' +
          '<p class="v2-fine">Add and update applications in the Application Tracker. Statuses are yours to keep accurate — Saved, Applied, Assessment, Interview, Offer, Rejected.</p>' +
          '<div class="v2-row"><button type="button" class="btn btn-primary btn-sm" data-act="tab" data-tab="applications">Open Application Tracker</button><button type="button" class="btn btn-secondary btn-sm" data-act="tab" data-tab="recommended">See recommended roles</button></div></div>' +
        '<div class="v2-card"><h3>Recent activity</h3>' + (recent.length ? '<ul class="v2-timeline">' + recent.slice(0, 7).map(r => '<li><span class="v2-tl-ico">' + RH2.icon(r.icon) + '</span><div><span>' + esc(r.text) + '</span><small>' + esc(r.at ? RH2.timeAgo(r.at) : '') + '</small></div></li>').join('') + '</ul>' : '<p class="v2-muted">Nothing saved yet. Save a resume, bookmark a job or internship, track an application or practise an interview and it will show up here.</p>') + '</div>' +
      '</div>';
  }

  /* =====================================================================
     MY RESUMES
     ===================================================================== */
  function resumesHtml(c) {
    const items = c.resume || [];
    const profile = (c.profile && c.profile.data) || {};
    const suggested = profile.targetRole || '';
    return '<div class="v2-card"><div class="v2-card-head"><div><h3>My resumes</h3><p class="v2-muted">Save snapshots from the Resume Builder, keep version history and reload any version back into the editor. Downloads are always free — no feedback or sign-up needed.</p></div></div>' +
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

  /* =====================================================================
     SAVED JOBS / SAVED INTERNSHIPS
     ===================================================================== */
  function savedMeta(d) {
    const parts = [];
    if (d.company) parts.push(d.company);
    if (d.location) parts.push(d.location);
    if (d.jobType || d.employmentType) parts.push(d.jobType || d.employmentType);
    if (d.salary) parts.push(d.salary);
    if (d.stipend) parts.push('Stipend: ' + d.stipend);
    if (d.sourceName || d.source) parts.push('Source: ' + (d.sourceName || d.source));
    if (d.deadline) parts.push('Deadline: ' + d.deadline);
    return parts.join(' · ');
  }

  function savedListHtml(c, kind) {
    const isIntern = kind === 'saved_internship';
    const items = c[kind] || [];
    const label = isIntern ? 'internships' : 'jobs';
    const title = isIntern ? 'Saved internships' : 'Saved jobs';
    return '<div class="v2-card"><h3>' + title + ' (' + items.length + ')</h3>' +
      '<p class="v2-muted">' + (isIntern ? 'Verified internships you bookmarked from the Internships portal. Always confirm details and apply on the official website.' : 'Verified jobs you bookmarked from the Jobs portal. Always confirm details and apply on the official website.') + '</p>' +
      (items.length ? '<div class="v2-item-list">' + items.map(it => {
        const d = it.data || {};
        const url = safeHttp(d.url);
        const st = verStatus(d);
        const meta = savedMeta(d);
        const desc = stripTags(d.description || '');
        return '<article class="v2-item v3-saved-item"><div class="v2-item-main"><div class="v2-item-title">' + RH2.icon(isIntern ? 'star' : 'briefcase') + '<strong>' + esc(d.title || it.title || 'Untitled role') + '</strong>' + verPill(st) + '</div>' +
          '<div class="v2-item-meta">' + esc(meta) + (meta ? ' · ' : '') + 'saved ' + esc(RH2.timeAgo(it.updated_at)) + '</div>' +
          (desc ? '<details class="v2-versions v3-saved-desc"><summary>Role summary</summary><p>' + esc(desc.slice(0, 900)) + (desc.length > 900 ? '…' : '') + '</p></details>' : '') +
          '</div><div class="v2-item-actions">' +
          (url ? '<a class="btn btn-primary btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow">Apply on official website ' + RH2.icon('external') + '</a>' : '') +
          (desc ? '<button type="button" class="btn btn-secondary btn-sm" data-act="prep-job" data-kind="' + kind + '" data-id="' + esc(it.id) + '">Tailor resume</button>' : '') +
          '<button type="button" class="v2-icon-btn v2-danger" data-act="saved-del" data-kind="' + kind + '" data-id="' + esc(it.id) + '" aria-label="Remove saved ' + (isIntern ? 'internship' : 'job') + '" title="Remove">' + RH2.icon('trash') + '</button></div></article>';
      }).join('') + '</div>'
        : RH2.empty(isIntern ? 'star' : 'briefcase', isIntern ? 'No saved internships yet' : 'No saved jobs yet',
            isIntern ? 'Bookmark verified internships from the Internships portal and they will be saved here.' : 'Bookmark verified jobs from the Jobs portal and they will be saved here.',
            '<a href="#/' + (isIntern ? 'internships' : 'jobs') + '" class="btn btn-secondary btn-sm">Browse ' + label + '</a>')) +
      '</div>';
  }

  /* =====================================================================
     COVER LETTERS
     ===================================================================== */
  function lettersHtml(c) {
    const letters = c.cover_letter || [];
    return '<div class="v2-card"><h3>Saved cover letters (' + letters.length + ')</h3>' +
      (letters.length ? '<div class="v2-item-list">' + letters.map(it => '<article class="v2-item"><div class="v2-item-main"><div class="v2-item-title">' + RH2.icon('mail') + '<strong>' + esc(it.title || 'Cover letter') + '</strong></div><div class="v2-item-meta">Saved ' + esc(RH2.timeAgo(it.updated_at)) + '</div></div>' +
        '<div class="v2-item-actions"><button type="button" class="btn btn-secondary btn-sm" data-act="cl-view" data-id="' + esc(it.id) + '">Read</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-act="cl-txt" data-id="' + esc(it.id) + '">' + RH2.icon('download') + ' TXT</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-act="cl-docx" data-id="' + esc(it.id) + '">' + RH2.icon('download') + ' DOCX</button>' +
        '<button type="button" class="v2-icon-btn v2-danger" data-act="cl-del" data-id="' + esc(it.id) + '" aria-label="Delete cover letter" title="Delete">' + RH2.icon('trash') + '</button></div></article>').join('') + '</div>'
        : RH2.empty('mail', 'No saved cover letters', 'Generate a cover letter in the Cover Letter builder and save it to find it here.', '<a href="#/cover-letter" class="btn btn-secondary btn-sm">Write a cover letter</a>')) + '</div>';
  }

  /* =====================================================================
     APPLICATION TRACKER
     ===================================================================== */
  function statusOptions(selected) {
    return STATUSES.map(s => '<option value="' + s + '"' + (selected === s ? ' selected' : '') + '>' + s + '</option>').join('');
  }
  function statusTone(s) { return s === 'Offer' ? 'good' : s === 'Rejected' ? 'bad' : s === 'Saved' ? 'info' : s === 'Applied' ? 'info' : s === 'Assessment' ? 'warn' : s === 'Interview' ? 'ok' : ''; }

  function appsHtml(c) {
    const items = c.application || [];
    const today = todayIso();
    return '<div class="v2-card"><h3>Add an application</h3><form class="v2-form v2-app-form" data-form="app">' +
      '<div class="v2-grid v2-grid-3"><label class="v2-field"><span>Company *</span><input name="company" required maxlength="80" placeholder="e.g. Acme Corp"></label>' +
      '<label class="v2-field"><span>Role *</span><input name="role" required maxlength="90" placeholder="e.g. Frontend Developer"></label>' +
      '<label class="v2-field"><span>Status</span><select name="status">' + statusOptions('Saved') + '</select></label></div>' +
      '<div class="v2-grid v2-grid-2"><label class="v2-field"><span>Job link (optional)</span><input name="url" type="url" maxlength="500" placeholder="https://…"></label>' +
      '<label class="v2-field"><span>Notes (optional)</span><input name="notes" maxlength="240" placeholder="Recruiter name, referral, next step…"></label></div>' +
      '<div class="v2-grid v2-grid-2"><label class="v2-field"><span>Applied date (optional)</span><input name="appliedDate" type="date" max="' + today + '"></label>' +
      '<label class="v2-field"><span>Deadline / follow-up date (optional)</span><input name="deadline" type="date"></label></div>' +
      '<button type="submit" class="btn btn-primary">' + RH2.icon('plus') + ' Add application</button></form></div>' +
      '<div class="v2-card"><h3>Tracked applications (' + items.length + ')</h3>' +
      '<p class="v2-muted">Statuses: Saved → Applied → Assessment → Interview → Offer (or Rejected). Keep notes, application dates and deadlines up to date; change the status right in the table or edit an entry for full details.</p>' +
      (items.length ? '<div class="v2-table-wrap"><table class="v2-table"><thead><tr><th>Role / company</th><th>Status</th><th>Dates</th><th>Notes</th><th><span class="v2-sr">Actions</span></th></tr></thead><tbody>' +
        items.map(it => {
          const d = it.data || {}; const st = normStatus(d.status); const url = safeHttp(d.url);
          const deadline = dateOnly(d.deadline); const applied = dateOnly(d.appliedDate);
          const overdue = deadline && deadline < today && st !== 'Offer' && st !== 'Rejected';
          return '<tr><td><strong>' + esc(d.role || it.title) + '</strong><br><span class="v2-muted">' + esc(d.company || '') + '</span> ' + (st ? RH2.pill(st, statusTone(st)) : '') + (url ? '<br><a class="v2-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow">Job link ' + RH2.icon('external') + '</a>' : '') + '</td>' +
            '<td><select class="v2-status-select" data-role="app-status" data-id="' + esc(it.id) + '" aria-label="Application status">' + statusOptions(st) + '</select></td>' +
            '<td class="v3-app-dates"><span>Added ' + esc(RH2.fmtDate(d.addedAt || it.created_at)) + '</span>' + (applied ? '<br><span>Applied ' + esc(applied) + '</span>' : '') + (deadline ? '<br><span' + (overdue ? ' class="v3-app-overdue"' : '') + '>Deadline ' + esc(deadline) + (overdue ? ' · passed' : '') + '</span>' : '') + '</td>' +
            '<td>' + esc(d.notes || '—') + '</td>' +
            '<td class="v3-app-actions"><button type="button" class="v2-icon-btn" data-act="app-edit" data-id="' + esc(it.id) + '" aria-label="Edit application" title="Edit">' + RH2.icon('edit') + '</button><button type="button" class="v2-icon-btn v2-danger" data-act="app-del" data-id="' + esc(it.id) + '" aria-label="Delete application" title="Delete">' + RH2.icon('trash') + '</button></td></tr>';
        }).join('') +
        '</tbody></table></div>' : RH2.empty('briefcase', 'No applications tracked', 'Add the roles you have applied to (or plan to apply to) and keep their status, notes, dates and deadlines up to date.')) + '</div>';
  }

  function appEditModal(it, view) {
    const d = it.data || {};
    const st = normStatus(d.status);
    const body = '<form class="v2-form v3-app-edit-form" data-form="app-edit" data-id="' + esc(it.id) + '">' +
      '<div class="v2-grid v2-grid-2"><label class="v2-field"><span>Company *</span><input name="company" required maxlength="80" value="' + esc(d.company || '') + '"></label>' +
      '<label class="v2-field"><span>Role *</span><input name="role" required maxlength="90" value="' + esc(d.role || '') + '"></label></div>' +
      '<div class="v2-grid v2-grid-3"><label class="v2-field"><span>Status</span><select name="status">' + statusOptions(st) + '</select></label>' +
      '<label class="v2-field"><span>Applied date</span><input name="appliedDate" type="date" value="' + esc(dateOnly(d.appliedDate)) + '"></label>' +
      '<label class="v2-field"><span>Deadline</span><input name="deadline" type="date" value="' + esc(dateOnly(d.deadline)) + '"></label></div>' +
      '<label class="v2-field"><span>Job link</span><input name="url" type="url" maxlength="500" placeholder="https://…" value="' + esc(d.url || '') + '"></label>' +
      '<label class="v2-field"><span>Notes</span><textarea name="notes" rows="3" maxlength="240">' + esc(d.notes || '') + '</textarea></label>' +
      '<div class="v2-row"><button type="submit" class="btn btn-primary">Save changes</button></div></form>' +
      '<p class="v2-fine">Added ' + esc(RH2.fmtDate(d.addedAt || it.created_at)) + '.</p>';
    RH2.openModal({
      title: 'Edit application', size: 'lg', body: body,
      onMount: function (bodyEl, close, root) {
        const form = root.querySelector('form[data-form="app-edit"]');
        if (!form) return;
        form.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const company = String(fd.get('company') || '').trim(), role = String(fd.get('role') || '').trim();
          if (!company || !role) { RH2.toast('Company and role are required.', 'warn'); return; }
          const url = String(fd.get('url') || '').trim();
          if (url && !safeHttp(url)) { RH2.toast('Job link must start with http:// or https://.', 'warn'); return; }
          const next = Object.assign({}, d, {
            company: company, role: role, status: normStatus(fd.get('status')),
            url: url, notes: String(fd.get('notes') || '').trim(),
            appliedDate: dateOnly(fd.get('appliedDate')), deadline: dateOnly(fd.get('deadline'))
          });
          const btn = form.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
          const res = await RH2.db.save('application', { id: it.id, title: role + ' — ' + company, data: next });
          if (!res.ok) { if (btn) btn.disabled = false; RH2.toast(res.error || 'Could not update application.', 'error'); return; }
          close();
          RH2.toast('Application updated.', 'success');
          await loadAll(view);
        });
      }
    });
  }

  /* =====================================================================
     INTERVIEW & SKILLS
     ===================================================================== */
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

  /* =====================================================================
     RESUME TEMPLATES TAB
     ===================================================================== */
  function templatesHtml() {
    const cards = [
      { icon: 'doc', title: '20 free designs', text: 'Ten fresher layouts (projects, internships and hackathons first) and ten experienced layouts (impact and results first) — all free to use and download.' },
      { icon: 'layout', title: '6 premium designs', text: 'Executive, consultant, data and academic layouts in the Template Marketplace. Premium designs unlock only after a verified payment; nothing is faked.' },
      { icon: 'edit', title: 'Your content, any design', text: 'Switch designs at any time — your text, photo, languages, custom sections, section order, font and accent colour stay exactly where they are.' }
    ];
    return '<div class="v2-card"><h3>Resume templates &amp; designs</h3>' +
      '<p class="v2-muted">Browse the full Template Marketplace to preview every design with your own content, or jump straight into the builder. Every free design supports Word (.docx), PDF (print), HTML and text export with no sign-up.</p>' +
      '<div class="v2-grid v2-grid-3 v3-tpl-links">' + cards.map(c => '<a class="v3-tpl-link" href="#/templates"><span class="v3-tool-icon">' + RH2.icon(c.icon) + '</span><h4>' + esc(c.title) + '</h4><p>' + esc(c.text) + '</p></a>').join('') + '</div>' +
      '<div class="v2-row"><a class="btn btn-primary" href="#/templates">Open Template Marketplace</a><a class="btn btn-secondary" href="#editor">Open Resume Builder</a></div></div>';
  }

  /* =====================================================================
     PROFILE SETTINGS
     ===================================================================== */
  function profileCardHtml(user, c) {
    const p = (c.profile && c.profile.data) || {};
    return '<div class="v2-card v2-profile-card"><h3>Career profile</h3>' +
      '<p class="v2-muted">Your target role and location guide the Recommended Opportunities tab. Recommendations only use skills that actually appear in your resume.</p>' +
      '<form class="v2-form" data-form="profile">' +
      '<div class="v2-grid v2-grid-4"><label class="v2-field"><span>Full name</span><input name="fullName" maxlength="80" value="' + esc(user.fullName || p.fullName || '') + '" placeholder="Your name"></label>' +
      '<label class="v2-field"><span>Headline</span><input name="headline" maxlength="100" value="' + esc(p.headline || '') + '" placeholder="e.g. Frontend Developer"></label>' +
      '<label class="v2-field"><span>Target role</span><input name="targetRole" maxlength="100" value="' + esc(p.targetRole || '') + '" placeholder="e.g. Full Stack Developer"></label>' +
      '<label class="v2-field"><span>Preferred location</span><input name="location" maxlength="80" value="' + esc(p.location || '') + '" placeholder="e.g. Bengaluru, India"></label></div>' +
      '<button type="submit" class="btn btn-secondary btn-sm">Save profile</button></form></div>';
  }
  function profileTabHtml(user, c) {
    return profileCardHtml(user, c) +
      '<div class="v2-card"><h3>Privacy &amp; workspace</h3><ul class="v2-check-list">' +
        '<li><strong>Resume content</strong> lives in this browser (autosave) unless you save a snapshot here. Files you download are generated on your device.</li>' +
        '<li><strong>Workspace items</strong> (resumes, saved jobs, saved internships, applications, cover letters, progress) are stored ' + (RH2.auth.isRemote() ? 'in your private Supabase workspace, protected by Row Level Security.' : 'only in this browser on this device — no server account exists in local mode.') + '</li>' +
        '<li><strong>Feedback</strong> is optional and never required to download anything. Only the rating, note and optional name are sent to the owner\'s inbox.</li>' +
        '<li><strong>AI tools</strong> run a local browser engine by default. If the owner configures a server-side AI provider, requests go to our server proxy — API keys are never sent to your browser.</li>' +
      '</ul><div class="v2-row"><a class="btn btn-secondary btn-sm" href="privacy.html">Privacy Policy</a><a class="btn btn-secondary btn-sm" href="terms.html">Terms of Use</a></div>' +
      '<p class="v2-fine">Signed in as ' + esc(user.email) + '.</p></div>';
  }

  /* =====================================================================
     RECOMMENDED OPPORTUNITIES (resume ↔ verified listings, computed locally)
     ===================================================================== */
  const STOP = { the: 1, and: 1, for: 1, with: 1, job: 1, role: 1, remote: 1, full: 1, time: 1, part: 1, from: 1, that: 1, this: 1, your: 1, our: 1, are: 1, you: 1, will: 1, team: 1, work: 1, hiring: 1, position: 1, about: 1, into: 1, have: 1, has: 1, experience: 1, years: 1 };
  function tokens(s) {
    const seen = {};
    return String(s || '').toLowerCase().replace(/[^a-z0-9+#. ]/g, ' ').split(/\s+/).filter(w => {
      if (w.length < 3 || STOP[w]) return false;
      const k = w.replace(/\./g, '');
      if (!k || seen[k]) return false; seen[k] = true; return true;
    });
  }
  function itemSkills(item) {
    const E = RH2.engine || {};
    const out = [], seen = {};
    const push = s => { const k = String(s || '').trim(); if (!k) return; const lk = k.toLowerCase(); if (seen[lk]) return; seen[lk] = true; out.push(k); };
    (Array.isArray(item.skills) ? item.skills : []).forEach(push);
    const text = [item.title, item.category, Array.isArray(item.tags) ? item.tags.join(' ') : item.tags, stripTags(item.description)].join(' ');
    if (typeof E.detectSkills === 'function') { try { E.detectSkills(text).forEach(push); } catch (e) { /* ignore */ } }
    return out.slice(0, 24);
  }
  function prefs(c) {
    const p = (c && c.profile && c.profile.data) || {};
    return { targetRole: String(p.targetRole || '').trim(), location: String(p.location || '').trim(), headline: String(p.headline || '').trim() };
  }
  function rankItems(items, kind, profile, pref) {
    const mySet = {};
    const add = s => { const k = String(s || '').toLowerCase().trim(); if (k) mySet[k] = true; };
    (profile.skills || []).forEach(add); (profile.explicitSkills || []).forEach(add);
    const rawText = String(profile.rawText || '').toLowerCase();
    const target = String(pref.targetRole || (profile.header && profile.header.jobTitle) || '').toLowerCase();
    const targetTokens = tokens(target);
    const out = [];
    (items || []).forEach(item => {
      if (!item || !item.id) return;
      const req = itemSkills(item);
      const matched = [], missing = [];
      req.forEach(s => { if (mySet[String(s).toLowerCase()]) matched.push(s); else missing.push(s); });
      const tTokens = tokens(String(item.title || ''));
      const titleHits = tTokens.filter(t => rawText.indexOf(t) >= 0);
      const targetHits = targetTokens.length ? tTokens.filter(t => targetTokens.indexOf(t) >= 0) : [];
      const skillRatio = req.length ? matched.length / req.length : 0;
      const titleRatio = tTokens.length ? Math.min(1, (titleHits.length + targetHits.length * 0.5) / tTokens.length) : 0;
      let score = req.length ? Math.round(100 * (0.78 * skillRatio + 0.22 * titleRatio)) : Math.round(100 * 0.55 * titleRatio);
      if (targetHits.length) score = Math.min(100, score + Math.min(10, targetHits.length * 4));
      const prefLoc = String(pref.location || '').toLowerCase();
      const locOk = Boolean(prefLoc && item.location && prefLoc.split(/[,\s]+/).some(w => w.length > 2 && w !== 'india' && String(item.location).toLowerCase().indexOf(w) >= 0));
      if (locOk) score = Math.min(100, score + 3);
      const parts = [];
      if (req.length) parts.push('Your resume shows ' + matched.length + ' of ' + req.length + ' skills named in this listing' + (matched.length ? ' (' + matched.slice(0, 6).join(', ') + ')' : '') + '.');
      else parts.push('This listing does not name specific skills, so the match looks only at whether its title words appear in your resume.');
      if (missing.length) parts.push('Not found in your resume: ' + missing.slice(0, 6).join(', ') + (missing.length > 6 ? ' and ' + (missing.length - 6) + ' more' : '') + ' — only add these if you genuinely have them.');
      if (titleHits.length) parts.push('Title words already in your resume: ' + titleHits.slice(0, 4).join(', ') + '.');
      if (targetHits.length) parts.push('Aligns with your target role "' + (pref.targetRole || (profile.header && profile.header.jobTitle) || '') + '".');
      if (locOk) parts.push('Location overlaps your preferred location (' + pref.location + ').');
      out.push({ item: item, kind: kind, score: Math.max(0, Math.min(100, score)), matched: matched, missing: missing, titleHits: titleHits, targetHits: targetHits, why: parts.join(' ') });
    });
    out.sort((a, b) => b.score - a.score || (Date.parse(b.item.publishedAt || 0) || 0) - (Date.parse(a.item.publishedAt || 0) || 0));
    return out;
  }
  function profileSig(profile, pref) {
    return [(profile.skills || []).join(','), (profile.explicitSkills || []).join(','), (profile.header && profile.header.jobTitle) || '', pref.targetRole || '', pref.location || '', String((profile.rawText || '').length)].join('|');
  }

  function recCard(m) {
    const it = m.item; const url = safeHttp(it.url);
    const st = verStatus(it);
    const meta = [it.company, it.location, it.workMode || it.jobType || it.employmentType, it.salary || (it.stipend ? 'Stipend: ' + it.stipend : '')].filter(Boolean).join(' · ');
    const posted = it.publishedAt ? 'Posted ' + RH2.fmtDate(it.publishedAt) : '';
    const matchedHtml = m.matched.length ? m.matched.slice(0, 12).map(s => RH2.pill(s, 'good')).join('') : '<span class="v2-muted">None of the listed skills were found in your resume.</span>';
    const missingHtml = m.missing.length ? m.missing.slice(0, 12).map(s => RH2.pill(s, 'warn')).join('') : '<span class="v2-muted">No skills named in the listing are missing from your resume.</span>';
    return '<article class="v3-rec-card">' +
      '<div class="v3-rec-head"><div class="v3-rec-title"><h4>' + esc(it.title || 'Untitled role') + '</h4><p>' + esc(meta || 'Details on the official listing') + '</p></div>' +
        '<div class="v3-rec-score" aria-label="Match ' + m.score + ' percent"><strong>' + m.score + '%</strong><span>match</span></div></div>' +
      '<div class="v3-rec-meta">' + verPill(st) + '<span>Source: ' + esc(it.sourceName || it.source || 'Public feed') + '</span>' + (posted ? '<span>' + esc(posted) + '</span>' : '') + '</div>' +
      '<p class="v3-rec-why"><strong>Why:</strong> ' + esc(m.why) + '</p>' +
      '<div class="v3-rec-skills"><div><span class="v3-rec-label">Matched in your resume</span><div class="v2-chips">' + matchedHtml + '</div></div>' +
        '<div><span class="v3-rec-label">Named in the listing, not found in your resume</span><div class="v2-chips">' + missingHtml + '</div></div></div>' +
      '<div class="v3-rec-actions">' + (url ? '<a class="btn btn-primary btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow">Apply on official website ' + RH2.icon('external') + '</a>' : '') +
        '<button type="button" class="btn btn-secondary btn-sm" data-act="prep-job" data-kind="' + (m.kind === 'internship' ? 'internships' : 'jobs') + '" data-id="' + esc(it.id) + '">Tailor my resume for this role</button></div>' +
    '</article>';
  }

  function recHtml() {
    const c = state.cache; if (!c) return '';
    const r = state.rec || {};
    if (r.usable === false) {
      return '<div class="v2-card">' + RH2.empty('target', 'Add your resume to see recommended opportunities',
        'Recommendations compare the skills already in your resume with verified jobs and internships. Fill in the Resume Builder, or upload or paste a resume in any analysis tool, then come back to this tab.',
        '<a href="#editor" class="btn btn-primary btn-sm">Open the Resume Builder</a> <a href="#/analyzer" class="btn btn-secondary btn-sm">Upload or paste a resume</a>') + '</div>';
    }
    if (r.loading) return '<div class="v2-card">' + RH2.loading('Matching verified jobs and internships to your resume…') + '</div>';
    if (r.error && !r.data) {
      return '<div class="v2-card"><h3>Recommended opportunities</h3>' + RH2.alert('error', esc(r.error)) +
        '<div class="v2-row"><button type="button" class="btn btn-primary btn-sm" data-act="rec-retry">Try again</button><a class="btn btn-secondary btn-sm" href="#/jobs">Open Jobs</a><a class="btn btn-secondary btn-sm" href="#/internships">Open Internships</a></div></div>';
    }
    if (!r.data) return '<div class="v2-card">' + RH2.loading('Preparing recommendations…') + '</div>';

    const profile = r.profile || {};
    const skills = (profile.skills || []).slice(0, 24);
    const target = (r.pref && (r.pref.targetRole || r.pref.headline)) || (profile.header && profile.header.jobTitle) || '';
    const srcLabel = (RH2.resumeSource && RH2.resumeSource.describe) ? RH2.resumeSource.describe().label : 'Resume';
    const jobs = r.jobs || [], ints = r.internships || [];
    const jobsShown = jobs.slice(0, 6), intsShown = ints.slice(0, 6);
    state.rec.shownJobs = jobsShown.length; state.rec.shownInternships = intsShown.length;

    const summary = '<div class="v2-card v3-rec-summary"><h3>How these recommendations are built</h3>' +
      '<p class="v2-muted">Computed in your browser by comparing the skills and title words already in your resume with each verified listing from <code>/api/jobs</code>. Nothing is invented, no qualification is added for you, and the percentage is a keyword-overlap aid — not a hiring prediction.</p>' +
      '<div class="v3-rec-basis"><span class="v3-rec-label">Resume source</span><div class="v2-chips">' + RH2.pill(srcLabel, 'info') + (target ? RH2.pill('Target: ' + target, 'info') : '') + (r.pref && r.pref.location ? RH2.pill('Location: ' + r.pref.location, 'info') : '') + '</div></div>' +
      '<div class="v3-rec-basis"><span class="v3-rec-label">Skills detected in your resume (' + skills.length + ')</span><div class="v2-chips">' + (skills.length ? skills.map(s => RH2.pill(s, 'good')).join('') : '<span class="v2-muted">No recognised skills detected yet — add a Skills section in the builder.</span>') + '</div></div>' +
      (r.stale ? '<p class="v3-vstale" role="status">These listings may be out of date: the latest refresh could not reach every feed. Confirm details on the official website.</p>' : '') +
      '<div class="v2-row"><button type="button" class="btn btn-secondary btn-sm" data-act="rec-retry">Refresh matches</button><a class="btn btn-secondary btn-sm" href="#/skills">Skill Gap Analyzer</a><a class="btn btn-secondary btn-sm" href="#editor">Edit resume</a></div></div>';

    const noOverlap = '<div class="v2-card">' + RH2.empty('target', 'No overlap found yet',
      'None of the live listings currently name skills or title words that appear in your resume. That is an honest result, not an error — browse the full portals, or strengthen your resume skills section with things you have genuinely done.',
      '<a href="#/jobs" class="btn btn-secondary btn-sm">Browse jobs</a> <a href="#/internships" class="btn btn-secondary btn-sm">Browse internships</a>') + '</div>';

    if (!jobsShown.length && !intsShown.length) return summary + noOverlap;

    const block = (title, desc, list, allHref, allLabel) => '<div class="v2-card"><div class="v2-card-head"><div><h3>' + esc(title) + '</h3><p class="v2-muted">' + esc(desc) + '</p></div><a class="btn btn-secondary btn-sm" href="' + allHref + '">' + esc(allLabel) + '</a></div>' +
      (list.length ? '<div class="v3-rec-list">' + list.map(recCard).join('') + '</div>' : '<p class="v2-muted">No matching entries in this category right now.</p>') + '</div>';

    return summary +
      block('Recommended jobs', 'Top ' + jobsShown.length + ' of ' + (r.totalJobs || 0) + ' live verified jobs screened against your resume, highest overlap first.', jobsShown, '#/jobs', 'All jobs') +
      block('Recommended internships', 'Top ' + intsShown.length + ' of ' + (r.totalInternships || 0) + ' live verified internships screened against your resume.', intsShown, '#/internships', 'All internships') +
      '<p class="v2-fine">Missing skills are shown so you can decide honestly whether you have them. Never add a skill to your resume just because a listing asks for it. Verification is an automated best-effort signal, not a guarantee that a listing is fraud-free.</p>';
  }

  async function loadRecommendations() {
    const c = state.cache; if (!c) return;
    const E = RH2.engine || {};
    let profile = null, usable = false;
    try {
      profile = (RH2.resumeSource && RH2.resumeSource.profile) ? RH2.resumeSource.profile() : null;
      usable = Boolean(profile && typeof E.isUsableProfile === 'function' && E.isUsableProfile(profile));
    } catch (e) { usable = false; }
    const pref = prefs(c);
    const sig = usable ? profileSig(profile, pref) : '0';
    const cur = state.rec || {};
    if (cur.loading) return;
    if (cur.sig === sig && (cur.usable === false || cur.data || cur.error)) return;
    state.rec = { loading: true, error: '', data: null, sig: sig, usable: usable, profile: profile, pref: pref, jobs: [], internships: [], fetchedAt: '', stale: false, shownJobs: 0, shownInternships: 0 };
    const v = dashView(); if (v && state.tab === 'recommended') render(v);
    if (!usable) { state.rec.loading = false; if (v && state.tab === 'recommended') render(v); return; }
    const res = await Promise.all([
      RH2.api('/api/jobs?type=jobs&limit=300', { timeout: 30000 }),
      RH2.api('/api/jobs?type=internships&limit=300', { timeout: 30000 })
    ]);
    const jr = res[0], ir = res[1];
    if (!jr.ok && !ir.ok) {
      state.rec.loading = false;
      state.rec.error = 'Could not load verified listings right now. ' + (jr.error || ir.error || 'Please try again.');
      if (v && state.tab === 'recommended') render(v);
      return;
    }
    const jItems = (jr.ok && jr.data && Array.isArray(jr.data.items)) ? jr.data.items : [];
    const iItems = (ir.ok && ir.data && Array.isArray(ir.data.items)) ? ir.data.items : [];
    const relevant = m => m.matched.length >= 2 || (m.matched.length >= 1 && m.titleHits.length >= 1) || m.score >= 25;
    state.rec.jobs = rankItems(jItems, 'job', profile, pref).filter(relevant);
    state.rec.internships = rankItems(iItems, 'internship', profile, pref).filter(relevant);
    state.rec.totalJobs = (jr.ok && jr.data && Number(jr.data.total)) || jItems.length;
    state.rec.totalInternships = (ir.ok && ir.data && Number(ir.data.total)) || iItems.length;
    state.rec.jobsOk = jr.ok; state.rec.intsOk = ir.ok;
    state.rec.fetchedAt = (jr.data && jr.data.fetchedAt) || (ir.data && ir.data.fetchedAt) || '';
    state.rec.stale = Boolean((jr.data && jr.data.stale) || (ir.data && ir.data.stale) || !jr.ok || !ir.ok);
    state.rec.data = { jobs: state.rec.jobs.length, internships: state.rec.internships.length };
    state.rec.loading = false;
    state.rec.error = '';
    const v2 = dashView(); if (v2 && state.tab === 'recommended') render(v2);
    else if (v2 && state.tab === 'overview') render(v2);
  }

  function lookupPosting(kind, id) {
    const cache = state.cache || {};
    const fromCache = k => ((cache[k] || []).filter(x => x.id === id)[0] || null);
    if (kind === 'saved_job' || kind === 'saved_internship') { const hit = fromCache(kind); return hit ? (hit.data || hit) : null; }
    const p1 = kind === 'internships' ? fromCache('saved_internship') : fromCache('saved_job');
    if (p1) return p1.data || p1;
    const pools = kind === 'internships' ? [state.rec.internships || []] : [state.rec.jobs || []];
    const seen = {};
    if (kind === 'internships') { (state.rec.internships || []).forEach(m => { seen[m.item.id] = m.item; }); (state.rec.jobs || []).forEach(m => { seen[m.item.id] = m.item; }); }
    else { (state.rec.jobs || []).forEach(m => { seen[m.item.id] = m.item; }); (state.rec.internships || []).forEach(m => { seen[m.item.id] = m.item; }); }
    if (seen[id]) return seen[id];
    const rec = state.rec || {};
    const lists = [rec.jobs || [], rec.internships || []];
    for (let i = 0; i < lists.length; i++) { const hit = lists[i].filter(x => x.item && x.item.id === id)[0]; if (hit) return hit.item; }
    return null;
  }
  function prepText(d) {
    const lines = [];
    lines.push(String(d.title || 'Role'));
    if (d.company) lines.push('Company: ' + d.company);
    if (d.location) lines.push('Location: ' + d.location);
    if (d.jobType || d.employmentType) lines.push('Type: ' + (d.jobType || d.employmentType));
    if (d.experience) lines.push('Experience: ' + d.experience);
    if (Array.isArray(d.skills) && d.skills.length) lines.push('Skills: ' + d.skills.join(', '));
    const desc = stripTags(d.description || '');
    if (desc) { lines.push(''); lines.push(desc.slice(0, 4500)); }
    else if (Array.isArray(d.tags) && d.tags.length) { lines.push('Tags: ' + d.tags.join(', ')); }
    return lines.join('\n');
  }

  /* =====================================================================
     SHELL
     ===================================================================== */
  const QUICK_TOOLS = [
    ['writer', 'AI Resume Writer', '#/writer'], ['ats', 'ATS Analyzer', '#/ats'], ['analyzer', 'AI Resume Analyzer', '#/analyzer'],
    ['matcher', 'Job Matcher', '#/matcher'], ['cover-letter', 'Cover Letter', '#/cover-letter'], ['interview', 'Interview Prep', '#/interview'],
    ['jobs', 'Find Jobs', '#/jobs'], ['internships', 'Find Internships', '#/internships'], ['editor', 'Resume Builder', '#editor']
  ];
  function quickToolsHtml() {
    return '<nav class="v3-dash-links" aria-label="Career tools">' + QUICK_TOOLS.map(t => '<a href="' + t[2] + '">' + esc(t[1]) + '</a>').join('') + '</nav>';
  }

  function shellHtml(user, c) {
    const s = computeStats(c);
    const tab = ['overview', 'resumes', 'recommended', 'saved-jobs', 'saved-internships', 'applications', 'letters', 'progress', 'templates', 'profile'].indexOf(state.tab) >= 0 ? state.tab : 'overview';
    const renderers = {
      overview: () => overviewHtml(c, s), resumes: () => resumesHtml(c), recommended: () => recHtml(),
      'saved-jobs': () => savedListHtml(c, 'saved_job'), 'saved-internships': () => savedListHtml(c, 'saved_internship'),
      applications: () => appsHtml(c), letters: () => lettersHtml(c), progress: () => progressHtml(c),
      templates: () => templatesHtml(), profile: () => profileTabHtml(user, c)
    };
    return '<div class="container v2-section v2-dash">' +
      '<div class="v2-dash-head"><div><span class="v2-eyebrow">My Dashboard</span><h1>' + esc((user.fullName || user.email.split('@')[0]) + '’s career workspace') + '</h1>' +
      '<p class="v2-lead">' + esc(user.email) + ' · ' + (RH2.auth.isRemote() ? RH2.pill('Cloud sync · Supabase', 'good') : RH2.pill('Local browser workspace', 'info')) + '</p>' +
      '<p class="v2-fine">' + (RH2.auth.isRemote() ? 'Your workspace is stored in your configured Supabase project and protected by Row Level Security.' : 'This workspace is stored only in this browser on this device — sign in from the same browser to see it. It is not synced to a server.') + '</p></div>' +
      '<div class="v2-dash-head-actions"><a class="btn btn-secondary btn-sm" href="#editor">Open Resume Builder</a><a class="btn btn-secondary btn-sm" href="#/writer">AI Resume Writer</a><button type="button" class="btn btn-secondary btn-sm" data-act="signout">' + RH2.icon('logout') + ' Sign out</button></div></div>' +
      quickToolsHtml() +
      (tab === 'profile' ? '' : profileCardHtml(user, c)) +
      tabsHtml({ resumes: s.resumes, jobs: s.jobs, internships: s.internships, apps: s.apps, letters: s.letters }) +
      '<div class="v2-tab-panel" role="tabpanel" aria-label="' + esc(tab) + '">' + (renderers[tab] || renderers.overview)() + '</div>' +
      '</div>';
  }

  function render(view) {
    if (!view) return;
    const user = RH2.auth.currentUser();
    if (!user) { view.innerHTML = '<div class="container v2-section">' + authPanelHtml() + '</div>'; return; }
    if (!state.cache) { view.innerHTML = '<div class="container v2-section">' + RH2.loading('Loading your workspace…') + '</div>'; return; }
    view.innerHTML = shellHtml(user, state.cache);
  }

  async function loadAll(view) {
    const user = RH2.auth.currentUser();
    if (!user) { state.cache = null; render(view); return; }
    state.cache = null; render(view);
    const kinds = ['resume', 'cover_letter', 'saved_job', 'saved_internship', 'application', 'interview', 'skill_progress'];
    const results = await Promise.all(kinds.map(k => RH2.db.list(k)));
    let profile = null;
    try { profile = await RH2.db.get('profile'); } catch (e) { profile = null; }
    const cache = { profile: profile };
    let err = '';
    results.forEach((r, i) => { cache[kinds[i]] = r.items || []; if (!r.ok && !/not signed in/i.test(r.error || '')) err = r.error || 'Could not load workspace.'; });
    state.cache = cache;
    state.error = err;
    state.rec = { loading: false, error: '', data: null, sig: '', usable: null, profile: null, pref: null, jobs: [], internships: [], fetchedAt: '', stale: false };
    if (err) RH2.toast(err, 'error');
    render(view);
    if (state.tab === 'recommended') loadRecommendations();
  }

  function findItem(kind, id) { return ((state.cache && state.cache[kind]) || []).filter(x => x.id === id)[0] || null; }
  function goTab(t) { state.tab = t; const v = dashView(); if (v) { render(v); if (t === 'recommended') loadRecommendations(); } }

  async function handleClick(e, view) {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const act = btn.dataset.act, id = btn.dataset.id;
    if (act === 'auth-tab') { state.authTab = btn.dataset.auth; state.authError = ''; state.authInfo = ''; render(view); return; }
    if (act === 'tab') { goTab(btn.dataset.tab || 'overview'); return; }
    if (act === 'signout') { await RH2.auth.signOut(); state.cache = null; state.tab = 'overview'; state.authTab = 'signin'; state.authError = ''; state.authInfo = ''; state.rec = { loading: false, error: '', data: null, sig: '', usable: null, profile: null, pref: null, jobs: [], internships: [], fetchedAt: '', stale: false }; render(view); RH2.toast('Signed out.', 'info'); return; }
    const user = RH2.auth.currentUser(); if (!user) return;

    if (act === 'rec-retry') { state.rec = { loading: false, error: '', data: null, sig: '', usable: null, profile: null, pref: null, jobs: [], internships: [], fetchedAt: '', stale: false }; render(view); loadRecommendations(); return; }

    if (act === 'prep-job') {
      const d = lookupPosting(btn.dataset.kind || 'jobs', id);
      if (!d) { RH2.toast('That listing is no longer available.', 'warn'); return; }
      const text = prepText(d);
      if (!text.trim()) { RH2.toast('No description is available for this listing.', 'warn'); return; }
      RH2.store.set('matcher:prefill', text.slice(0, 6000));
      RH2.toast('Opening the Job Matcher with this role’s description filled in.', 'info');
      if (location.hash === '#/matcher') { if (RH2.reapplyRoute) RH2.reapplyRoute(); } else location.hash = '#/matcher';
      return;
    }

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
    if (act === 'app-edit') { const it = findItem('application', id); if (it) appEditModal(it, view); return; }
    if (act === 'app-del') { if (!window.confirm('Delete this application from your tracker?')) return; const r = await RH2.db.remove('application', id); if (!r.ok) RH2.toast(r.error || 'Could not delete.', 'error'); else { RH2.toast('Application removed.', 'info'); await loadAll(view); } return; }
    if (act === 'saved-del') {
      const kind = btn.dataset.kind === 'saved_internship' ? 'saved_internship' : 'saved_job';
      if (!window.confirm('Remove this saved ' + (kind === 'saved_internship' ? 'internship' : 'job') + ' from your workspace?')) return;
      const r = await RH2.db.remove(kind, id); if (!r.ok) RH2.toast(r.error || 'Could not remove.', 'error'); else { RH2.toast('Removed.', 'info'); await loadAll(view); }
      return;
    }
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
        RH2.openModal({ title: it.title || 'Cover letter', size: 'lg', body: '<pre class="v2-letter-preview">' + esc(letterText(letter)) + '</pre>', footer: '<button type="button" class="btn btn-secondary" data-v2-modal-close>Close</button><button type="button" class="btn btn-primary" id="dash-letter-copy">' + RH2.icon('copy') + ' Copy text</button><button type="button" class="btn btn-secondary" id="dash-letter-txt">' + RH2.icon('download') + ' Download TXT</button>', onMount: (body) => { const root = body.parentNode; const cp = root.querySelector('#dash-letter-copy'); if (cp) cp.addEventListener('click', () => RH2.copy(letterText(letter))); const dl = root.querySelector('#dash-letter-txt'); if (dl) dl.addEventListener('click', () => RH2.download(letterText(letter), RH2.safeFilename('Cover-Letter-' + (letter.signature || 'ResumeHealth')) + '.txt', 'text/plain')); } });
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
      const company = String(fd.get('company') || '').trim(), role = String(fd.get('role') || '').trim(), status = normStatus(fd.get('status'));
      if (!company || !role) { RH2.toast('Company and role are required.', 'warn'); return; }
      const url = String(fd.get('url') || '').trim();
      if (url && !safeHttp(url)) { RH2.toast('Job link must start with http:// or https://.', 'warn'); return; }
      const data = { company: company, role: role, status: status, url: url, notes: String(fd.get('notes') || '').trim(), appliedDate: dateOnly(fd.get('appliedDate')), deadline: dateOnly(fd.get('deadline')), addedAt: new Date().toISOString() };
      const res = await RH2.db.save('application', { title: role + ' — ' + company, data: data });
      if (!res.ok) { RH2.toast(res.error || 'Could not add application.', 'error'); return; }
      RH2.toast('Application added.', 'success'); await loadAll(view); return;
    }
  }

  async function handleChange(e, view) {
    const sel = e.target.closest('[data-role="app-status"]'); if (!sel) return;
    const it = findItem('application', sel.dataset.id); if (!it) return;
    const st = normStatus(sel.value);
    const res = await RH2.db.save('application', { id: it.id, title: it.title, data: Object.assign({}, it.data, { status: st }) });
    if (!res.ok) { RH2.toast(res.error || 'Could not update status.', 'error'); return; }
    RH2.toast('Status updated to ' + st + '.', 'success'); await loadAll(view);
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
