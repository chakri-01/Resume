/* ResumeHealth Coding — Study Material Library + Interview Kit (#/library).
   Searchable index over real content already in the platform (lessons, DSA
   topics, projects, syntax kits) plus original interview Q&A. Notes download
   generates Markdown from the actual authored content — never placeholder files. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const C = RH2.Coding;
  const esc = C.esc;

  const QA = [
    { track: 'DSA', q: 'What is the difference between an array and a linked list?', a: 'Arrays store elements contiguously, giving O(1) index access but O(n) middle insertion/deletion due to shifting. Linked lists store nodes with pointers, giving O(1) insert/delete once the position is known but O(n) random access.' },
    { track: 'DSA', q: 'Explain Big-O of binary search and why.', a: 'O(log n). Each comparison discards half of the remaining sorted range, so the range shrinks by a factor of two each step.' },
    { track: 'DSA', q: 'When would you use a hash map instead of an array?', a: 'When keys are non-integer, sparse, or values need O(1) average lookup by key (counting frequencies, caching, two-sum complements). Arrays are better for dense integer indices and order.' },
    { track: 'DSA', q: 'What is a stack vs a queue? Give one real use of each.', a: 'Stack is LIFO — used for function call frames, bracket matching and undo. Queue is FIFO — used for BFS, task scheduling and request buffers.' },
    { track: 'DSA', q: 'What is the two-pointer technique?', a: 'Two indices move through a sequence (from both ends or same direction) to solve pair/partition problems in O(n) that would naively take O(n²), e.g. pair sum in sorted arrays or in-place partition.' },
    { track: 'DSA', q: 'Explain dynamic programming in one paragraph.', a: 'DP solves problems with overlapping subproblems and optimal substructure by storing computed answers (top-down memoisation or bottom-up tables), turning exponential recursion into polynomial time.' },
    { track: 'DSA', q: 'What is a monotonic stack and when is it useful?', a: 'A stack kept in sorted order so each element is pushed and popped at most once; it finds the nearest greater/smaller element in O(n), used in next-greater-element and histogram-area problems.' },
    { track: 'DSA', q: 'How does a heap help Dijkstra’s algorithm?', a: 'A min-heap returns the unvisited vertex with the smallest tentative distance in O(log V), and decrease-key/insert operations keep relaxations efficient, yielding O((V+E) log V).' },
    { track: 'JavaScript', q: 'What is the event loop?', a: 'The event loop moves callbacks from the task/microtask queues to the call stack when it is empty, enabling non-blocking asynchronous behaviour despite a single main thread.' },
    { track: 'JavaScript', q: 'Difference between == and ===?', a: '== performs type coercion before comparison; === compares value and type without coercion. Prefer === to avoid surprising conversions.' },
    { track: 'JavaScript', q: 'What is a closure?', a: 'A function that remembers variables from its lexical scope even when executed outside that scope, enabling data privacy, factories and callbacks.' },
    { track: 'JavaScript', q: 'let, const and var differences?', a: 'var is function-scoped and hoisted; let/const are block-scoped with a temporal dead zone; const prevents reassignment (but not mutation of objects).' },
    { track: 'JavaScript', q: 'Explain Promise vs async/await.', a: 'A Promise represents a future value with .then/.catch; async/await lets asynchronous code read like synchronous try/catch while remaining non-blocking.' },
    { track: 'Python', q: 'List vs tuple vs set?', a: 'List: ordered mutable sequence. Tuple: ordered immutable sequence. Set: unordered collection of unique hashable elements with O(1) membership tests.' },
    { track: 'Python', q: 'What is a decorator?', a: 'A function that wraps another function to add behaviour (logging, caching, auth) without changing its source, using @decorator syntax.' },
    { track: 'Python', q: 'Explain GIL.', a: 'The Global Interpreter Lock serialises execution of Python bytecode in CPython, so CPU-bound Python threads do not run truly in parallel; use multiprocessing or native extensions for CPU parallelism.' },
    { track: 'Python', q: 'What is a generator?', a: 'A function using yield that produces values lazily one at a time, saving memory for large or infinite sequences.' },
    { track: 'Java', q: 'JDK vs JRE vs JVM?', a: 'JVM executes bytecode; JRE provides the JVM plus libraries to run Java; JDK adds compiler and tools to develop Java programs.' },
    { track: 'Java', q: 'What is the difference between an interface and an abstract class?', a: 'An interface defines a contract (and since Java 8 default methods); a class implements multiple interfaces but extends one abstract class, which can hold state and constructors.' },
    { track: 'Java', q: 'Explain HashMap working at a high level.', a: 'It hashes the key to a bucket index, stores entries (with chaining for collisions), and compares keys with equals; average get/put is O(1).' },
    { track: 'C/C++', q: 'Stack vs heap memory?', a: 'Stack holds local variables with automatic lifetime and fast allocation; heap holds dynamically allocated memory (malloc/new) that must be freed (free/delete) or managed by RAII/smart pointers.' },
    { track: 'C/C++', q: 'What is a pointer?', a: 'A variable storing a memory address; dereferencing accesses the value at that address. Pointer arithmetic and manual lifetime are common sources of bugs.' },
    { track: 'SQL', q: 'INNER JOIN vs LEFT JOIN?', a: 'INNER JOIN returns only matching rows from both tables; LEFT JOIN returns all left rows and matched right rows, with NULLs where there is no match.' },
    { track: 'SQL', q: 'What is an index and its trade-off?', a: 'An index (often a B-tree) speeds reads and joins but slows writes and uses storage; index columns used in WHERE/JOIN/ORDER BY selectively.' },
    { track: 'SQL', q: 'What is a window function?', a: 'A function like ROW_NUMBER, RANK or SUM OVER that computes across rows related to the current row without collapsing rows like GROUP BY.' },
    { track: 'OOP', q: 'Four pillars of OOP?', a: 'Encapsulation (hide state behind methods), Abstraction (expose essential behaviour), Inheritance (reuse/extend), Polymorphism (same interface, different implementations).' },
    { track: 'OOP', q: 'Composition over inheritance — why?', a: 'Composition builds behaviour from small reusable components and avoids fragile deep inheritance hierarchies; it is more flexible when behaviour varies independently.' },
    { track: 'Databases', q: 'ACID properties?', a: 'Atomicity (all or nothing), Consistency (valid state transitions), Isolation (concurrent transactions do not interfere), Durability (committed data survives failure).' },
    { track: 'Operating Systems', q: 'Process vs thread?', a: 'A process has its own memory space; threads within a process share memory but have separate stacks/registers, making threads lighter but requiring synchronisation.' },
    { track: 'Networks', q: 'TCP vs UDP?', a: 'TCP is connection-oriented, reliable and ordered (handshakes, retransmissions); UDP is connectionless, fast and best-effort, suited to DNS, streaming and games.' },
    { track: 'Software Engineering', q: 'What makes code testable?', a: 'Small single-responsibility units, explicit dependencies, pure functions where possible, avoiding global state, and clear interfaces so tests can arrange inputs and assert outputs.' }
  ];

  function buildIndex() {
    const items = [];
    C.LESSON_TOPICS.forEach(t => C.LEARN_LANGS.forEach(l => {
      items.push({ type: 'Lesson', title: l.name + ' · ' + t.title, body: t.intro + ' ' + t.syntax + ' ' + t.exercise, href: '#/learn?lang=' + l.id + '&lesson=' + t.id, tag: l.name });
    }));
    C.DSA_TOPICS.forEach(t => items.push({ type: 'DSA', title: t.name, body: t.intro + ' ' + t.points.join(' ') + ' ' + t.revision.join(' '), href: '#/dsa?id=' + t.id, tag: t.level, ref: t.id }));
    C.PROJECTS.forEach(p => items.push({ type: 'Project', title: p.title, body: p.brief + ' ' + p.req.join(' ') + ' ' + p.steps.join(' '), href: '#/learn', tag: p.level }));
    C.PROBLEMS.forEach(p => items.push({ type: 'Problem', title: p.title, body: p.description.replace(/<[^>]+>/g, ' ') + ' ' + p.tags.join(' '), href: '#/practice?id=' + p.id, tag: p.difficulty }));
    QA.forEach((q, i) => items.push({ type: 'Interview Q&A', title: q.q, body: q.a + ' ' + q.track, qaIndex: i, tag: q.track }));
    return items;
  }
  const INDEX = buildIndex();

  function qaCard(q, i) {
    return '<details class="cd-qa"><summary><span class="cd-qa-track">' + esc(q.track) + '</span> ' + esc(q.q) + '</summary><p>' + esc(q.a) + '</p><button type="button" class="btn btn-ghost btn-sm" data-lib="qa-md" data-i="' + i + '">Download answer (.md)</button></details>';
  }

  function renderLibrary(params) {
    const q = ((params && params.get('q')) || '').trim().toLowerCase();
    const cat = (params && params.get('cat')) || 'All';
    const cats = ['All', 'Lesson', 'DSA', 'Problem', 'Project', 'Interview Q&A'];
    const filtered = INDEX.filter(it => (cat === 'All' || it.type === cat) && (!q || (it.title + ' ' + it.body).toLowerCase().indexOf(q) >= 0));
    const qaList = (cat === 'All' || cat === 'Interview Q&A') && !q ? QA : QA.filter(x => (q ? (x.q + ' ' + x.a + ' ' + x.track).toLowerCase().indexOf(q) >= 0 : true));
    return '<div class="cd-page"><div class="cd-hero sm"><span class="cd-eyebrow">Study Material Library</span><h1>Notes, cheat sheets &amp; interview kit</h1>' +
      '<p class="cd-lead">Search ' + INDEX.length + ' indexed lessons, DSA topics, problems, projects and interview answers. Notes are generated from the same authored content you study — downloads contain real material, never empty placeholders.</p></div>' +
      '<div class="cd-lib-search"><input type="search" id="cd-lib-q" placeholder="Search e.g. binary search, closure, SQL join, recursion…" value="' + esc(q) + '">' +
      '<div class="cd-lib-cats">' + cats.map(c => '<button type="button" class="cd-lib-cat' + (cat === c ? ' is-on' : '') + '" data-lib="cat" data-cat="' + c + '">' + c + '</button>').join('') + '</div></div>' +
      '<div class="cd-lib-meta"><strong>' + filtered.length + '</strong> result' + (filtered.length === 1 ? '' : 's') + (q ? ' for “' + esc(q) + '”' : '') + '</div>' +
      '<div class="cd-lib-grid">' +
        filtered.slice(0, 60).map(it => it.qaIndex != null
          ? '<div class="cd-lib-item qa"><span class="cd-lib-type">' + esc(it.type) + '</span>' + qaCard(QA[it.qaIndex], it.qaIndex) + '</div>'
          : '<a class="cd-lib-item" href="' + it.href + '"><span class="cd-lib-type">' + esc(it.type) + ' · ' + esc(it.tag || '') + '</span><strong>' + esc(it.title) + '</strong><p>' + esc(it.body.slice(0, 150)) + '…</p><span class="cd-link">Open →</span></a>'
        ).join('') +
      '</div>' +
      (filtered.length > 60 ? '<p class="cd-muted">Showing first 60 matches — refine your search.</p>' : '') +
      '<h2 class="cd-h2">Interview question bank (' + QA.length + ')</h2>' +
      '<div class="cd-qa-list">' + qaList.map((x, i) => qaCard(x, QA.indexOf(x))).join('') + '</div>' +
      '<div class="cd-lib-actions"><button type="button" class="btn btn-secondary btn-sm" data-lib="all-md">Download full interview kit (.md)</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-lib="dsa-md">Download DSA revision notes (.md)</button></div>' +
      '</div>';
  }

  function qaMarkdown(q) { return '# ' + q.q + '\n\n**Track:** ' + q.track + '\n\n' + q.a + '\n'; }
  function allQaMarkdown() { return '# ResumeHealth Interview Kit\n\n' + QA.map((q, i) => '## ' + (i + 1) + '. [' + q.track + '] ' + q.q + '\n\n' + q.a + '\n').join('\n'); }
  function dsaMarkdown() {
    return '# DSA Mastery — Revision Notes\n\n' + C.DSA_TOPICS.map(t =>
      '## ' + t.n + '. ' + t.name + ' (' + t.level + ')\n\n' + t.intro + '\n\n**Why:** ' + t.why + '\n\n' +
      '**Key points**\n' + t.points.map(p => '- ' + p).join('\n') + '\n\n' +
      (t.pseudo ? '**Pseudocode**\n```\n' + t.pseudo + '\n```\n\n' : '') +
      '**Complexity:** ' + t.complexity.time + ' time · ' + t.complexity.space + ' space\n\n' +
      '**Common mistakes**\n' + t.mistakes.map(m => '- ⚠️ ' + m).join('\n') + '\n\n' +
      '**Revision**\n' + t.revision.map(r => '- ✓ ' + r).join('\n') + '\n'
    ).join('\n---\n\n');
  }

  RH2.register('library', {
    title: 'Study Library',
    show(root, params) {
      let current = params || new URLSearchParams();
      function paint() {
        root.innerHTML = renderLibrary(current);
        const input = root.querySelector('#cd-lib-q');
        if (input) input.addEventListener('input', RH2.debounce(() => {
          const cat = (root.querySelector('.cd-lib-cat.is-on') || {}).dataset ? root.querySelector('.cd-lib-cat.is-on').dataset.cat : 'All';
          current = new URLSearchParams({ q: input.value, cat: cat });
          paint();
          const ni = root.querySelector('#cd-lib-q');
          if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); }
        }, 220));
        root.querySelectorAll('[data-lib="cat"]').forEach(b => b.addEventListener('click', () => {
          const q = (root.querySelector('#cd-lib-q') || {}).value || '';
          current = new URLSearchParams({ q: q, cat: b.dataset.cat });
          paint();
        }));
        root.querySelectorAll('[data-lib="qa-md"]').forEach(b => b.addEventListener('click', () => {
          const q = QA[Number(b.dataset.i)];
          C.download(qaMarkdown(q), 'interview-' + q.track.toLowerCase().replace(/[^a-z]/g, '') + '.md', 'text/markdown');
        }));
        const all = root.querySelector('[data-lib="all-md"]');
        if (all) all.addEventListener('click', () => C.download(allQaMarkdown(), 'ResumeHealth-Interview-Kit.md', 'text/markdown'));
        const dsa = root.querySelector('[data-lib="dsa-md"]');
        if (dsa) dsa.addEventListener('click', () => C.download(dsaMarkdown(), 'DSA-Revision-Notes.md', 'text/markdown'));
      }
      paint();
    }
  });
})();
