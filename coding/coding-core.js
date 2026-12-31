/* ResumeHealth Coding Platform — core: constants, local progress store,
   sandboxed JavaScript judge (Web Worker + hard timeout) and runner client.
   No external dependencies. Progress works signed-out in localStorage and
   mirrors to RH2.db when the user is signed in. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const C = RH2.Coding = RH2.Coding || {};

  C.VERSION = '1.0.0';
  C.STORE_KEY = 'rh-coding-v1';

  /* 12 supported languages. `judge0` ids are best-effort for Judge0 CE; the
     execution engine reports the actual compiler/runtime version. */
  C.LANGUAGES = [
    { id: 'c', name: 'C', ext: 'c', judge0: 50, runnable: 'server', color: '#2b6cb0' },
    { id: 'cpp', name: 'C++', ext: 'cpp', judge0: 54, runnable: 'server', color: '#00599c' },
    { id: 'csharp', name: 'C#', ext: 'cs', judge0: 52, runnable: 'server', color: '#68217a' },
    { id: 'java', name: 'Java', ext: 'java', judge0: 62, runnable: 'server', color: '#b07219' },
    { id: 'python', name: 'Python 3', ext: 'py', judge0: 71, runnable: 'server', color: '#3572A5' },
    { id: 'javascript', name: 'JavaScript', ext: 'js', judge0: 63, runnable: 'local', color: '#d4b830' },
    { id: 'typescript', name: 'TypeScript', ext: 'ts', judge0: 74, runnable: 'server', color: '#3178c6' },
    { id: 'sql', name: 'SQL (SQLite)', ext: 'sql', judge0: 82, runnable: 'server', color: '#e38c00' },
    { id: 'php', name: 'PHP', ext: 'php', judge0: 68, runnable: 'server', color: '#777bb4' },
    { id: 'go', name: 'Go', ext: 'go', judge0: 60, runnable: 'server', color: '#00add8' },
    { id: 'kotlin', name: 'Kotlin', ext: 'kt', judge0: 78, runnable: 'server', color: '#7f52ff' },
    { id: 'dart', name: 'Dart', ext: 'dart', judge0: 91, runnable: 'server', color: '#00b4ab' },
    { id: 'rust', name: 'Rust', ext: 'rs', judge0: 73, runnable: 'server', color: '#dea584' }
  ];
  C.langById = id => C.LANGUAGES.filter(l => l.id === id)[0] || C.LANGUAGES[4];

  C.DIFFICULTIES = ['Beginner', 'Easy', 'Medium', 'Hard', 'Advanced', 'Expert'];
  C.DIFF_TONE = { Beginner: 'good', Easy: 'good', Medium: 'warn', Hard: 'bad', Advanced: 'bad', Expert: 'bad' };

  /* Programming-practice topics (Part 1). */
  C.PRACTICE_TOPICS = [
    'Basic programming', 'Variables & data types', 'Operators', 'Conditional statements', 'Loops',
    'Functions', 'Recursion', 'Arrays', 'Strings', 'Searching', 'Sorting', 'Mathematics',
    'Number theory', 'Patterns', 'Object-oriented programming', 'File handling',
    'Exception handling', 'SQL', 'Real-world tasks'
  ];

  /* ---------------- local progress store ---------------- */
  const DEFAULT_STORE = {
    v: 1,
    solved: {},          /* problemId -> { at, lang, attempts, bestMs } */
    attempted: {},       /* problemId -> { at, lang, status } */
    stars: {},           /* bookmarked problem ids */
    submissions: [],     /* {id, at, problemId, lang, status, ms, source:'local'|'server'} */
    codeSaves: {},       /* compiler saves keyed by name */
    streak: { count: 0, lastDay: '' },
    quiz: {},            /* lessonId -> {score, total, at} */
    lessonDone: {}       /* lessonId -> true */
  };

  function readStore() {
    try {
      const raw = localStorage.getItem(C.STORE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STORE));
      const parsed = JSON.parse(raw) || {};
      return Object.assign(JSON.parse(JSON.stringify(DEFAULT_STORE)), parsed);
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_STORE)); }
  }
  let store = readStore();
  function persist() {
    try { localStorage.setItem(C.STORE_KEY, JSON.stringify(store)); } catch (e) { /* full */ }
    try { if (RH2.db && RH2.auth && RH2.auth.currentUser && RH2.auth.currentUser()) RH2.db.save('code_progress', { title: 'Coding progress', data: store }).catch(() => {}); } catch (e) { /* signed-out is fine */ }
  }
  C.store = {
    get() { return store; },
    reload() { store = readStore(); return store; },
    reset() { store = JSON.parse(JSON.stringify(DEFAULT_STORE)); persist(); return store; }
  };

  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  C.todayKey = () => dayKey();

  function bumpStreak() {
    const today = dayKey();
    if (store.streak.lastDay === today) return store.streak.count;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yesterday = dayKey(y);
    store.streak.count = store.streak.lastDay === yesterday ? store.streak.count + 1 : 1;
    store.streak.lastDay = today;
    return store.streak.count;
  }

  C.recordSubmission = function (rec) {
    const id = 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const row = Object.assign({ id: id, at: new Date().toISOString() }, rec);
    store.submissions.unshift(row);
    if (store.submissions.length > 200) store.submissions.length = 200;
    const pid = row.problemId;
    if (pid) {
      const prev = store.attempted[pid] || { attempts: 0 };
      store.attempted[pid] = { at: row.at, lang: row.lang, status: row.status, attempts: (prev.attempts || 0) + 1 };
      if (row.status === 'Accepted') {
        const wasSolved = !!store.solved[pid];
        store.solved[pid] = { at: row.at, lang: row.lang, attempts: store.attempted[pid].attempts, bestMs: row.ms || null };
        if (!wasSolved) bumpStreak();
      }
    }
    bumpStreak();
    persist();
    return row;
  };

  C.toggleStar = function (pid) {
    if (store.stars[pid]) delete store.stars[pid]; else store.stars[pid] = { at: new Date().toISOString() };
    persist();
    return !!store.stars[pid];
  };
  C.isStarred = pid => !!store.stars[pid];

  C.markLesson = function (id, done) {
    if (done === false) delete store.lessonDone[id]; else store.lessonDone[id] = { at: new Date().toISOString() };
    persist();
  };
  C.saveQuiz = function (lessonId, score, total) {
    store.quiz[lessonId] = { score: score, total: total, at: new Date().toISOString() };
    persist();
  };
  C.saveCode = function (name, code, lang) {
    store.codeSaves[name] = { code: code, lang: lang, at: new Date().toISOString() };
    persist();
  };

  C.stats = function (allProblems, dsaProblems) {
    const solvedIds = Object.keys(store.solved);
    const attemptedIds = Object.keys(store.attempted);
    const accepted = store.submissions.filter(s => s.status === 'Accepted').length;
    const totalSubs = store.submissions.length;
    const langProgress = {};
    C.LANGUAGES.forEach(l => { langProgress[l.id] = { solved: 0, attempted: 0 }; });
    solvedIds.forEach(id => { const p = (allProblems || []).find(x => x.id === id); const l = (store.solved[id].lang || (p && p.languages && p.languages[0]) || 'javascript'); if (langProgress[l]) langProgress[l].solved++; });
    attemptedIds.forEach(id => { const l = (store.attempted[id] && store.attempted[id].lang) || 'javascript'; if (langProgress[l]) langProgress[l].attempted++; });
    return {
      solved: solvedIds.length,
      attempted: attemptedIds.length,
      submissions: totalSubs,
      accepted: accepted,
      accuracy: totalSubs ? Math.round(100 * accepted / totalSubs) : 0,
      streak: store.streak.count || 0,
      stars: Object.keys(store.stars).length,
      langProgress: langProgress,
      dsaSolved: solvedIds.filter(id => (dsaProblems || []).some(p => p.id === id)).length
    };
  };

  /* Deterministic daily challenge from a problem list. */
  C.dailyChallenge = function (problems) {
    if (!problems || !problems.length) return null;
    const d = new Date();
    const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    return problems[seed % problems.length];
  };

  /* ---------------- utilities ---------------- */
  C.esc = (RH2.esc) || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); };
  C.uid = (RH2.uid) || (p => p + Math.random().toString(36).slice(2, 8));
  C.fmtMs = ms => (ms == null ? '—' : (ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(2) + ' s'));
  C.fmtDate = iso => { try { return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; } };

  C.download = function (text, filename, mime) {
    try {
      const blob = text instanceof Blob ? text : new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    } catch (e) { /* ignore */ }
  };

  /* ---------------- sandboxed JavaScript judge ----------------
     User code runs inside a Blob Web Worker (separate thread). The main
     thread terminates the worker on timeout, so infinite loops cannot hang
     the page. The worker has no network or DOM access. */
  C.runJsTests = function (code, entry, tests, timeoutMs) {
    return new Promise(resolve => {
      const results = [];
      let idx = 0;
      const limit = timeoutMs || 4000;
      const workerSrc = [
        'self.onmessage = function(e){',
        '  var code = e.data.code, entry = e.data.entry, args = e.data.args;',
        '  try {',
        '    var factory = new Function(code + ";\\nreturn (typeof " + entry + " !== \'undefined\') ? " + entry + " : (typeof self[entry] !== \'undefined\' ? self[entry] : null);");',
        '    var fn = factory();',
        '    if (typeof fn !== "function") throw new Error("Function \'" + entry + "\' is not defined. Make sure your solution defines it.");',
        '    var t0 = (self.performance && performance.now) ? performance.now() : Date.now();',
        '    var out = fn.apply(null, args || []);',
        '    var t1 = (self.performance && performance.now) ? performance.now() : Date.now();',
        '    self.postMessage({ ok:true, value: out, ms: Math.max(0, t1 - t0) });',
        '  } catch (err) { self.postMessage({ ok:false, error: String(err && err.message || err) }); }',
        '};'
      ].join('\n');
      const blob = new Blob([workerSrc], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      let worker = null, timer = null;
      function cleanup() { if (timer) clearTimeout(timer); if (worker) { try { worker.terminate(); } catch (e) {} } URL.revokeObjectURL(url); }
      function runOne() {
        if (idx >= tests.length) { cleanup(); resolve(results); return; }
        const t = tests[idx++];
        try { worker = new Worker(url); } catch (e) { results.push({ name: t.name || ('Test ' + idx), passed: false, expected: t.expected, actual: null, error: 'Worker unavailable', hidden: !!t.hidden, ms: 0 }); return runOne(); }
        let settled = false;
        timer = setTimeout(() => {
          if (settled) return; settled = true;
          results.push({ name: t.name || ('Test ' + idx), passed: false, expected: t.expected, actual: null, error: 'Time limit exceeded (' + limit + ' ms)', hidden: !!t.hidden, ms: limit });
          try { worker.terminate(); } catch (e) {}
          runOne();
        }, limit);
        worker.onmessage = ev => {
          if (settled) return; settled = true; clearTimeout(timer);
          const d = ev.data || {};
          if (!d.ok) results.push({ name: t.name || ('Test ' + idx), passed: false, expected: t.expected, actual: null, error: d.error, hidden: !!t.hidden, ms: 0 });
          else {
            const passed = C.deepEqual(d.value, t.expected);
            results.push({ name: t.name || ('Test ' + idx), passed: passed, expected: t.expected, actual: d.value, error: '', mismatch: !passed, hidden: !!t.hidden, ms: Math.round(d.ms || 0) });
          }
          try { worker.terminate(); } catch (e) {}
          runOne();
        };
        worker.onerror = ev => {
          if (settled) return; settled = true; clearTimeout(timer);
          results.push({ name: t.name || ('Test ' + idx), passed: false, expected: t.expected, actual: null, error: ev.message || 'Runtime error', hidden: !!t.hidden, ms: 0 });
          try { worker.terminate(); } catch (e) {}
          runOne();
        };
        worker.postMessage({ code: code, entry: entry, args: t.args || [] });
      }
      runOne();
    });
  };

  C.deepEqual = function (a, b) {
    if (a === b) return true;
    if (typeof a !== typeof b) {
      /* tolerate numeric strings */
      if (typeof a === 'number' && typeof b === 'string' && String(a) === b.trim()) return true;
      if (typeof b === 'number' && typeof a === 'string' && a.trim() === String(b)) return true;
      return false;
    }
    if (a == null || b == null) return a === b;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!C.deepEqual(a[i], b[i])) return false;
      return true;
    }
    if (typeof a === 'object') {
      const ka = Object.keys(a), kb = Object.keys(b);
      if (ka.length !== kb.length) return false;
      for (const k of ka) if (!C.deepEqual(a[k], b[k])) return false;
      return true;
    }
    return false;
  };

  /* Run a whole JavaScript program (compiler) with captured console. */
  C.runJsProgram = function (code, stdin, timeoutMs) {
    return new Promise(resolve => {
      const limit = timeoutMs || 5000;
      const lines = String(stdin || '').split('\n');
      const workerSrc = [
        'var __lines = ' + JSON.stringify(lines) + '; var __li = 0;',
        'function input(p){ if(p!==undefined) console.log(p); return __lines[__li++] || ""; }',
        'function readline(){ return __lines[__li++] || ""; }',
        'var __logs=[];',
        'var console = { log:function(){ __logs.push(Array.prototype.map.call(arguments, fmt).join(" ")); }, error:function(){ __logs.push(Array.prototype.map.call(arguments, fmt).join(" ")); }, warn:function(){ __logs.push(Array.prototype.map.call(arguments, fmt).join(" ")); }, info:function(){ __logs.push(Array.prototype.map.call(arguments, fmt).join(" ")); } };',
        'function fmt(x){ if (typeof x === "string") return x; try { return JSON.stringify(x); } catch(e){ return String(x); } }',
        'self.onmessage = function(e){',
        '  var t0=(self.performance&&performance.now)?performance.now():Date.now();',
        '  try { (new Function("input","readline","console", e.data.code))(input, readline, console);',
        '    var t1=(self.performance&&performance.now)?performance.now():Date.now();',
        '    self.postMessage({ ok:true, stdout: __logs.join("\\n"), ms: Math.round(t1-t0) });',
        '  } catch(err) { var t2=Date.now(); self.postMessage({ ok:false, stdout: __logs.join("\\n"), error: String(err && err.message || err), ms: Math.round(t2-t0) }); }',
        '};'
      ].join('\n');
      const blob = new Blob([workerSrc], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      let done = false;
      const timer = setTimeout(() => { if (done) return; done = true; try { worker.terminate(); } catch (e) {} URL.revokeObjectURL(url); resolve({ ok: false, stdout: '', stderr: 'Time limit exceeded (' + limit + ' ms)', ms: limit }); }, limit);
      worker.onmessage = ev => { if (done) return; done = true; clearTimeout(timer); try { worker.terminate(); } catch (e) {} URL.revokeObjectURL(url); resolve(ev.data); };
      worker.onerror = ev => { if (done) return; done = true; clearTimeout(timer); try { worker.terminate(); } catch (e) {} URL.revokeObjectURL(url); resolve({ ok: false, stdout: '', stderr: ev.message || 'Runtime error', ms: 0 }); };
      worker.postMessage({ code: code });
    });
  };

  /* Server runner client (Judge0 proxy). */
  C.runOnServer = async function (languageId, code, stdin) {
    if (!RH2.api) return { ok: false, error: 'API client unavailable.' };
    return RH2.api('/api/run', { method: 'POST', body: { language: languageId, code: code, stdin: stdin || '' }, timeout: 30000 });
  };

  /* Code formatting: tiny safe indentation normaliser (no parser dependency). */
  C.formatCode = function (code, lang) {
    let s = String(code || '').replace(/\t/g, '  ');
    const lines = s.split('\n');
    let depth = 0;
    const out = [];
    const open = /[{(\[]/g, close = /[})\]]/g;
    for (let raw of lines) {
      const line = raw.trim();
      if (!line) { out.push(''); continue; }
      const startsClose = /^[})\]]/.test(line);
      let indent = depth - (startsClose ? 1 : 0);
      indent = Math.max(0, indent);
      out.push('  '.repeat(indent) + line);
      const opens = (line.match(open) || []).length;
      const closes = (line.match(close) || []).length;
      depth = Math.max(0, depth + opens - closes - (startsClose ? 0 : 0));
    }
    return out.join('\n');
  };
})();
