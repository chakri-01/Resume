/* ResumeHealth V2 — resume engine part 4: skill-gap analysis with learning
   roadmaps, and portfolio data + self-contained URL encoding. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const D = RH2.data || {};
  const E = RH2.engine = RH2.engine || {};

  /* ---------------- learning roadmaps ({s} is replaced by the skill name) ---------------- */
  const ROADMAPS = {
    language: [
      { title: 'Syntax & core concepts', detail: 'Learn {s} basics: variables, types, control flow, functions and collections. Write 10–15 small programs without copy-paste.' },
      { title: 'Build something real', detail: 'Create a small CLI or mini-app in {s} that reads input, applies logic and writes output. Put it on GitHub with a clear README.' },
      { title: 'Idioms, testing & interviews', detail: 'Practise {s} idioms, error handling and unit tests. Solve 25 easy/medium problems and be ready to explain trade-offs aloud.' }
    ],
    frontend: [
      { title: 'Fundamentals of {s}', detail: 'Read the official docs and build 2 tiny UI demos covering the 80% you will use daily.' },
      { title: 'Integrate into one project', detail: 'Rebuild a familiar screen with {s}: responsive layout, states (loading/empty/error) and keyboard access.' },
      { title: 'Production polish', detail: 'Add tests, measure Lighthouse or bundle size, and document what {s} solved compared with the alternative.' }
    ],
    backend: [
      { title: '{s} basics', detail: 'Understand what {s} is for, install it, and build a hello-world CRUD endpoint or script from the official tutorial.' },
      { title: 'Build an API with persistence', detail: 'Create a small REST API using {s}: validation, error handling, auth basics and a real database.' },
      { title: 'Harden & deploy', detail: 'Add tests, logging, environment config and deploy. Explain how {s} handles errors, scaling and security.' }
    ],
    database: [
      { title: '{s} foundations', detail: 'Learn {s} data models, basic syntax and when to use it. Practise 15–20 focused exercises.' },
      { title: 'Design & query', detail: 'Model a realistic schema (users, orders, products) in {s}, write joins/aggregations and optimise one slow query.' },
      { title: 'Reliability & interviews', detail: 'Study indexes, transactions, normalisation and backup basics. Be ready for scenario questions on {s}.' }
    ],
    core: [
      { title: '{s} essentials', detail: 'Study {s} with one structured resource. Write short notes and explain each concept in your own words.' },
      { title: 'Practice deliberately', detail: 'Solve 20–30 problems focused on {s}, starting easy. After each, state time/space complexity and one alternative approach.' },
      { title: 'Mock interviews', detail: 'Do timed {s} problems aloud, then review model solutions. Track accuracy and speed weekly.' }
    ],
    data: [
      { title: '{s} fundamentals', detail: 'Learn {s} concepts through a hands-on course. Re-implement every example on a small public dataset.' },
      { title: 'End-to-end mini project', detail: 'Collect, clean, analyse and present a dataset using {s}. Publish a notebook/report with 3 clear findings.' },
      { title: 'Model, evaluate & explain', detail: 'Apply {s} to a prediction or analytics task: measure results honestly, note limitations and present it to a non-technical reader.' }
    ],
    cloud: [
      { title: '{s} basics', detail: 'Learn what {s} does, its core services/practices and the free tier. Follow the official getting-started guide.' },
      { title: 'Deploy a real app', detail: 'Host a small app or automate a workflow with {s}. Use environment secrets — never hard-code credentials.' },
      { title: 'Operate & document', detail: 'Add monitoring, backups and a rollback plan. Write an architecture note with a diagram and cost estimate.' }
    ],
    mobile: [
      { title: '{s} essentials', detail: 'Set up the toolchain and build 2 small screens with navigation and state.' },
      { title: 'Ship a complete mini-app', detail: 'Build an app that calls an API, handles loading/errors and stores data locally using {s}.' },
      { title: 'Polish & publish', detail: 'Improve accessibility and performance, add tests, and prepare store screenshots or an installable demo.' }
    ],
    design: [
      { title: '{s} foundations', detail: 'Learn {s} principles: layout, hierarchy, colour, type and accessibility.' },
      { title: 'Redesign a real flow', detail: 'Pick an everyday app and redesign one flow with {s}. Show before/after and explain three decisions.' },
      { title: 'Case study', detail: 'Turn the redesign into a portfolio case study: problem, research, iterations, outcome and what you would test next.' }
    ],
    marketing: [
      { title: '{s} fundamentals', detail: 'Learn {s} terminology, channels and metrics. Follow one credible course or handbook.' },
      { title: 'Run a small campaign', detail: 'Plan and execute a tiny campaign or audit with {s}: goal, audience, content, budget and tracking.' },
      { title: 'Report the numbers', detail: 'Present results in {s} terms (reach, CTR, conversion, CAC) and what you would change in the next iteration.' }
    ],
    business: [
      { title: '{s} basics', detail: 'Learn the core concepts of {s} and the vocabulary used by the teams you want to join.' },
      { title: 'Apply it to a case', detail: 'Analyse a real company or dataset using {s}. Show your assumptions, calculations and recommendation.' },
      { title: 'Tool + communication', detail: 'Practise {s} in a spreadsheet or standard tool, then present your findings in a one-page memo or deck.' }
    ],
    qa: [
      { title: '{s} fundamentals', detail: 'Learn test types, test-case design and defect reporting around {s}.' },
      { title: 'Test a real app', detail: 'Write and execute a test plan for a small app using {s}. Log bugs clearly and automate the repetitive checks.' },
      { title: 'Build a QA portfolio', detail: 'Publish sample test cases, a bug report and an automation script that demonstrate {s}.' }
    ],
    security: [
      { title: '{s} basics', detail: 'Learn core security concepts for {s}: threats, controls and responsible practice.' },
      { title: 'Hands-on lab', detail: 'Complete legal practice labs (e.g. TryHackMe / OWASP Juice Shop) for {s} and write short findings.' },
      { title: 'Prove it', detail: 'Document a threat model or capture-the-flag write-up for {s} — only test systems you own or are authorised to test.' }
    ],
    soft: [
      { title: 'Understand {s}', detail: 'Learn what strong {s} looks like and why employers ask for it.' },
      { title: 'Practise weekly', detail: 'Find 2–3 real situations to practise {s}, then note what happened and what you would do differently.' },
      { title: 'Collect proof', detail: 'Ask a peer or mentor for feedback and add a concrete example of {s} to your resume or interview stories.' }
    ]
  };

  function resourcesFor(skill) {
    if (D.RESOURCES && D.RESOURCES[skill] && D.RESOURCES[skill].length) return D.RESOURCES[skill].slice(0, 3);
    const cat = E.skillCategory ? E.skillCategory(skill) : 'soft';
    const catRes = (D.CATEGORY_RESOURCES && D.CATEGORY_RESOURCES[cat]) || [];
    if (catRes.length) return catRes.slice(0, 3);
    return [{ title: 'roadmap.sh — community roadmaps', url: 'https://roadmap.sh/' }, { title: 'freeCodeCamp — free courses', url: 'https://www.freecodecamp.org/learn/' }];
  }
  function roadmapFor(skill) {
    const cat = E.skillCategory ? E.skillCategory(skill) : 'soft';
    const tpl = ROADMAPS[cat] || ROADMAPS.soft;
    return tpl.map(step => ({ title: step.title.replace(/\{s\}/g, skill), detail: step.detail.replace(/\{s\}/g, skill) }));
  }

  function analyzeSkillGap(profile, roleId, completedList) {
    const p = profile || {};
    const role = (D.ROLE_BY_ID || {})[roleId] || (D.ROLES || [])[0];
    const doneSet = {};
    (completedList || []).forEach(s => { doneSet[String(s)] = true; });
    if (!role) return null;
    const haveSet = {};
    (p.skills || []).forEach(s => { haveSet[s] = true; });
    const required = role.skills || [];
    const bonus = role.bonus || [];
    const have = required.filter(s => haveSet[s]);
    const missingAll = required.filter(s => !haveSet[s]);
    const extra = (p.skills || []).filter(s => required.indexOf(s) < 0 && bonus.indexOf(s) < 0);
    const bonusHave = bonus.filter(s => haveSet[s]);
    const bonusMissing = bonus.filter(s => !haveSet[s]);

    /* completed learning counts toward readiness, weighted at 50% of a demonstrated skill */
    const doneInMissing = missingAll.filter(s => doneSet[s]);
    const matchPercent = required.length ? Math.round(100 * (have.length / required.length)) : 0;
    const adjustedPercent = required.length ? Math.min(100, Math.round(100 * (have.length + doneInMissing.length * 0.5) / required.length)) : 0;
    const readiness = adjustedPercent >= 80 ? 'Job-ready' : adjustedPercent >= 60 ? 'Nearly there' : adjustedPercent >= 35 ? 'Building foundations' : 'Starting out';

    const missing = missingAll.map((skill, i) => {
      const rank = i / Math.max(1, missingAll.length - 1);
      return {
        skill: skill, category: E.skillCategory ? E.skillCategory(skill) : 'soft', categoryLabel: (D.CATEGORY_LABELS || {})[E.skillCategory ? E.skillCategory(skill) : 'soft'] || '',
        priority: i < 4 ? 'high' : rank < 0.7 ? 'medium' : 'low', order: i + 1,
        completed: Boolean(doneSet[skill]), resources: resourcesFor(skill), roadmap: roadmapFor(skill)
      };
    });
    const high = missing.filter(m => m.priority === 'high' && !m.completed);

    /* category chart: coverage per category in the role profile */
    const catMap = {};
    required.forEach(sk => {
      const c = E.skillCategory ? E.skillCategory(sk) : 'soft';
      catMap[c] = catMap[c] || { key: c, label: (D.CATEGORY_LABELS || {})[c] || c, total: 0, have: 0 };
      catMap[c].total++;
      if (haveSet[sk] || doneSet[sk]) catMap[c].have++;
    });
    const chart = Object.keys(catMap).map(k => {
      const c = catMap[k];
      return { key: c.key, label: c.label, total: c.total, have: c.have, value: Math.round(100 * c.have / c.total) };
    }).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    /* secondary chart: priority mix */
    const priorityChart = [
      { label: 'High priority gaps', value: missing.filter(m => m.priority === 'high').length, tone: 'bad' },
      { label: 'Medium priority', value: missing.filter(m => m.priority === 'medium').length, tone: 'warn' },
      { label: 'Nice to have', value: missing.filter(m => m.priority === 'low').length, tone: 'ok' },
      { label: 'Already have', value: have.length, tone: 'good' }
    ];

    const pool = missing.filter(m => !m.completed);
    const stages = [
      { stage: 'Stage 1 · Foundations', weeks: 'Weeks 1–2', goal: 'Close the highest-priority basics and prove them with a tiny deliverable.', skills: pool.slice(0, Math.min(3, pool.length)).map(m => m.skill) },
      { stage: 'Stage 2 · Build & practise', weeks: 'Weeks 3–4', goal: 'Apply the next skills together in one small project and collect feedback.', skills: pool.slice(3, Math.min(6, pool.length)).map(m => m.skill) },
      { stage: 'Stage 3 · Portfolio & interviews', weeks: 'Weeks 5–6', goal: 'Polish the project, quantify outcomes, and practise explaining every skill aloud.', skills: pool.slice(6, Math.min(10, pool.length)).map(m => m.skill) }
    ];
    const plan = stages.filter(st => st.skills.length);
    if (!plan.length) {
      plan.push({ stage: 'Maintain & deepen', weeks: 'Ongoing', goal: have.length === required.length ? 'You cover every core skill for this role. Add one advanced bonus skill and a quantified project, then practise interviews.' : 'Finish the skills you have started and add proof of each to your resume.', skills: [] });
    }

    return {
      role: { id: role.id, name: role.name, field: role.field, icon: role.icon, summary: role.summary },
      matchPercent: matchPercent, adjustedPercent: adjustedPercent, readiness: readiness,
      have: have, missing: missing, bonusHave: bonusHave, bonusMissing: bonusMissing, bonus: bonus, extra: extra,
      completedCount: doneInMissing.length, totalSkills: required.length,
      chart: chart, priorityChart: priorityChart, priorityCounts: { high: high.length, done: doneInMissing.length },
      plan: plan, engine: 'local', generatedAt: Date.now()
    };
  }

  /* =====================================================================
     PORTFOLIO DATA
     ===================================================================== */
  function splitTitleOrg(title) {
    const raw = String(title || '').trim();
    const m = raw.match(/^(.{2,60}?)\s+[—–-]\s+(.{2,80})$/);
    if (m) return { title: m[1].trim(), org: m[2].trim() };
    return { title: raw, org: '' };
  }
  function buildPortfolioData(profile, opts) {
    const p = profile || {};
    const o = opts || {};
    const h = p.header || {};
    const links = h.links || [];
    const projectEntries = (p.entries.projects || []).concat(p.entries.hackathons || []);
    const projects = projectEntries.map(e => {
      const parts = splitTitleOrg(e.title || 'Project');
      const desc = (e.bullets || []).join(' ');
      const techInHead = parts.org && /,|\/|·/.test(parts.org) ? parts.org : '';
      const techFromDesc = E.detectSkills([e.title, desc].join(' '));
      return {
        name: parts.title || 'Project', tech: (techInHead || techFromDesc.slice(0, 5).join(', ')), desc: desc,
        link: (E.parseLinks((e.bullets || []).join(' ')) || [])[0] || '', dates: e.dates || ''
      };
    }).filter(x => x.name && (x.desc || x.tech));
    const experience = (p.entries.experience || []).concat(p.entries.internships || []).map(e => {
      const parts = splitTitleOrg(e.title || '');
      return { title: parts.title, org: parts.org || e.org || '', dates: e.dates || '', bullets: (e.bullets || []).slice(0, 4) };
    });
    const education = (p.entries.education || []).map(e => { const parts = splitTitleOrg(e.title || ''); return { degree: parts.title, school: parts.org || e.org || '', dates: e.dates || '', detail: (e.bullets || []).join(' · ') }; });
    const certs = (p.lists.certifications || []).concat(p.lists.achievements || []).slice(0, 8);
    const firstSentence = String(p.sections.summary || '').trim().split(/(?<=[.!?])\s+/)[0] || '';
    return {
      v: 1, name: h.fullName || o.name || 'Your Name', role: h.jobTitle || o.role || 'Professional',
      tagline: o.tagline || firstSentence || 'I build thoughtful, reliable work and keep learning in public.',
      about: p.sections.summary || '',
      email: h.email || '', phone: h.phone || '', location: h.location || '', links: links.slice(0, 5),
      skills: (p.skills || []).slice(0, 22), projects: projects.slice(0, 6), experience: experience.slice(0, 5), education: education.slice(0, 3), certifications: certs,
      availability: o.availability || 'Open to opportunities',
      design: o.design || 'emerald', accent: o.accent || '#0f8a5f', font: o.font || 'sans', theme: o.theme === 'dark' ? 'dark' : 'light',
      updatedAt: new Date().toISOString().slice(0, 10)
    };
  }
  function encodePortfolio(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodePortfolio(str) {
    try {
      const s = String(str || '').trim();
      if (!s || s.length > 24000) return null;
      const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
      const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const obj = JSON.parse(new TextDecoder().decode(bytes));
      return obj && typeof obj === 'object' && obj.name ? obj : null;
    } catch (e) { return null; }
  }
  function portfolioUrl(data) {
    const base = location.origin + location.pathname.replace(/[^/]*$/, '');
    return base + 'portfolio.html#d=' + encodePortfolio(data);
  }

  Object.assign(E, { ROADMAPS, resourcesFor, roadmapFor, analyzeSkillGap, buildPortfolioData, encodePortfolio, decodePortfolio, portfolioUrl });
})();
