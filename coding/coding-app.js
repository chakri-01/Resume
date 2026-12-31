/* ResumeHealth Coding Platform — Learn / Practice / DSA / Compiler / Dashboard.
   Uses the existing RH2 hash router and design tokens. All progress is local-first. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const C = RH2.Coding;
  const esc = C.esc;
  const PROBLEMS = C.PROBLEMS, DSA = C.DSA_TOPICS, LESSONS = C.LESSON_TOPICS, LANGS = C.LEARN_LANGS, PROJECTS = C.PROJECTS;

  const state = {
    practice: { q: '', lang: '', topic: '', diff: '', tab: 'desc', running: false, results: null, draft: {} },
    compiler: { lang: 'javascript', code: '', stdin: '', out: null, running: false, name: '' },
    learn: { lang: 'python' }
  };

  const QUIZ = {
    t03: { q: 'Which statement prints text to the console in JavaScript?', o: ['print("Hi")', 'console.log("Hi")', 'echo "Hi"', 'printf("Hi")'], a: 1, why: 'console.log is the JavaScript standard-output function.' },
    t05: { q: 'Which keyword declares a block-scoped variable that can be reassigned?', o: ['const', 'let', 'static', 'define'], a: 1, why: 'let allows reassignment; const does not.' },
    t07: { q: 'What is 17 % 5?', o: ['2', '3', '3.4', '0'], a: 0, why: '17 = 3×5 + 2, so the remainder is 2.' },
    t08: { q: 'Which operator tests equality without type coercion in JavaScript?', o: ['==', '=', '===', '!='], a: 2, why: '=== compares value and type.' },
    t09: { q: 'A loop that never reaches its termination condition causes…', o: ['a syntax error', 'an infinite loop', 'a compile error', 'garbage collection'], a: 1, why: 'The loop repeats forever (or until a timeout).' },
    t10: { q: 'A function that returns a value to its caller uses…', o: ['print', 'return', 'export', 'yield only'], a: 1, why: 'return sends the result back and exits the function.' },
    t11: { q: 'Array indices in most C-family languages start at…', o: ['1', '0', '-1', 'any number'], a: 1, why: 'Zero-based indexing is the common convention.' },
    t14: { q: 'Every recursive function must have…', o: ['a loop', 'a base case', 'a global variable', 'a class'], a: 1, why: 'The base case stops the recursion.' }
  };

  function toast(m, t) { if (RH2.toast) RH2.toast(m, t || 'info'); }
  function codeBlock(code, lang) { return '<pre class="cd-codeblock" data-lang="' + esc(lang || '') + '"><code>' + esc(code || '') + '</code></pre>'; }
  function diffPill(d) { return RH2.pill ? RH2.pill(d, C.DIFF_TONE[d] || '') : '<span class="cd-pill">' + esc(d) + '</span>'; }
  function langPill(id) { const l = C.learnLangById(id); return '<span class="cd-lang-dot" style="background:' + l.color + '"></span>' + esc(l.name); }

  function getDraft(p) {
    const all = C.store.get().codeDrafts || {};
    if (all[p.id] != null) return all[p.id];
    return p.starter || '';
  }
  function setDraft(pid, code) {
    const s = C.store.get(); s.codeDrafts = s.codeDrafts || {}; s.codeDrafts[pid] = code;
    try { localStorage.setItem(C.STORE_KEY, JSON.stringify(s)); } catch (e) {}
  }

  /* ============================================================ LEARN */
  function learnHome() {
    const done = Object.keys(C.store.get().lessonDone).length;
    return '<div class="cd-page cd-learn-home">' +
      '<div class="cd-hero"><span class="cd-eyebrow">Learn Programming</span><h1>From your first line to real projects</h1>' +
      '<p class="cd-lead">Twelve language tracks with the same 24-topic path — fundamentals, syntax, OOP, files, modules, databases and projects. Progress is saved in this browser.</p>' +
      '<div class="cd-hero-stats"><div><strong>' + LANGS.length + '</strong><span>Languages</span></div><div><strong>' + LESSONS.length + '</strong><span>Topics / track</span></div><div><strong>' + done + '</strong><span>Lessons completed</span></div><div><strong>' + PROJECTS.length + '</strong><span>Guided projects</span></div></div></div>' +
      '<h2 class="cd-h2">Choose a language</h2><div class="cd-lang-grid">' +
      LANGS.map(l => {
        const kit = C.learnKit(l.id); const covered = Object.keys(kit.snippets).length;
        return '<a class="cd-lang-card" href="#/learn?lang=' + l.id + '"><span class="cd-lang-badge" style="--lc:' + l.color + '">' + esc(l.name.slice(0, 2)) + '</span><h3>' + esc(l.name) + '</h3><p>' + esc(l.tag) + '</p><span class="cd-lang-meta">' + covered + '/24 code examples · Open path →</span></a>';
      }).join('') + '</div>' +
      '<h2 class="cd-h2">Guided real-world projects</h2><div class="cd-project-grid">' +
      PROJECTS.map(p => '<article class="cd-project-card"><span class="cd-level">' + esc(p.level) + '</span><h3>' + esc(p.title) + '</h3><p>' + esc(p.brief) + '</p><div class="cd-project-meta">' + esc(p.stack) + '</div><details><summary>Requirements, steps &amp; starter code</summary>' +
        '<h4>Requirements</h4><ul>' + p.req.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul>' +
        '<h4>Architecture</h4><p>' + esc(p.arch) + '</p><h4>Steps</h4><ol>' + p.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
        codeBlock(p.code, 'javascript') + '<p><strong>Test:</strong> ' + esc(p.test) + '</p><p><strong>Deploy:</strong> ' + esc(p.deploy) + '</p></details></article>').join('') +
      '</div></div>';
  }

  function learnPath(langId) {
    const lang = C.learnLangById(langId); const kit = C.learnKit(langId);
    const done = C.store.get().lessonDone;
    const doneN = LESSONS.filter(t => done[langId + ':' + t.id]).length;
    return '<div class="cd-page"><a class="cd-back" href="#/learn">← All languages</a>' +
      '<div class="cd-path-head"><span class="cd-lang-badge lg" style="--lc:' + lang.color + '">' + esc(lang.name.slice(0, 2)) + '</span><div><h1>' + esc(lang.name) + ' Programming Path</h1><p>' + esc(lang.tag) + ' · 24 lessons · ' + Object.keys(kit.snippets).length + ' runnable examples</p></div>' +
      '<div class="cd-progress-ring"><strong>' + Math.round(100 * doneN / LESSONS.length) + '%</strong><span>' + doneN + '/' + LESSONS.length + '</span></div></div>' +
      '<div class="cd-setup"><strong>Setup:</strong> ' + esc(kit.setup) + '</div>' +
      '<ol class="cd-lesson-list">' + LESSONS.map((t, i) => {
        const isDone = !!done[langId + ':' + t.id];
        const hasCode = !!kit.snippets[t.id];
        return '<li class="cd-lesson-row' + (isDone ? ' is-done' : '') + '"><a href="#/learn?lang=' + langId + '&lesson=' + t.id + '"><span class="cd-lesson-num">' + (isDone ? '✓' : (i + 1)) + '</span><span class="cd-lesson-main"><strong>' + esc(t.title) + '</strong><small>' + esc(t.intro.slice(0, 90)) + '…</small></span>' +
          '<span class="cd-lesson-tags">' + (hasCode ? '<em class="cd-tag-code">code</em>' : '<em class="cd-tag-concept">concept</em>') + '</span></a></li>';
      }).join('') + '</ol></div>';
  }

  function lessonView(langId, tid) {
    const lang = C.learnLangById(langId); const kit = C.learnKit(langId);
    const idx = LESSONS.findIndex(t => t.id === tid); const t = LESSONS[idx] || LESSONS[0];
    const code = kit.snippets[t.id] || '';
    const key = langId + ':' + t.id; const isDone = !!C.store.get().lessonDone[key];
    const quiz = QUIZ[t.id];
    const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
    return '<div class="cd-page cd-lesson">' +
      '<a class="cd-back" href="#/learn?lang=' + langId + '">← ' + esc(lang.name) + ' path</a>' +
      '<div class="cd-lesson-head"><span class="cd-eyebrow">Lesson ' + (idx + 1) + ' / 24 · ' + esc(lang.name) + '</span><h1>' + esc(t.icon) + ' ' + esc(t.title) + '</h1></div>' +
      '<div class="cd-lesson-grid"><article class="cd-lesson-body">' +
        '<h3>What you will learn</h3><p>' + esc(t.intro) + '</p>' +
        '<h3>Syntax &amp; idea</h3><p>' + esc(t.syntax) + '</p>' +
        (code ? '<h3>Working ' + esc(lang.name) + ' example</h3>' + codeBlock(code, lang.id) +
          '<div class="cd-lesson-actions"><button type="button" class="btn btn-secondary btn-sm" data-cd="try-compiler" data-lang="' + lang.id + '">▶ Run in Compiler</button></div>'
          : '<div class="cd-note">A language-specific example for this topic is being authored. The concept and exercise below apply to ' + esc(lang.name) + '; try the Compiler for syntax experiments.</div>') +
        '<h3>Common mistake</h3><p class="cd-mistake">⚠️ ' + esc(t.mistake) + '</p>' +
        '<h3>Hands-on exercise</h3><p class="cd-exercise">✏️ ' + esc(t.exercise) + '</p>' +
        (quiz ? '<h3>Check your understanding</h3><div class="cd-quiz" data-quiz="' + esc(t.id) + '"><p>' + esc(quiz.q) + '</p>' + quiz.o.map((o, i) => '<button type="button" class="cd-quiz-opt" data-i="' + i + '">' + esc(o) + '</button>').join('') + '<p class="cd-quiz-fb" hidden></p></div>' : '') +
        '<div class="cd-lesson-foot"><button type="button" class="btn btn-primary" data-cd="lesson-done" data-key="' + esc(key) + '">' + (isDone ? '✓ Completed — mark again' : 'Mark lesson complete') + '</button></div>' +
        '<nav class="cd-pager">' + (prev ? '<a href="#/learn?lang=' + langId + '&lesson=' + prev.id + '">← ' + esc(prev.title) + '</a>' : '<span></span>') + (next ? '<a href="#/learn?lang=' + langId + '&lesson=' + next.id + '">' + esc(next.title) + ' →</a>' : '<a href="#/learn?lang=' + langId + '">Finish path →</a>') + '</nav>' +
      '</article>' +
      '<aside class="cd-lesson-side"><div class="cd-side-card"><h4>Learning path</h4><p>' + esc(lang.name) + ' · 24 topics</p><a class="btn btn-secondary btn-sm" href="#/learn?lang=' + langId + '">View all lessons</a><a class="btn btn-secondary btn-sm" href="#/practice?lang=' + (lang.id === 'sql' ? 'sql' : lang.id === 'c' || lang.id === 'cpp' || lang.id === 'java' || lang.id === 'go' || lang.id === 'rust' || lang.id === 'kotlin' || lang.id === 'dart' || lang.id === 'php' ? 'javascript' : lang.id) + '">Practice problems →</a></div></aside>' +
      '</div></div>';
  }

  /* ============================================================ PRACTICE */
  function filteredProblems() {
    const f = state.practice;
    return PROBLEMS.filter(p => {
      if (f.lang && (p.languages || []).indexOf(f.lang) < 0 && p.id !== f.lang) {
        /* language filter: problems are language-agnostic with js+py; treat js as default track */
        if (f.lang !== 'javascript' && f.lang !== 'python') return false;
      }
      if (f.topic && p.topic !== f.topic) return false;
      if (f.diff && p.difficulty !== f.diff) return false;
      if (f.q) { const q = f.q.toLowerCase(); const hay = (p.title + ' ' + p.topic + ' ' + p.tags.join(' ') + ' ' + p.description.replace(/<[^>]+>/g, ' ')).toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }

  function practiceList(params) {
    const f = state.practice;
    const list = filteredProblems();
    const solved = C.store.get().solved;
    const topics = C.PRACTICE_TOPICS;
    return '<div class="cd-page cd-practice">' +
      '<div class="cd-hero sm"><span class="cd-eyebrow">Code Practice</span><h1>Programming Practice</h1><p class="cd-lead">A curated, tested set of <strong>' + PROBLEMS.length + ' verified problems</strong> across ' + C.LANGUAGES.length + ' language tracks and ' + topics.length + ' topics. The 5,000-problem target is reached through the database/CMS pipeline — we publish only problems that are authored and tested.</p></div>' +
      '<div class="cd-filters">' +
        '<input type="search" id="cd-pq" placeholder="Search title, tag or keyword…" value="' + esc(f.q) + '">' +
        '<select id="cd-plang"><option value="">All languages</option>' + C.LANGUAGES.map(l => '<option value="' + l.id + '"' + (f.lang === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>').join('') + '</select>' +
        '<select id="cd-ptopic"><option value="">All topics</option>' + topics.map(t => '<option' + (f.topic === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' +
        '<select id="cd-pdiff"><option value="">All levels</option>' + C.DIFFICULTIES.map(d => '<option' + (f.diff === d ? ' selected' : '') + '>' + d + '</option>').join('') + '</select>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="cd-pclear">Clear</button>' +
      '</div>' +
      '<div class="cd-list-meta"><strong>' + list.length + '</strong> problem' + (list.length === 1 ? '' : 's') + ' · <span class="cd-ok-dot"></span> ' + Object.keys(solved).length + ' solved on this device</div>' +
      '<div class="cd-problem-list">' + (list.length ? list.map(p => {
        const done = !!solved[p.id]; const star = C.isStarred(p.id);
        return '<a class="cd-problem-row' + (done ? ' is-solved' : '') + '" href="#/practice?id=' + p.id + '">' +
          '<span class="cd-pr-status">' + (done ? '✓' : '○') + '</span>' +
          '<span class="cd-pr-main"><strong>' + esc(p.title) + '</strong><small>' + esc(p.topic) + ' · ' + esc(p.id) + '</small></span>' +
          '<span class="cd-pr-langs">' + (p.languages || []).map(l => '<i title="' + esc(l) + '" style="background:' + C.learnLangById(l).color + '"></i>').join('') + '</span>' +
          diffPill(p.difficulty) +
          '<span class="cd-pr-star' + (star ? ' on' : '') + '" data-cd="star" data-id="' + p.id + '" role="button" aria-label="Bookmark">★</span>' +
        '</a>';
      }).join('') : '<div class="cd-empty"><h3>No problems match your filters</h3><p>Try clearing the search or choosing another topic.</p><button class="btn btn-secondary btn-sm" id="cd-pclear2">Clear filters</button></div>') + '</div></div>';
  }

  function problemDetail(p) {
    const f = state.practice;
    const draft = getDraft(p);
    const star = C.isStarred(p.id);
    const solved = !!C.store.get().solved[p.id];
    const tab = f.tab || 'desc';
    return '<div class="cd-page cd-problem">' +
      '<a class="cd-back" href="#/practice">← All problems</a>' +
      '<div class="cd-pd-head"><div><div class="cd-pd-badges">' + diffPill(p.difficulty) + '<span class="cd-pill info">' + esc(p.topic) + '</span>' + (solved ? '<span class="cd-pill good">Solved ✓</span>' : '') + '</div>' +
      '<h1>' + esc(p.title) + '</h1><p class="cd-pd-id">' + esc(p.id) + ' · Function <code>' + esc(p.fn) + '()</code> · ' + (p.languages || []).map(langPill).join(' ') + '</p></div>' +
      '<button type="button" class="cd-star-btn' + (star ? ' on' : '') + '" data-cd="star" data-id="' + p.id + '">★ ' + (star ? 'Saved' : 'Bookmark') + '</button></div>' +
      '<div class="cd-pd-grid"><div class="cd-pd-left">' +
        '<div class="cd-tabs">' + [['desc', 'Description'], ['hints', 'Hints (' + p.hints.length + ')'], ['editorial', 'Editorial'], ['solutions', 'Solutions']].map(t => '<button type="button" class="cd-tab' + (tab === t[0] ? ' is-on' : '') + '" data-cd="ptab" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
        '<div class="cd-tab-body">' +
          (tab === 'desc' ? '<div class="cd-prose"><p>' + p.description + '</p>' +
            '<h4>🌍 Real-world example</h4><p>' + esc(p.realWorld) + '</p>' +
            '<div class="cd-io-grid"><div><h5>Input format</h5><p>' + esc(p.inputFmt) + '</p></div><div><h5>Output format</h5><p>' + esc(p.outputFmt) + '</p></div><div><h5>Constraints</h5><p>' + esc(p.constraints) + '</p></div></div>' +
            '<h4>Sample</h4><div class="cd-sample"><div><span>Input</span><code>' + esc(p.sample.input) + '</code></div><div><span>Output</span><code>' + esc(p.sample.output) + '</code></div><p>' + esc(p.sample.explain) + '</p></div></div>'
          : tab === 'hints' ? '<ol class="cd-hints">' + p.hints.map(h => '<li>' + esc(h) + '</li>').join('') + '</ol>'
          : tab === 'editorial' ? '<div class="cd-prose">' + p.editorial.map(x => '<p>' + esc(x) + '</p>').join('') + '<p class="cd-complexity"><strong>Time:</strong> ' + esc(p.complexity.time) + ' · <strong>Space:</strong> ' + esc(p.complexity.space) + '</p></div>'
          : '<div class="cd-solutions">' + Object.keys(p.solutions).map(l => '<h4>' + esc(C.learnLangById(l).name) + '</h4>' + codeBlock(p.solutions[l], l)).join('') + '</div>') +
        '</div>' +
      '</div>' +
      '<div class="cd-pd-right"><div class="cd-editor-card">' +
        '<div class="cd-editor-bar"><span class="cd-dot r"></span><span class="cd-dot y"></span><span class="cd-dot g"></span><strong>solution.js</strong><span class="cd-editor-hint">JavaScript · local sandbox</span></div>' +
        '<div id="cd-monaco-practice" class="cd-monaco-container"></div>' +
        '<div class="cd-editor-actions"><button type="button" class="btn btn-secondary btn-sm" id="cd-run">▶ Run tests</button><button type="button" class="btn btn-primary btn-sm" id="cd-submit">Submit</button><button type="button" class="btn btn-ghost btn-sm" id="cd-format">Format</button><button type="button" class="btn btn-ghost btn-sm" id="cd-reset">Reset</button><a class="btn btn-ghost btn-sm" id="cd-compiler-link" href="#/compiler?lang=javascript">Compiler ↗</a></div>' +
        '<div id="cd-results" class="cd-results" aria-live="polite">' + (state.practice.results ? resultsHtml(state.practice.results) : '<p class="cd-results-hint">Run sample tests, then Submit to run all ' + p.tests.length + ' cases (including hidden ones).</p>') + '</div>' +
      '</div></div></div></div>';
  }

  function resultsHtml(res) {
    if (!res) return '';
    const passed = res.results.filter(r => r.passed).length;
    const tone = res.status === 'Accepted' ? 'good' : res.status === 'Time Limit Exceeded' ? 'warn' : 'bad';
    return '<div class="cd-result-head ' + tone + '"><strong>' + esc(res.status) + '</strong><span>' + passed + '/' + res.results.length + ' passed · ' + C.fmtMs(res.ms) + '</span></div>' +
      '<ul class="cd-test-list">' + res.results.map((r, i) => '<li class="' + (r.passed ? 'pass' : 'fail') + '"><span>' + (r.passed ? '✓' : '✗') + '</span><div><strong>' + (r.hidden ? 'Hidden test #' + (i + 1) : esc(r.name)) + '</strong>' +
        (r.passed ? (r.hidden ? '<small>Passed</small>' : '<small>Got ' + esc(JSON.stringify(r.actual)) + '</small>') : '<small>' + (r.error ? esc(r.error) : 'Expected ' + esc(JSON.stringify(r.expected)) + ' but got ' + esc(JSON.stringify(r.actual))) + '</small>') + '</div></li>').join('') + '</ul>';
  }

  async function runProblem(p, submit) {
    const code = monacoEditor ? monacoEditor.getValue() : (state.practice.code || getDraft(p));
    setDraft(p.id, code);
    const box = document.getElementById('cd-results');
    if (box) box.innerHTML = '<div class="cd-mini-loading">Running tests in sandbox…</div>';
    const tests = submit ? p.tests : p.tests.filter(t => !t.hidden);
    const t0 = performance.now();
    const results = await C.runJsTests(code, p.fn, tests, 4000);
    const ms = Math.round(performance.now() - t0);
    const allPass = results.length && results.every(r => r.passed);
    const anyTle = results.some(r => /Time limit/i.test(r.error || ''));
    const anyErr = results.some(r => r.error && !/Time limit/i.test(r.error));
    const status = allPass ? 'Accepted' : anyTle ? 'Time Limit Exceeded' : anyErr ? 'Runtime Error' : 'Wrong Answer';
    const payload = { status: status, results: results, ms: ms };
    state.practice.results = payload;
    C.recordSubmission({ problemId: p.id, lang: 'javascript', status: status, ms: ms, source: 'local' });
    if (box) box.innerHTML = resultsHtml(payload);
    if (allPass && submit) toast('Accepted! Solution saved to your progress.', 'success');
    else if (submit) toast(status + ' — review the failing test.', 'warn');
  }

  /* ============================================================ DSA */
  function dsaHome() {
    const studied = C.store.get().lessonDone;
    const n = DSA.filter(t => studied['dsa:' + t.id]).length;
    return '<div class="cd-page"><div class="cd-hero"><span class="cd-eyebrow">DSA Mastery</span><h1>Data Structures &amp; Algorithms</h1><p class="cd-lead">The complete 40-topic syllabus — from complexity to segment trees and computational geometry. The 0–10,000 scale is an internal progression scale, not an objective difficulty score. Track topics as you study and practise related verified problems.</p>' +
      '<div class="cd-progress-wide"><div class="cd-progress-bar"><i style="width:' + Math.round(100 * n / DSA.length) + '%"></i></div><span>' + n + '/' + DSA.length + ' topics studied</span></div></div>' +
      '<div class="cd-dsa-grid">' + DSA.map(t => {
        const done = !!studied['dsa:' + t.id];
        const pc = (t.problems || []).length;
        return '<a class="cd-dsa-card' + (done ? ' is-done' : '') + '" href="#/dsa?id=' + t.id + '"><span class="cd-dsa-n">' + String(t.n).padStart(2, '0') + '</span><h3>' + esc(t.name) + '</h3><p>' + esc(t.intro.slice(0, 96)) + '…</p><div class="cd-dsa-meta"><span class="cd-pill ' + (t.level === 'Beginner' ? 'good' : t.level === 'Advanced' || t.level === 'Expert' ? 'bad' : 'warn') + '">' + esc(t.level) + '</span>' + (pc ? '<em>' + pc + ' problems</em>' : '') + (done ? '<em class="cd-dsa-check">✓ studied</em>' : '') + '</div></a>';
      }).join('') + '</div></div>';
  }

  function dsaTopic(id) {
    const t = C.dsaTopicById(id) || DSA[0];
    const related = C.dsaProblemsForTopic(t);
    const studied = !!C.store.get().lessonDone['dsa:' + t.id];
    return '<div class="cd-page cd-dsa-topic"><a class="cd-back" href="#/dsa">← DSA roadmap</a>' +
      '<div class="cd-dt-head"><span class="cd-eyebrow">Topic ' + t.n + ' / 40 · ' + esc(t.level) + '</span><h1>' + esc(t.name) + '</h1></div>' +
      '<div class="cd-dt-grid"><article class="cd-dt-body">' +
        '<section><h3>Introduction</h3><p>' + esc(t.intro) + '</p><p class="cd-why"><strong>Real-world use:</strong> ' + esc(t.why) + '</p></section>' +
        '<section><h3>Key ideas</h3><ul>' + t.points.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></section>' +
        '<section><h3>Step-by-step</h3><ol>' + t.steps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol></section>' +
        (t.pseudo ? '<section><h3>Pseudocode</h3>' + codeBlock(t.pseudo, 'text') + '</section>' : '') +
        (t.js ? '<section><h3>JavaScript implementation</h3>' + codeBlock(t.js, 'javascript') + '</section>' : '') +
        '<section class="cd-complexity"><h3>Complexity</h3><p><strong>Time:</strong> ' + esc(t.complexity.time) + ' · <strong>Space:</strong> ' + esc(t.complexity.space) + '</p></section>' +
        '<section><h3>Common mistakes</h3><ul class="cd-mistakes">' + t.mistakes.map(x => '<li>⚠️ ' + esc(x) + '</li>').join('') + '</ul></section>' +
        '<section><h3>Revision notes</h3><ul class="cd-revision">' + t.revision.map(x => '<li>✓ ' + esc(x) + '</li>').join('') + '</ul></section>' +
        (related.length ? '<section><h3>Practice problems</h3><div class="cd-related">' + related.map(p => '<a href="#/practice?id=' + p.id + '"><strong>' + esc(p.title) + '</strong><small>' + esc(p.difficulty) + ' · ' + esc(p.topic) + '</small></a>').join('') + '</div></section>' : '<section><p class="cd-note">Related problems for this advanced topic are added through the verified content pipeline.</p></section>') +
        '<button type="button" class="btn btn-primary" data-cd="dsa-done" data-id="' + t.id + '">' + (studied ? '✓ Marked studied' : 'Mark topic as studied') + '</button>' +
      '</article></div></div>';
  }

  /* ============================================================ COMPILER */
  const TEMPLATES = {
    javascript: '// JavaScript runs locally in a sandboxed Web Worker\nfunction main() {\n  console.log("Hello from ResumeHealth Compiler!");\n}\nmain();',
    python: '# Requires the Judge0 execution engine (JUDGE0_URL / key)\nprint("Hello from Python!")',
    java: 'class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from Java!");\n  }\n}',
    c: '#include <stdio.h>\nint main() {\n  printf("Hello from C!\\n");\n  return 0;\n}',
    cpp: '#include <iostream>\nint main() {\n  std::cout << "Hello from C++!\\n";\n  return 0;\n}',
    typescript: 'const msg: string = "Hello from TypeScript!";\nconsole.log(msg);',
    sql: 'CREATE TABLE IF NOT EXISTS t(id INTEGER, name TEXT);\nINSERT INTO t VALUES (1, "Ada");\nSELECT * FROM t;',
    php: '<?php echo "Hello from PHP!\\n";',
    go: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("Hello from Go!") }',
    kotlin: 'fun main(){ println("Hello from Kotlin!") }',
    dart: 'void main(){ print("Hello from Dart!"); }',
    rust: 'fn main(){ println!("Hello from Rust!"); }'
  };

  let monacoEditor = null;
  let monacoModel = null;

  function getMonacoLanguageId(langId) {
    const m = {
      javascript: 'javascript', typescript: 'typescript', python: 'python',
      java: 'java', c: 'c', cpp: 'cpp', csharp: 'csharp', php: 'php',
      go: 'go', kotlin: 'kotlin', dart: 'dart', rust: 'rust', sql: 'sql'
    };
    return m[langId] || 'javascript';
  }

  async function initMonaco(containerId, code, languageId) {
    return new Promise((resolve, reject) => {
      if (window.monaco) {
        createEditor();
        return;
      }
      window.require = window.require || {};
      window.require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.47.0/min/vs' } });
      window.require(['vs/editor/editor.main'], createEditor, (err) => reject(err));
      function createEditor() {
        const container = document.getElementById(containerId);
        if (!container) { reject(new Error('Container not found')); return; }
        const model = monaco.editor.createModel(code, getMonacoLanguageId(languageId));
        const editor = monaco.editor.create(container, {
          model: model,
          theme: document.documentElement.dataset.theme === 'dark' ? 'vs-dark' : 'light',
          automaticLayout: true,
          fontSize: 13,
          lineNumbers: 'on',
          minimap: { enabled: false },
          wordWrap: 'on',
          scrollBeyondLastLine: false,
        });
        monacoEditor = editor;
        monacoModel = model;
        resolve(editor);
      }
    });
  }

  function compilerView(params) {
    const cs = state.compiler;
    cs.lang = (params && params.get('lang')) || cs.lang || 'javascript';
    if (!cs.code || cs._lang !== cs.lang) { cs.code = TEMPLATES[cs.lang] || TEMPLATES.javascript; cs._lang = cs.lang; }
    const lang = C.learnLangById(cs.lang);
    return '<div class="cd-page cd-compiler"><div class="cd-hero sm"><span class="cd-eyebrow">Online Compiler</span><h1>Run code in 12 languages</h1><p class="cd-lead">JavaScript executes instantly in your browser sandbox. Other languages run on an isolated Judge0-compatible engine when the operator configures <code>JUDGE0_URL</code> and an API key — untrusted code never runs on the main application server.</p></div>' +
      '<div class="cd-compiler-grid"><div class="cd-editor-card big">' +
        '<div class="cd-editor-bar"><select id="cd-clang" class="cd-lang-select">' + C.LANGUAGES.map(l => '<option value="' + l.id + '"' + (cs.lang === l.id ? ' selected' : '') + '>' + esc(l.name) + (l.runnable === 'local' ? ' · local' : ' · server') + '</option>').join('') + '</select>' +
        '<span class="cd-engine-ver" id="cd-engine-ver">' + (cs.lang === 'javascript' ? 'Browser Worker · 4s limit' : 'Judge0 engine · configured server-side') + '</span></div>' +
        '<div id="cd-monaco" class="cd-monaco-container"></div>' +
        '<div class="cd-editor-actions"><button class="btn btn-primary btn-sm" id="cd-crun">▶ Run</button><button class="btn btn-secondary btn-sm" id="cd-cfmt">Format</button><button class="btn btn-ghost btn-sm" id="cd-creset">Reset</button><button class="btn btn-ghost btn-sm" id="cd-cdownload">Download</button><button class="btn btn-ghost btn-sm" id="cd-csave">Save</button></div>' +
        '<label class="cd-stdin"><span>Standard input (stdin)</span><textarea id="cd-cstdin" rows="3" placeholder="Input passed to the program…">' + esc(cs.stdin) + '</textarea></label>' +
      '</div>' +
      '<div class="cd-output-card"><div class="cd-editor-bar"><strong>Output</strong><span id="cd-cmeta" class="cd-engine-ver"></span></div><pre id="cd-cout" class="cd-cout">' + (cs.out ? esc(cs.out.stdout || cs.out.stderr || '') : 'Click Run to see output…') + '</pre>' +
      '<div id="cd-cerr" class="cd-cerr">' + (cs.out && cs.out.stderr ? esc(cs.out.stderr) : '') + '</div></div>' +
      '</div></div>';
  }

  async function runCompiler() {
    const langSel = document.getElementById('cd-clang');
    const stdinEl = document.getElementById('cd-cstdin');
    const lang = langSel.value;
    const code = monacoEditor ? monacoEditor.getValue() : (document.getElementById('cd-ccode') ? document.getElementById('cd-ccode').value : '');
    const stdin = stdinEl.value;
    state.compiler.lang = lang; state.compiler.code = code; state.compiler.stdin = stdin;
    const out = document.getElementById('cd-cout'), err = document.getElementById('cd-cerr'), meta = document.getElementById('cd-cmeta');
    out.textContent = 'Running…'; err.textContent = ''; meta.textContent = '';
    let res;
    if (lang === 'javascript') {
      res = await C.runJsProgram(code, stdin, 5000);
      state.compiler.out = res;
      out.textContent = res.stdout || '(no output)';
      err.textContent = res.error || '';
      meta.textContent = C.fmtMs(res.ms);
    } else {
      const l = C.learnLangById(lang);
      const r = await C.runOnServer(l.judge0, code, stdin);
      if (!r.ok) {
        const msg = (r.data && (r.data.error || r.data.message)) || r.error || 'Execution engine unavailable.';
        out.textContent = ''; err.textContent = /RUNNER_NOT_CONFIGURED|not configured/i.test(msg) ? 'The secure execution engine is not configured yet. JavaScript works locally; an administrator can add JUDGE0_URL and JUDGE0_API_KEY to enable ' + l.name + '. You can still edit and download your code.' : msg;
        state.compiler.out = { stderr: msg };
        return;
      }
      const d = r.data || {};
      const stdout = d.stdout || ''; const stderr = [d.stderr, d.compile_output].filter(Boolean).join('\n');
      state.compiler.out = { stdout: stdout, stderr: stderr };
      out.textContent = stdout || '(no output)';
      err.textContent = stderr;
      meta.textContent = [d.time ? C.fmtMs(Math.round(d.time * 1000)) : '', d.memory ? Math.round(d.memory / 1024) + ' MB' : ''].filter(Boolean).join(' · ');
    }
  }

  /* ============================================================ CODING DASHBOARD */
  function codingDashboard() {
    const s = C.store.get();
    const stats = C.stats(PROBLEMS, []);
    const daily = C.dailyChallenge(PROBLEMS);
    const recent = s.submissions.slice(0, 8);
    const next = PROBLEMS.find(p => !s.solved[p.id]) || PROBLEMS[0];
    const langRows = Object.keys(stats.langProgress).map(id => {
      const l = C.learnLangById(id); const lp = stats.langProgress[id];
      const total = PROBLEMS.filter(p => (p.languages || []).indexOf(id) >= 0).length || (id === 'javascript' ? PROBLEMS.length : 0);
      const pct = total ? Math.min(100, Math.round(100 * lp.solved / total)) : 0;
      return { id, name: l.name, color: l.color, solved: lp.solved, total, pct };
    }).filter(r => r.solved > 0 || r.id === 'javascript' || r.id === 'python');
    const dsaN = DSA.filter(t => s.lessonDone['dsa:' + t.id]).length;
    return '<div class="cd-page"><div class="cd-hero"><span class="cd-eyebrow">Developer Career Dashboard</span><h1>Your coding progress</h1><p class="cd-lead">Practice, DSA and compiler activity is saved in this browser. Connect it to your resume by adding completed projects and skills in the Resume Builder.</p></div>' +
      '<div class="cd-stat-grid">' +
        stat(stats.solved, 'Problems solved') + stat(stats.attempted, 'Attempted') + stat(stats.accuracy + '%', 'Submission accuracy') + stat('🔥 ' + stats.streak, 'Day streak') +
        stat(dsaN + '/' + DSA.length, 'DSA topics studied') + stat(stats.submissions, 'Submissions') +
      '</div>' +
      '<div class="cd-dash-grid"><div class="cd-dash-main">' +
        (daily ? '<div class="cd-daily"><div><span class="cd-eyebrow">Daily challenge</span><h3>' + esc(daily.title) + '</h3><p>' + esc(daily.topic) + ' · ' + esc(daily.difficulty) + '</p></div><a class="btn btn-primary btn-sm" href="#/practice?id=' + daily.id + '">Solve now →</a></div>' : '') +
        '<div class="cd-card"><div class="cd-card-head"><h3>Continue learning</h3><a href="#/practice" class="cd-link">All problems →</a></div>' +
          '<a class="cd-next" href="#/practice?id=' + next.id + '"><span class="cd-next-ico">▶</span><div><strong>' + esc(next.title) + '</strong><small>' + esc(next.topic) + ' · ' + esc(next.difficulty) + '</small></div><span class="cd-link">Start →</span></a></div>' +
        '<div class="cd-card"><div class="cd-card-head"><h3>Language progress</h3><a href="#/learn" class="cd-link">Learn a language →</a></div>' +
          langRows.map(r => '<div class="cd-lang-row"><span class="cd-lang-name"><i style="background:' + r.color + '"></i>' + esc(r.name) + '</span><div class="cd-mini-bar"><i style="width:' + r.pct + '%;background:' + r.color + '"></i></div><span class="cd-lang-num">' + r.solved + (r.total ? '/' + r.total : '') + '</span></div>').join('') +
        '</div>' +
        '<div class="cd-card"><div class="cd-card-head"><h3>Recent submissions</h3><a href="#/practice" class="cd-link">Practice →</a></div>' +
          (recent.length ? '<table class="cd-sub-table"><thead><tr><th>Problem</th><th>Language</th><th>Status</th><th>When</th></tr></thead><tbody>' + recent.map(r => { const p = C.problemById(r.problemId); return '<tr><td>' + (p ? '<a href="#/practice?id=' + p.id + '">' + esc(p.title) + '</a>' : esc(r.problemId || '—')) + '</td><td>' + esc(r.lang || '') + '</td><td><span class="cd-status ' + (r.status === 'Accepted' ? 'ok' : 'bad') + '">' + esc(r.status) + '</span></td><td>' + esc(C.fmtDate(r.at)) + '</td></tr>'; }).join('') + '</tbody></table>'
            : '<p class="cd-muted">No submissions yet. Solve your first problem to see history here.</p>') +
        '</div>' +
      '</div><aside class="cd-dash-side">' +
        '<div class="cd-card"><h3>DSA Mastery</h3><div class="cd-big-progress"><strong>' + Math.round(100 * dsaN / DSA.length) + '%</strong><div class="cd-progress-bar"><i style="width:' + Math.round(100 * dsaN / DSA.length) + '%"></i></div></div><p class="cd-muted">' + dsaN + ' of ' + DSA.length + ' topics studied.</p><a class="btn btn-secondary btn-sm" href="#/dsa">Open DSA roadmap</a> <a class="btn btn-secondary btn-sm" href="#/library">Study library &amp; interview kit</a></div>' +
        '<div class="cd-card"><h3>Career connection</h3><ul class="cd-check-list"><li>Solved problems build <strong>algorithmic skills</strong> for your resume.</li><li>Add finished projects from Learn to your Resume Builder.</li><li>Job descriptions link required skills to matching DSA topics.</li><li>Verified internships reward strong fundamentals.</li></ul><a class="btn btn-secondary btn-sm" href="#editor">Add skills to resume</a> <a class="btn btn-secondary btn-sm" href="#/jobs">Browse jobs</a></div>' +
      '</aside></div></div>';
  }
  function stat(v, l) { return '<div class="cd-stat"><strong>' + esc(String(v)) + '</strong><span>' + esc(l) + '</span></div>'; }

  /* ============================================================ ROUTER WIRING */
  function mount(view, html) { view.innerHTML = html; }

  RH2.register('learn', {
    title: 'Learn Programming',
    show(view, params) {
      const lang = (params && params.get('lang')) || null;
      const lesson = params && params.get('lesson');
      if (lang && lesson) mount(view, lessonView(lang, lesson));
      else if (lang) mount(view, learnPath(lang));
      else mount(view, learnHome());
      bindLearn(view);
    }
  });
  function bindLearn(view) {
    view.onclick = e => {
      const opt = e.target.closest('.cd-quiz-opt');
      if (opt) {
        const quizEl = opt.closest('.cd-quiz'); const qid = quizEl.dataset.quiz; const q = QUIZ[qid]; if (!q) return;
        quizEl.querySelectorAll('.cd-quiz-opt').forEach((o, i) => { o.disabled = true; o.classList.toggle('right', i === q.a); if (i === Number(opt.dataset.i) && i !== q.a) o.classList.add('wrong'); });
        const fb = quizEl.querySelector('.cd-quiz-fb'); fb.hidden = false;
        const correct = Number(opt.dataset.i) === q.a;
        fb.className = 'cd-quiz-fb ' + (correct ? 'ok' : 'bad');
        fb.textContent = (correct ? '✓ Correct. ' : '✗ Not quite. ') + q.why;
        C.saveQuiz(qid, correct ? 1 : 0, 1);
        return;
      }
      const b = e.target.closest('[data-cd]'); if (!b) return;
      if (b.dataset.cd === 'lesson-done') { C.markLesson(b.dataset.key, true); toast('Lesson marked complete.', 'success'); b.textContent = '✓ Completed'; }
      if (b.dataset.cd === 'try-compiler') { location.hash = '#/compiler?lang=' + (b.dataset.lang || 'javascript'); }
    };
  }

  RH2.register('practice', {
    title: 'Code Practice',
    show(view, params) {
      const id = params && params.get('id');
      if (id && C.problemById(id)) { state.practice.results = null; mount(view, problemDetail(C.problemById(id))); bindProblem(view, C.problemById(id)); }
      else { mount(view, practiceList(params)); bindList(view); }
    }
  });
  function bindList(view) {
    const f = state.practice;
    const q = view.querySelector('#cd-pq'), lang = view.querySelector('#cd-plang'), topic = view.querySelector('#cd-ptopic'), diff = view.querySelector('#cd-pdiff');
    if (q) q.addEventListener('input', RH2.debounce(() => { f.q = q.value; refreshList(view); }, 220));
    if (lang) lang.addEventListener('change', () => { f.lang = lang.value; refreshList(view); });
    if (topic) topic.addEventListener('change', () => { f.topic = topic.value; refreshList(view); });
    if (diff) diff.addEventListener('change', () => { f.diff = diff.value; refreshList(view); });
    view.onclick = e => {
      const star = e.target.closest('[data-cd="star"]');
      if (star) { e.preventDefault(); e.stopPropagation(); C.toggleStar(star.dataset.id); const on = C.isStarred(star.dataset.id); star.classList.toggle('on', on); star.textContent = on ? '★ Saved' : '★'; toast(on ? 'Bookmarked.' : 'Bookmark removed.', 'info'); return; }
      if (e.target.closest('#cd-pclear') || e.target.closest('#cd-pclear2')) { f.q = f.lang = f.topic = f.diff = ''; refreshList(view); }
    };
  }
  function refreshList(view) {
    const params = new URLSearchParams(location.hash.split('?')[1] || '');
    mount(view, practiceList(params)); bindList(view);
  }
  function bindProblem(view, p) {
    view.onclick = async e => {
      const tab = e.target.closest('[data-cd="ptab"]');
      if (tab) { state.practice.tab = tab.dataset.tab; const left = view.querySelector('.cd-pd-left'); if (left) { const tmp = document.createElement('div'); tmp.innerHTML = problemDetail(p); const fresh = tmp.querySelector('.cd-pd-left').innerHTML; left.innerHTML = fresh; bindProblemTabsOnly(view, p); } return; }
      const star = e.target.closest('[data-cd="star"]');
      if (star) { C.toggleStar(p.id); star.classList.toggle('on', C.isStarred(p.id)); star.textContent = C.isStarred(p.id) ? '★ Saved' : '★ Bookmark'; return; }
      if (e.target.closest('#cd-run')) { await runProblem(p, false); return; }
      if (e.target.closest('#cd-submit')) { await runProblem(p, true); return; }
      if (e.target.closest('#cd-format')) {
        if (monacoEditor) { monacoEditor.getAction('editor.action.formatDocument').run(); }
        return;
      }
      if (e.target.closest('#cd-reset')) {
        if (monacoEditor) { monacoEditor.setValue(p.starter || ''); monacoEditor.focus(); }
        state.practice.code = p.starter || '';
        state.practice.results = null;
        const r = document.getElementById('cd-results');
        if (r) r.innerHTML = '<p class="cd-results-hint">Reset to starter code.</p>';
        return;
      }
    };
    /* Initialize Monaco Editor for practice */
    initMonaco('cd-monaco-practice', state.practice.code || p.starter || '', 'javascript')
      .then(() => {
        if (monacoEditor) {
          monacoEditor.onDidChangeModelContent(() => {
            state.practice.code = monacoEditor.getValue();
          });
        }
      })
      .catch(err => console.error('Monaco practice init failed:', err));
  }
  function bindProblemTabsOnly() { /* content replaced; main view.onclick still handles via delegation on view */ }

  RH2.register('dsa', {
    title: 'DSA Mastery',
    show(view, params) {
      const id = params && params.get('id');
      if (id) mount(view, dsaTopic(id)); else mount(view, dsaHome());
      view.onclick = e => {
        const b = e.target.closest('[data-cd="dsa-done"]');
        if (b) { C.markLesson('dsa:' + b.dataset.id, true); b.textContent = '✓ Marked studied'; toast('Topic saved to your DSA progress.', 'success'); }
      };
    }
  });

  RH2.register('compiler', {
    title: 'Online Compiler',
    show(view, params) {
      mount(view, compilerView(params));
      bindCompiler(view);
      initMonaco('cd-monaco', state.compiler.code || TEMPLATES[state.compiler.lang] || TEMPLATES.javascript, state.compiler.lang)
        .then(() => {})
        .catch(err => console.error('Monaco init failed:', err));
    }
  });
  function bindCompiler(view) {
    const langSel = document.getElementById('cd-clang');
    const codeArea = document.getElementById('cd-monaco');
    const stdinEl = document.getElementById('cd-cstdin');

    view.onclick = async e => {
      if (e.target.closest('#cd-crun')) { await runCompiler(); return; }
      if (e.target.closest('#cd-cfmt')) {
        if (monacoEditor) { monacoEditor.getAction('editor.action.formatDocument').run(); }
        return;
      }
      if (e.target.closest('#cd-creset')) {
        const l = document.getElementById('cd-clang').value;
        const template = TEMPLATES[l] || '';
        if (monacoEditor) { monacoEditor.setValue(template); monacoEditor.focus(); }
        state.compiler.code = template;
        return;
      }
      if (e.target.closest('#cd-cdownload')) {
        const l = C.learnLangById(document.getElementById('cd-clang').value);
        const code = monacoEditor ? monacoEditor.getValue() : '';
        C.download(code, 'main.' + l.ext, 'text/plain');
        return;
      }
      if (e.target.closest('#cd-csave')) {
        const name = window.prompt('Save this code as:', state.compiler.name || 'my-code');
        if (name) {
          const code = monacoEditor ? monacoEditor.getValue() : '';
          C.saveCode(name, code, document.getElementById('cd-clang').value);
          state.compiler.name = name;
          toast('Saved in this browser.', 'success');
        }
        return;
      }
    };

    if (langSel) {
      langSel.addEventListener('change', async () => {
        const l = langSel.value;
        state.compiler.lang = l;
        if (monacoEditor && monacoModel) {
          monacoEditor.setValue(TEMPLATES[l] || '');
          monaco.editor.setModelLanguage(monacoModel, getMonacoLanguageId(l));
          monacoEditor.focus();
        }
        state.compiler.code = TEMPLATES[l] || '';
        state.compiler._lang = l;
        state.compiler.out = null;
        const out = document.getElementById('cd-cout');
        const err = document.getElementById('cd-cerr');
        const meta = document.getElementById('cd-cmeta');
        if (out) out.textContent = 'Click Run to see output…';
        if (err) err.textContent = '';
        if (meta) meta.textContent = '';
        const eng = document.getElementById('cd-engine-ver');
        if (eng) eng.textContent = (l === 'javascript' ? 'Browser Worker · 4s limit' : 'Judge0 engine · configured server-side');
      });
    }

    // Track Monaco editor changes
    if (monacoEditor) {
      monacoEditor.onDidChangeModelContent(() => {
        state.compiler.code = monacoEditor.getValue();
      });
    }
  }

  RH2.register('coding', { title: 'Coding Dashboard', show(view) { mount(view, codingDashboard()); } });
})();
