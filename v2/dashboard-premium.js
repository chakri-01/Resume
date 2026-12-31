/* ResumeHealth V3 — Premium Dashboard (homepage).
   Connects every feature: resume builder, coding practice, DSA, jobs,
   internships, applications, interview prep, learning center.
   All stats computed from real user data in localStorage / RH2.db.
   Never fabricates statistics. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;
  const C = RH2.Coding;

  const state = {
    resume: null, resumeScore: 0, resumeSections: 0,
    coding: { solved: 0, attempted: 0, streak: 0, accuracy: 0, submissions: 0 },
    dsa: { studied: 0, total: 0 },
    jobs: { saved: 0, applications: 0, interviews: 0 },
    learning: { completed: 0, total: 0 },
    recent: [],
    recentLoaded: false,
  };

  function escHtml(s) { return esc(s); }

  function loadResume() {
    try {
      const st = (RH2.builder && RH2.builder.state()) || null;
      state.resume = st;
      if (st) {
        let score = 0, sections = 0;
        if (st.fullName) { score += 15; sections++; }
        if (st.email) { score += 10; sections++; }
        if (st.jobTitle) { score += 15; sections++; }
        if (st.skills) { score += 20; sections++; }
        if (st.experience && st.experience.length) { score += 20; sections++; }
        if (st.education && st.education.length) { score += 10; sections++; }
        if (st.projects && st.projects.length) { score += 10; sections++; }
        state.resumeScore = Math.min(100, score);
        state.resumeSections = sections;
      }
    } catch (e) { state.resume = null; }
  }

  function loadCoding() {
    try {
      const c = (C && C.store && C.store.get()) || {};
      state.coding.solved = (c.solved && Object.keys(c.solved).length) || 0;
      state.coding.attempted = (c.attempted && Object.keys(c.attempted).length) || 0;
      state.coding.streak = (c.streak && c.streak.count) || 0;
      state.coding.submissions = (c.submissions && c.submissions.length) || 0;
      if (state.coding.submissions > 0) {
        const accepted = (c.submissions || []).filter(s => s.status === 'Accepted').length;
        state.coding.accuracy = Math.round(100 * accepted / state.coding.submissions);
      }
      state.coding.langProgress = (c.langProgress || {});
    } catch (e) { /* keep zeros */ }
  }

  function loadDSA() {
    try {
      const c = (C && C.store && C.store.get()) || {};
      const lessonDone = (c.lessonDone || {});
      state.dsa.studied = Object.keys(lessonDone).filter(k => k.indexOf('dsa:') === 0).length;
      state.dsa.total = 40; // DSA syllabus topics
    } catch (e) { state.dsa.studied = 0; state.dsa.total = 40; }
  }

  function loadJobs() {
    try {
      const saved = (RH2.db && RH2.db.list) ? RH2.db.list('saved_job') : { items: [] };
      const savedInt = (RH2.db && RH2.db.list) ? RH2.db.list('saved_internship') : { items: [] };
      const apps = (RH2.db && RH2.db.list) ? RH2.db.list('application') : { items: [] };
      state.jobs.saved = ((saved && saved.items) || []).length + ((savedInt && savedInt.items) || []).length;
      state.jobs.applications = ((apps && apps.items) || []).length;
      state.jobs.interviews = ((apps && apps.items) || []).filter(a => {
        const s = (a && a.data && a.data.status) || '';
        return /Interview|Assessment/i.test(s);
      }).length;
    } catch (e) { state.jobs.saved = 0; state.jobs.applications = 0; state.jobs.interviews = 0; }
  }

  function loadLearning() {
    try {
      const c = (C && C.store && C.store.get()) || {};
      const lessonDone = (c.lessonDone || {});
      state.learning.completed = Object.keys(lessonDone).length;
      state.learning.total = 24; // lessons per track
    } catch (e) { state.learning.completed = 0; state.learning.total = 24; }
  }

  function loadRecent() {
    try {
      const recent = [];
      const c = (C && C.store && C.store.get()) || {};
      (c.submissions || []).slice().reverse().slice(0, 5).forEach(s => {
        recent.push({
          type: 'code',
          title: s.problemId || 'Coding problem',
          status: s.status || '',
          at: s.at || '',
          kind: s.lang || 'js',
        });
      });
      (state.jobs.applications > 0) && recent.push({
        type: 'job',
        title: 'Application tracked',
        status: 'Applied',
        at: new Date().toISOString(),
        kind: 'briefcase',
      });
      recent.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
      state.recent = recent.slice(0, 6);
    } catch (e) { state.recent = []; }
    state.recentLoaded = true;
  }

  function statCard(label, value, sub, icon, tone) {
    const toneCls = tone === 'accent' ? 'ph-stat' : (tone === 'accent-2' ? 'ph-stat ph-stat-2' : 'ph-stat');
    return '<div class="ph-card ph-stat-card ' + toneCls + '">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-stat-body">' +
      '<div class="ph-stat-meta">' +
      '<span class="ph-stat-ico">' + RH2.icon(icon || 'briefcase') + '</span>' +
      '<span class="ph-stat-change ' + (tone === 'up' ? 'up' : tone === 'down' ? 'down' : '') + '">' + escHtml(sub || '') + '</span>' +
      '</div>' +
      '<div class="ph-stat-value">' + escHtml(String(value)) + '</div>' +
      '<div class="ph-stat-label">' + escHtml(label) + '</div>' +
      '</div>' +
      '</div>';
  }

  function statMini(label, value, badgeHtml, icon, badgeCls) {
    return '<div class="ph-stat-mini">' +
      '<span class="ph-stat-ico">' + RH2.icon(icon || 'briefcase') + '</span>' +
      '<div class="ph-stat-mini-body">' +
      '<div class="ph-stat-mini-value">' + escHtml(String(value)) + '</div>' +
      '<div class="ph-stat-mini-label">' + escHtml(label) + '</div>' +
      '</div>' +
      '<span class="ph-badge ' + (badgeCls || '') + '">' + escHtml(badgeHtml || '') + '</span>' +
      '</div>';
  }

  function pill(tone, text) {
    return '<span class="ph-pill ph-pill-' + tone + '">' + escHtml(text) + '</span>';
  }

  function recentItem(r) {
    const isCode = r.type === 'code';
    const statusCls = r.status === 'Accepted' ? 'ph-pill-accent' :
      r.status === 'Wrong Answer' ? 'ph-pill-2' : '';
    return '<div class="ph-card ph-recent" style="padding:16px;display:flex;align-items:center;gap:14px;">' +
      '<div class="ph-recent-ico">' + RH2.icon(r.kind || 'briefcase') + '</div>' +
      '<div class="ph-recent-body" style="flex:1;">' +
      '<div class="ph-recent-title">' + escHtml(r.title) + '</div>' +
      '<div class="ph-recent-meta"><span>' + escHtml(r.status || '') + '</span>' +
      '<span>' + escHtml(r.at ? RH2.timeAgo(r.at) : '') + '</span></div>' +
      '</div>' +
      (isCode ? '<span class="ph-pill ' + statusCls + '">' + escHtml(r.status) + '</span>' : '') +
      '</div>';
  }

  function render() {
    loadResume();
    loadCoding();
    loadDSA();
    loadJobs();
    loadLearning();
    if (!state.recentLoaded) { loadRecent(); }

    const welcome = new Date().getHours() < 12 ? 'Good morning' :
      new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
    const userName = (state.resume && state.resume.fullName) || 'Developer';

    const progressPct = state.coding.submissions > 0 ? state.coding.accuracy : 0;

    return '<div class="ph-page">' +
      '<div class="ph-section ph-section-head">' +
      '<div class="ph-welcome">' +
      '<span class="ph-eyebrow">Your developer dashboard</span>' +
      '<h1 class="ph-h1">' + escHtml(welcome) + ', ' + escHtml(userName) + '</h1>' +
      '<p class="ph-text-lg">Here is everything happening across your resume, coding practice, DSA, jobs and applications — all real data from your activity.</p>' +
      '</div>' +
      '<div class="ph-quick-actions">' +
      '<a class="ph-btn ph-btn-primary" href="#editor">' + RH2.icon('doc') + ' Open Resume Builder</a>' +
      '<a class="ph-btn ph-btn-ghost" href="#/practice">' + RH2.icon('target') + ' Code Practice</a>' +
      '<a class="ph-btn ph-btn-ghost" href="#/compiler?lang=javascript">' + RH2.icon('upload') + ' Open Compiler</a>' +
      '</div>' +
      '</div>' +

      '<div class="ph-grid-4 ph-stats-row">' +
      statCard('Resume score', state.resumeScore, state.resumeScore >= 80 ? 'Strong' : 'Keep building', 'doc', 'accent') +
      statCard('Problems solved', state.coding.solved, state.coding.attempted > 0 ? state.coding.attempted - state.coding.solved + ' attempted' : 'Start practicing', 'target', 'accent-2') +
      statCard('DSA topics', state.dsa.studied + ' / ' + state.dsa.total, state.dsa.studied === 0 ? 'Begin your roadmap' : 'On track', 'trending', '') +
      statCard('Job apps tracked', state.jobs.applications, state.jobs.interviews + ' interviews', 'briefcase', '') +
      '</div>' +

      '<div class="ph-grid-3 ph-code-row">' +
      statMini('Current streak', state.coding.streak, 'days', 'trending', '') +
      statMini('Accuracy', state.coding.accuracy + '%', state.coding.submissions + ' submissions', 'sparkles', '') +
      statMini('Learning', state.learning.completed + ' / ' + state.learning.total, 'lessons', 'sparkles', '') +
      '</div>' +

      '<div class="ph-grid-6 ph-actions-row">' +
      '<a class="ph-card ph-action-card" href="#editor">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-action-body">' +
      '<span class="ph-action-ico">' + RH2.icon('doc') + '</span>' +
      '<h3>Resume Builder</h3>' +
      '<p>20 designs, live preview, free downloads</p>' +
      '<span class="ph-pill ph-pill-accent">Free forever</span>' +
      '</div>' +
      '</a>' +
      '<a class="ph-card ph-action-card" href="#/practice">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-action-body">' +
      '<span class="ph-action-ico">' + RH2.icon('target') + '</span>' +
      '<h3>Code Practice</h3>' +
      '<p>Verified problems with real test cases</p>' +
      '<span class="ph-pill ph-pill-accent-2">' + state.coding.solved + ' solved</span>' +
      '</div>' +
      '</a>' +
      '<a class="ph-card ph-action-card" href="#/dsa">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-action-body">' +
      '<span class="ph-action-ico">' + RH2.icon('trending') + '</span>' +
      '<h3>DSA Mastery</h3>' +
      '<p>40-topic roadmap with complexity analysis</p>' +
      '<span class="ph-pill ph-pill-accent-2">' + state.dsa.studied + ' topics</span>' +
      '</div>' +
      '</a>' +
      '<a class="ph-card ph-action-card" href="#/compiler?lang=javascript">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-action-body">' +
      '<span class="ph-action-ico">' + RH2.icon('upload') + '</span>' +
      '<h3>Online Compiler</h3>' +
      '<p>12 languages, sandboxed execution</p>' +
      '<span class="ph-pill ph-pill-accent">Run &amp; submit</span>' +
      '</div>' +
      '</a>' +
      '<a class="ph-card ph-action-card" href="#/jobs">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-action-body">' +
      '<span class="ph-action-ico">' + RH2.icon('globe') + '</span>' +
      '<h3>Verified Jobs</h3>' +
      '<p>Official portals, never fake listings</p>' +
      '<span class="ph-pill ph-pill-accent-2">' + state.jobs.saved + ' saved</span>' +
      '</div>' +
      '</a>' +
      '<a class="ph-card ph-action-card" href="#/internships">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-action-body">' +
      '<span class="ph-action-ico">' + RH2.icon('star') + '</span>' +
      '<h3>Verified Internships</h3>' +
      '<p>Accurate stipends, official sources</p>' +
      '<span class="ph-pill ph-pill-accent-2">' + state.jobs.interviews + ' interviews</span>' +
      '</div>' +
      '</a>' +
      '<a class="ph-card ph-action-card" href="#/learn">' +
      '<div class="ph-card-glow"></div>' +
      '<div class="ph-action-body">' +
      '<span class="ph-action-ico">' + RH2.icon('sparkles') + '</span>' +
      '<h3>Learning Center</h3>' +
      '<p>12 languages, 24 topics each</p>' +
      '<span class="ph-pill ph-pill-accent-2">' + state.learning.completed + ' lessons</span>' +
      '</div>' +
      '</a>' +
      '</div>' +

      '<div class="ph-section">' +
      '<div class="ph-section-head">' +
      '<h2 class="ph-h2">Recent activity</h2>' +
      '<a class="ph-btn ph-btn-sm ph-btn-ghost" href="#/coding">View all →</a>' +
      '</div>' +
      '<div class="ph-card ph-recent-list">' +
      (state.recent.length ? state.recent.map(recentItem).join('') :
       '<div class="ph-muted" style="padding:24px;text-align:center;">No recent activity yet. Start building your resume, solving problems or tracking applications and it will appear here.</div>') +
      '</div>' +
      '</div>' +

      '<div class="ph-section ph-mb-16" style="min-height:200px;"></div>' +
      '</div>';
  }

  RH2.register('dashboard', {
    title: 'Dashboard',
    show(view) {
      view.innerHTML = render();
      // wire nav clicks inside the dashboard cards
      view.onclick = e => {
        const a = e.target.closest('a[href]');
        if (a && a.getAttribute('href')) return; // normal anchor navigation
      };
    }
  });
})();
