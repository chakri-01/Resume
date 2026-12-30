/* ResumeHealth V3 — AI Resume Writer + AI Resume Improver (#/writer).
   Honesty contract: the local engine only reorganises and strengthens facts the user provides;
   it never invents employers, degrees, dates or metrics (unknowns become explicit [placeholders]).
   When a server AI provider is configured (/api/ai), the same form can optionally use it;
   keys stay on the server and every AI result is still grounded in the supplied facts. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const esc = RH2.esc;

  /* =====================================================================
     1. LOCAL WRITING ENGINE
     ===================================================================== */

  const STRONG_VERBS = [
    [/^(responsible for|duties included|duties include|tasked with|involved in|in charge of)\s*/i, ''],
    [/^worked on\s+/i, 'Delivered '],
    [/^worked with\s+/i, 'Collaborated with '],
    [/^helped (to )?/i, 'Supported '],
    [/^assisted (in|with)?\s*/i, 'Contributed to '],
    [/^used\s+/i, 'Applied '],
    [/^did\s+/i, 'Completed '],
    [/^made\s+/i, 'Built '],
    [/^got\s+/i, 'Achieved '],
    [/^was responsible for\s+/i, 'Owned '],
    [/^i\s+(worked|helped|was|did|made|used|got)\s*/i, '']
  ];
  const VERB_BY_KEYWORD = [
    [/design|ui|ux|interface|figma|wireframe/i, 'Designed'],
    [/develop|code|build|implement|react|java|python|api|software|app|website/i, 'Built'],
    [/lead|manage|mentor|team|coordinate|organi[sz]e/i, 'Led'],
    [/analy|data|research|insight|report|metric/i, 'Analysed'],
    [/improve|optim|increase|reduce|grow|scale|performance/i, 'Improved'],
    [/test|qa|quality|debug|fix/i, 'Tested and improved'],
    [/deploy|devops|cloud|aws|docker|pipeline/i, 'Deployed'],
    [/document|write|content|technical writing/i, 'Wrote'],
    [/sell|sales|client|customer|negotiat/i, 'Grew'],
    [/teach|train|present|workshop/i, 'Trained']
  ];
  const FILLER = /\b(various|several|many|different|etc\.?|a lot of|lots of|stuff|things|very|really|just|quite|basically|actually)\b/gi;
  const METRIC_RE = /\d|%|percent|₹|\$|€|£|lakh|crore|million|thousand/i;

  function cleanLine(s) {
    return String(s || '').replace(/^[\s•\-–—*·\d.)]+/, '').replace(/\s+/g, ' ').trim();
  }
  function factLines(facts) {
    return String(facts || '').split(/\n+|(?<=[.;])\s+/).map(cleanLine).filter(l => l.length >= 4).slice(0, 6);
  }
  function hasMetric(s) { return METRIC_RE.test(String(s || '')); }
  function ensurePeriod(s) { s = String(s || '').trim(); if (!s) return s; return /[.!?]$/.test(s) ? s : s + '.'; }
  function capFirst(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  const STRONG_VERB_SET = new Set(['built', 'developed', 'created', 'designed', 'implemented', 'led', 'managed', 'improved', 'delivered', 'launched', 'shipped', 'automated', 'analysed', 'analyzed', 'optimized', 'optimised', 'resolved', 'wrote', 'documented', 'tested', 'deployed', 'configured', 'integrated', 'mentored', 'coordinated', 'achieved', 'reduced', 'increased', 'grew', 'refactored', 'debugged', 'presented', 'trained', 'supported', 'collaborated', 'contributed', 'completed', 'applied', 'owned', 'maintained', 'enhanced', 'streamlined', 'established', 'drove', 'executed', 'engineered', 'programmed', 'customized', 'customised', 'migrated', 'monitored', 'secured', 'validated', 'produced', 'published', 'researched', 'evaluated', 'recommended', 'negotiated', 'closed', 'exceeded', 'generated', 'captured', 'organised', 'organized', 'planned', 'prioritized', 'prioritised', 'communicated', 'partnered', 'assisted']);

  function dePassive(s) {
    let t = String(s || '');
    t = t.replace(/^the\s+([a-z0-9-]+)\s+was\s+([a-z]+ed)\s+by\s+(me|us|the team)\b[,.]?\s*/i, '$2 the $1; ');
    t = t.replace(/^([a-z0-9-]+)\s+was\s+([a-z]+ed)\s+by\s+(me|us|the team)\b[,.]?\s*/i, '$2 the $1; ');
    return t;
  }
  /* Replace vague filler with explicit placeholders instead of deleting the object. */
  function cleanFiller(s) {
    return String(s || '')
      .replace(/\b(a lot of|lots of)\b/gi, 'multiple')
      .replace(/\bvarious\s+(things|tasks|items|aspects|features)?/gi, 'multiple [specific items — add real details]')
      .replace(/\bmany\s+(things|tasks|items|features)?/gi, 'multiple [specific items — add real details]')
      .replace(/\bstuff\b/gi, '[specific work items]')
      .replace(/\bthings\b/gi, '[specific items]')
      .replace(/\b(very|really|just|quite|basically|actually)\b/gi, '')
      .replace(/\s{2,}/g, ' ').replace(/\s+([.,;])/g, '$1');
  }

  function strongStart(line) {
    let s = String(line || '').trim();
    /* Drop leading first-person + weak auxiliary ("I was", "We "), then apply opener rules. */
    s = s.replace(/^(i|we)\s+(was|were|am|been)\s+/i, '').replace(/^(i|we)\s+/i, '');
    s = dePassive(s);
    for (const [re, rep] of STRONG_VERBS) { if (re.test(s)) { s = s.replace(re, rep); break; } }
    s = s.replace(/\s+/g, ' ').trim();
    const firstWord = (s.match(/^[A-Za-z][A-Za-z-]*/) || [''])[0].toLowerCase();
    if (!STRONG_VERB_SET.has(firstWord)) {
      let verb = 'Delivered';
      for (const [re, v] of VERB_BY_KEYWORD) { if (re.test(s)) { verb = v; break; } }
      s = verb + ' ' + s.replace(/^(the|a|an)\s+/i, '');
    } else {
      s = capFirst(s);
    }
    return ensurePeriod(s);
  }

  function metricPlaceholder(line) {
    if (hasMetric(line)) return '';
    return ' [add a real result, e.g. “' + (/design|ui|ux/i.test(line) ? 'reduced task completion time by 25%' : /data|analy/i.test(line) ? 'improved reporting time by 30%' : 'improved performance by 20%') + '” — only if true]';
  }

  function bulletVariants(line, skills) {
    const base = strongStart(line).replace(/\.$/, '');
    const techList = (skills || []).slice(0, 3);
    const tech = techList.join(', ');
    const ph = metricPlaceholder(line);
    const firstTech = techList[0] || '';
    const hasTech = firstTech ? new RegExp(firstTech.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(base) : true;
    const techClause = tech && !hasTech ? ' using ' + tech : '';
    const v1 = ensurePeriod(base + ph);
    const v2 = ensurePeriod(capFirst(base) + techClause + ph);
    const shortBase = capFirst(base.split(/[,;]/)[0]);
    const v3 = ensurePeriod(shortBase + ph);
    return [v1, v2, v3].filter((v, i, a) => v && a.indexOf(v) === i);
  }

  function yearsPhrase(y) {
    y = String(y || '').trim();
    if (!y || y === 'fresher') return 'motivated entry-level professional';
    if (y === '0-1') return 'early-career professional with hands-on project experience';
    if (y === '1-3') return 'professional with 1–3 years of experience';
    if (y === '3-6') return 'professional with 3–6 years of experience';
    if (y === '6+') return 'senior professional with 6+ years of experience';
    return y;
  }

  function buildSummary(o) {
    const role = o.role || 'the target role';
    const skills = (o.skillsList || []).slice(0, 6);
    const skillTxt = skills.length ? ' Skilled in ' + skills.slice(0, 5).join(', ') + (skills.length > 5 ? ', and more' : '') + '.' : '';
    const facts = factLines(o.facts);
    const factTxt = facts.length ? ' ' + ensurePeriod(facts[0].replace(/\.$/, '')) : '';
    const yp = yearsPhrase(o.years);
    const a = ensurePeriod(capFirst(yp) + ' targeting a ' + role + ' role.' + skillTxt + factTxt + ' Known for clear communication, reliable delivery and a willingness to learn.');
    const b = ensurePeriod(role + ' with ' + (o.years && o.years !== 'fresher' ? o.years.replace('-', '–') + ' years’ ' : '') + 'hands-on experience across ' + (skills.slice(0, 3).join(', ') || 'real projects') + '.' + (facts[0] ? ' ' + capFirst(facts[0].replace(/\.$/, '')) + '.' : ' [Add one sentence about your strongest project or result.]') + ' Focused on measurable outcomes and clean, maintainable work.');
    const c = ensurePeriod('Curious and disciplined ' + role.toLowerCase() + ' candidate who turns requirements into working outcomes using ' + (skills.slice(0, 4).join(', ') || 'practical tools') + '.' + (facts[0] ? ' Recent work: ' + facts[0].replace(/\.$/, '') + '.' : '') + ' Seeking a team where ownership and continuous learning matter.');
    return [
      { title: 'Balanced professional summary', text: a },
      { title: 'Achievement-led summary', text: b },
      { title: 'Concise / fresher-friendly summary', text: c }
    ];
  }

  function buildObjective(o) {
    const role = o.role || 'the target role';
    const skills = (o.skillsList || []).slice(0, 4).join(', ');
    const facts = factLines(o.facts);
    return [
      { title: 'Career objective', text: ensurePeriod('Seeking a ' + role + ' position where I can apply ' + (skills || 'my technical and problem-solving skills') + ' to real products, learn from an experienced team and contribute from day one.') },
      { title: 'Project-focused objective', text: ensurePeriod('To grow as a ' + role + ' by working on meaningful problems; I bring hands-on project experience' + (facts[0] ? ' including ' + facts[0].replace(/\.$/, '').toLowerCase() : '') + ' and a strong foundation in ' + (skills || 'core fundamentals') + '.') },
      { title: 'Fresher objective', text: ensurePeriod('Entry-level ' + role + ' candidate with project and internship experience, strong fundamentals in ' + (skills || 'the required tools') + ', and the discipline to learn quickly and deliver reliable work.') }
    ];
  }

  function buildBullets(o, kind) {
    const lines = factLines(o.facts);
    const src = lines.length ? lines : [o.facts].map(cleanLine).filter(Boolean);
    if (!src.length) {
      return [{ title: 'Add your facts first', text: 'Write one line per responsibility or project — what you did, with what, and any result. Example: “Built a React dashboard used by 40 students to track assignments.” The writer turns each line into strong bullets.' }];
    }
    const groups = src.slice(0, 4).map((ln, i) => {
      const vs = bulletVariants(ln, o.skillsList);
      return { title: (kind === 'project' ? 'Project' : 'Experience') + ' bullet set ' + (i + 1), text: vs[0] };
    });
    /* Three full variants, each with one bullet per fact line. */
    const variants = [0, 1, 2].map(v => ({
      title: ['Strong & direct', 'Tool/impact focused', 'Concise'][v] + ' (' + src.length + ' bullet' + (src.length === 1 ? '' : 's') + ')',
      text: src.map(ln => bulletVariants(ln, o.skillsList)[v] || bulletVariants(ln, o.skillsList)[0]).join('\n')
    }));
    return variants.concat(groups.slice(0, 2));
  }

  function buildAbout(o) {
    const role = o.role || 'professional';
    const skills = (o.skillsList || []).slice(0, 5).join(', ');
    const facts = factLines(o.facts);
    return [
      { title: 'About / profile paragraph', text: ensurePeriod(capFirst(role) + ' who enjoys turning ambiguous problems into clear, working solutions. ' + (skills ? 'Comfortable with ' + skills + '. ' : '') + (facts[0] ? capFirst(facts[0].replace(/\.$/, '')) + '. ' : '') + 'Values honest communication, steady delivery and continuous improvement.') },
      { title: 'Shorter about paragraph', text: ensurePeriod(capFirst(role) + ' with practical experience in ' + (skills || 'building and improving projects') + '. ' + (facts[0] ? capFirst(facts[0].replace(/\.$/, '')) + '. ' : '') + 'Looking for a team where good work is noticed and learning never stops.') }
    ];
  }

  function localGenerate(opts) {
    const o = opts || {};
    o.skillsList = Array.isArray(o.skillsList) ? o.skillsList : String(o.skills || '').split(/[,;|\n]+/).map(s => s.trim()).filter(Boolean);
    const type = o.type || 'summary';
    let variants = [];
    if (type === 'summary') variants = buildSummary(o);
    else if (type === 'objective') variants = buildObjective(o);
    else if (type === 'experience') variants = buildBullets(o, 'experience');
    else if (type === 'project') variants = buildBullets(o, 'project');
    else if (type === 'about') variants = buildAbout(o);
    else if (type === 'skills') {
      const sug = suggestSkills(o.skillsList, o.role);
      variants = [{ title: 'Cleaned skills line', text: o.skillsList.join(', ') }, { title: 'Consider adding (only if true)', text: sug.join(', ') || 'No extra suggestions — your list already covers the common role skills.' }];
    }
    return { ok: true, engine: 'local', variants: variants, note: 'Written by the on-device engine using only the facts you entered. Bracketed placeholders must be replaced with real details or removed.' };
  }

  /* =====================================================================
     2. SKILL SUGGESTIONS
     ===================================================================== */
  const SKILL_BUCKETS = [
    [/front[- ]?end|react|angular|vue|ui developer|web developer/i, ['React', 'TypeScript', 'JavaScript (ES6+)', 'HTML5', 'CSS3', 'Tailwind CSS', 'Next.js', 'Redux', 'Jest', 'Responsive Design', 'Web Accessibility', 'Git']],
    [/back[- ]?end|java|spring/i, ['Java', 'Spring Boot', 'SQL', 'REST API', 'Microservices', 'Hibernate', 'Maven', 'JUnit', 'Docker', 'Git']],
    [/python|data scien|data analy|machine learning|ai\b|ml\b/i, ['Python', 'Pandas', 'NumPy', 'SQL', 'scikit-learn', 'Data Visualization', 'Jupyter', 'Statistics', 'Git', 'Machine Learning']],
    [/full[- ]?stack|node/i, ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'MongoDB', 'PostgreSQL', 'REST API', 'Docker', 'Git']],
    [/devops|cloud|aws|azure|gcp|sre/i, ['AWS', 'Docker', 'Kubernetes', 'CI/CD', 'Linux', 'Terraform', 'Jenkins', 'Python', 'Monitoring', 'Git']],
    [/cyber|security|soc/i, ['Cybersecurity', 'Network Security', 'SIEM', 'Penetration Testing', 'Python', 'Linux', 'Incident Response', 'OWASP', 'Git']],
    [/ui\/ux|ux|product design|figma/i, ['Figma', 'User Research', 'Wireframing', 'Prototyping', 'Design Systems', 'Usability Testing', 'HTML', 'CSS', 'Interaction Design']],
    [/data engineer|big data/i, ['Python', 'SQL', 'Apache Spark', 'Kafka', 'Airflow', 'Data Warehousing', 'ETL', 'AWS', 'Docker']],
    [/android|kotlin|mobile/i, ['Kotlin', 'Android SDK', 'Jetpack Compose', 'REST API', 'Firebase', 'Git', 'Material Design']],
    [/ios|swift/i, ['Swift', 'SwiftUI', 'Xcode', 'REST API', 'Core Data', 'Git', 'App Store Connect']]
  ];
  const GENERIC_SKILLS = ['Communication', 'Teamwork', 'Problem Solving', 'Git', 'Microsoft Excel', 'Time Management'];

  function suggestSkills(current, role) {
    const have = new Set((current || []).map(s => String(s).toLowerCase().trim()).filter(Boolean));
    const out = [];
    const add = s => { if (!have.has(s.toLowerCase()) && out.indexOf(s) < 0) out.push(s); };
    const r = String(role || '');
    let matched = false;
    SKILL_BUCKETS.forEach(([re, list]) => { if (re.test(r)) { matched = true; list.forEach(add); } });
    if (!matched) GENERIC_SKILLS.forEach(add);
    GENERIC_SKILLS.slice(0, 3).forEach(add);
    return out.slice(0, 12);
  }

  /* =====================================================================
     3. WEAK-SENTENCE DETECTION + IMPROVER
     ===================================================================== */
  const WEAK_OPENERS = [
    [/^responsible for\b/i, '“Responsible for” describes a duty, not an achievement. Start with a strong action verb.'],
    [/^worked on\b/i, '“Worked on” is vague. Name what you built, changed or delivered.'],
    [/^helped (to |with )?/i, '“Helped” undersells your contribution. Say what you actually did.'],
    [/^assisted (in|with)?\b/i, '“Assisted” is passive. Use an action verb and your specific contribution.'],
    [/^duties included\b/i, '“Duties included” reads like a job description. Rewrite as accomplishments.'],
    [/^tasked with\b/i, '“Tasked with” is passive. Show ownership with an active verb.'],
    [/^involved in\b/i, '“Involved in” is vague about your role. State your direct contribution.']
  ];
  const WEAK_WORDS = [
    [/\b(various|several|many)\b/i, 'Vague quantifier — name the number or scope.'],
    [/\betc\.?\b/i, '“etc.” looks unfinished — list the key items or remove it.'],
    [/\b(a lot of|lots of)\b/i, 'Use a concrete number instead of “a lot of”.'],
    [/\b(stuff|things)\b/i, '“Stuff/things” is too informal and vague.'],
    [/\b(very|really|just|quite)\b/i, 'Filler word — remove it to sound confident.']
  ];

  function splitSentences(text) {
    const raw = String(text || '');
    const parts = raw.match(/[^.!?\n]+(?:[.!?]+|\n+|$)/g) || [];
    return parts.map(p => {
      const lead = (p.match(/^\s*/) || [''])[0];
      const tail = (p.match(/\s*$/) || [''])[0];
      const core = p.slice(lead.length, p.length - tail.length);
      return { lead: lead, core: core, tail: tail, text: core.trim() };
    }).filter(s => s.text.length > 0);
  }

  function detectIssues(sentence) {
    const s = String(sentence || '').trim();
    const openerProbe = s.replace(/^(i|we)\s+(was|were|am|been)\s+/i, '').replace(/^(i|we)\s+/i, '');
    const issues = [];
    WEAK_OPENERS.forEach(([re, why]) => { if (re.test(openerProbe)) issues.push({ code: 'weak_opener', label: 'Weak opener', why: why }); });
    WEAK_WORDS.forEach(([re, why]) => { if (re.test(s)) issues.push({ code: 'vague_word', label: 'Vague wording', why: why }); });
    if (/\b(was|were|been|being)\s+\w+ed\b/i.test(s)) issues.push({ code: 'passive', label: 'Passive voice', why: 'Passive voice hides who did the work. Rewrite with an active verb.' });
    if (/\bI\b|\bme\b|\bmy\b|\bwe\b|\bour\b/i.test(s)) issues.push({ code: 'first_person', label: 'First person', why: 'Resume bullets normally omit “I/me/my” and start with the verb.' });
    const words = s.split(/\s+/).filter(Boolean).length;
    if (words > 42) issues.push({ code: 'too_long', label: 'Too long', why: 'At ' + words + ' words this sentence is hard to scan. Split it into two bullets.' });
    if (words >= 8 && !hasMetric(s)) issues.push({ code: 'no_metric', label: 'No measurable result', why: 'Add a real number, percentage, scale or outcome if you have one — never invent it.' });
    if (/\b(worked|did|made|used)\b/i.test(s) && !issues.some(i => i.code === 'weak_opener')) issues.push({ code: 'weak_verb', label: 'Weak verb', why: '“Worked/did/made/used” is generic. Choose a specific action verb.' });
    return issues;
  }

  function improveSentence(sentence) {
    const original = String(sentence || '').trim();
    const issues = detectIssues(original);
    const suggestions = [];
    /* 1. Rule-based strong rewrite. */
    let r1 = cleanFiller(original);
    r1 = strongStart(r1);
    if (!hasMetric(r1) && r1.split(/\s+/).length >= 8) r1 = r1.replace(/\.$/, '') + metricPlaceholder(r1);
    suggestions.push(r1);
    /* 2. Tightened version: split long sentences at commas/and. */
    let r2 = cleanFiller(original);
    r2 = r2.replace(/\s+and\s+/i, '; ').replace(/\s*,\s*/g, ', ');
    r2 = strongStart(r2);
    if (r2.length > 150) r2 = r2.split(/;|,/)[0].trim();
    r2 = ensurePeriod(r2);
    if (suggestions.indexOf(r2) < 0) suggestions.push(r2);
    /* 3. Impact-first template. */
    const verb = (function () { for (const [re, v] of VERB_BY_KEYWORD) if (re.test(original)) return v; return 'Delivered'; })();
    const topic = cleanLine(original.replace(/^(i|we)\s+/i, '').replace(/^(responsible for|worked on|helped with?|assisted with?|duties included|tasked with|involved in)\s*/i, ''));
    const shortTopic = topic.split(/[,;.]/)[0].slice(0, 90);
    let r3 = ensurePeriod(verb + ' ' + shortTopic.replace(/^(the|a|an)\s+/i, '').replace(/\.$/, '') + (hasMetric(original) ? '' : metricPlaceholder(original)));
    if (suggestions.indexOf(r3) < 0) suggestions.push(r3);
    return { original: original, issues: issues, suggestions: suggestions.slice(0, 3), explanation: issues.map(i => i.why).join(' ') || 'This sentence is already fairly strong; the alternatives tighten wording and impact.' };
  }

  function findWeakSentences(text) {
    return splitSentences(text).map((seg, index) => {
      const sentence = seg.text;
      const issues = detectIssues(sentence);
      if (!issues.length) return null;
      const imp = improveSentence(sentence);
      return { index: index, sentence: sentence, issues: issues, suggestion: imp.suggestions[0], alternatives: imp.suggestions, explanation: imp.explanation };
    }).filter(Boolean);
  }

  function applyAccepted(text, decisions) {
    const segs = splitSentences(text);
    const map = decisions || {};
    return segs.map((seg, i) => {
      const choice = map[i];
      if (choice && typeof choice === 'string' && choice.trim()) return seg.lead + choice.trim() + (/\n$/.test(seg.tail) ? '\n' : '');
      return seg.lead + seg.core + seg.tail;
    }).join('');
  }

  /* =====================================================================
     4. OPTIONAL SERVER AI
     ===================================================================== */
  let aiPromise = null;
  function aiAvailable() {
    if (!aiPromise) aiPromise = RH2.health().then(h => Boolean(h && h.ai && h.ai.configured)).catch(() => false);
    return aiPromise;
  }
  async function aiGenerate(opts) {
    const o = opts || {};
    const sys = 'You are an honest resume writer. Use ONLY the facts the user provides. Never invent employers, dates, degrees, metrics or skills. If a result is unknown, insert a clear placeholder in square brackets. Return exactly 3 variants separated by a line containing only ===VARIANT===. No commentary.';
    const user = 'Document type: ' + o.type + '\nTarget role: ' + (o.role || '') + '\nExperience level: ' + (o.years || '') + '\nSkills: ' + ((o.skillsList || []).join(', ')) + '\nTone: ' + (o.tone || 'professional') + '\nFacts from the user (do not invent beyond these):\n' + (o.facts || '');
    const r = await RH2.api('/api/ai', { method: 'POST', body: { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], maxTokens: 900, temperature: 0.4 }, timeout: 45000 });
    if (!r.ok || !r.data || !r.data.text) return { ok: false, error: (r.data && r.data.error) || r.error || 'AI unavailable' };
    const parts = String(r.data.text).split(/===\s*VARIANT\s*===/i).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return { ok: false, error: 'Empty AI response' };
    return { ok: true, engine: 'ai', provider: r.data.provider || r.data.model || 'AI', variants: parts.slice(0, 3).map((t, i) => ({ title: 'AI variant ' + (i + 1), text: t })), note: 'Generated by the configured server AI from your facts. Verify every claim before using it.' };
  }

  /* =====================================================================
     5. VIEW
     ===================================================================== */
  const wrState = {
    tab: 'write', type: 'summary', role: '', years: 'fresher', skills: '', facts: '', tone: 'professional',
    useAi: true, generating: false, result: null,
    improveText: '', draft: '', issues: [], decisions: {}, analyzed: false, aiOn: false
  };

  function builderContext() {
    const st = (RH2.builder && RH2.builder.state()) || null;
    if (!st) return null;
    const exp = []
      .concat((st.experience || []).map(e => (e.details || '') + ' ' + (e.title || '') + ' ' + (e.company || '')))
      .concat((st.internships || []).map(e => (e.details || '') + ' ' + (e.title || '') + ' ' + (e.company || '')))
      .concat((st.projects || []).map(e => (e.details || '') + ' ' + (e.title || '') + ' ' + (e.tech || '')));
    return {
      role: st.jobTitle || st.targetRole || '',
      skills: st.skills || '',
      summary: st.summary || '',
      facts: exp.map(x => String(x || '').trim()).filter(Boolean).join('\n').slice(0, 2500),
      state: st
    };
  }

  function engineBadge() {
    return '<span class="wr-engine"><span class="wr-engine-local">' + RH2.icon('check') + 'Local writer ready</span>' +
      (wrState.aiOn ? '<span class="wr-engine-ai">' + RH2.icon('sparkles') + 'Server AI available</span>' : '<span class="wr-engine-off" title="No AI provider key configured on the server. The local writer is complete and honest.">Server AI not configured — local engine active</span>') + '</span>';
  }

  function writeTabHtml() {
    const ctx = builderContext();
    return '<div class="wr-grid">' +
      '<div class="v2-card wr-form-card"><h2>1. Tell the writer what is true</h2>' +
        '<div class="wr-context" id="wr-context">' + (ctx && RH2.builder.hasContent()
          ? '<p class="wr-ctx-ok">' + RH2.icon('check') + ' Connected to your Resume Builder' + (ctx.role ? ' · <strong>' + esc(ctx.role) + '</strong>' : '') + '</p><button type="button" class="btn btn-secondary btn-sm" id="wr-load-builder">Pull role, skills &amp; experience</button>'
          : '<p class="wr-ctx-empty">No builder content detected yet. You can still write from scratch below, or <a href="#editor">open the builder</a>.</p>') + '</div>' +
        '<div class="v2-grid v2-grid-2">' +
          '<label class="v2-field"><span>What do you want to write?</span><select id="writer-type">' +
            [['summary', 'Professional summary'], ['objective', 'Career objective'], ['experience', 'Experience bullets'], ['project', 'Project bullets'], ['about', 'About / profile paragraph'], ['skills', 'Skills list & suggestions']]
              .map(o => '<option value="' + o[0] + '"' + (wrState.type === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
          '</select></label>' +
          '<label class="v2-field"><span>Target role</span><input id="writer-role" maxlength="100" value="' + esc(wrState.role) + '" placeholder="e.g. Frontend Developer"></label>' +
          '<label class="v2-field"><span>Experience level</span><select id="writer-years">' +
            [['fresher', 'Fresher / student'], ['0-1', '0–1 years'], ['1-3', '1–3 years'], ['3-6', '3–6 years'], ['6+', '6+ years']]
              .map(o => '<option value="' + o[0] + '"' + (wrState.years === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
          '</select></label>' +
          '<label class="v2-field"><span>Tone</span><select id="writer-tone">' +
            [['professional', 'Professional'], ['confident', 'Confident'], ['concise', 'Concise'], ['entry', 'Entry-level friendly']]
              .map(o => '<option value="' + o[0] + '"' + (wrState.tone === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
          '</select></label>' +
        '</div>' +
        '<label class="v2-field"><span>Skills (comma separated)</span><input id="writer-skills" maxlength="400" value="' + esc(wrState.skills) + '" placeholder="JavaScript, React, SQL…"></label>' +
        '<label class="v2-field"><span>Facts — what did you actually do? One line per point. Include real tools, scope and numbers.</span>' +
          '<textarea id="writer-facts" rows="7" maxlength="4000" placeholder="Built a React dashboard used by 40 students to track assignments.&#10;Analysed 5,000 rows of survey data in Python and presented findings to 3 teachers.">' + esc(wrState.facts) + '</textarea></label>' +
        '<div class="wr-generate-row"><button type="button" class="btn btn-primary" id="writer-generate">' + RH2.icon('sparkles') + ' Generate writing</button>' +
          (wrState.aiOn ? '<label class="wr-ai-toggle"><input type="checkbox" id="writer-use-ai"' + (wrState.useAi ? ' checked' : '') + '> <span>Use server AI when available</span></label>' : '') +
        '</div>' +
        '<p class="v2-fine">The writer never invents qualifications. If you leave out a metric, it inserts a clearly marked placeholder to fill with a real number.</p>' +
      '</div>' +
      '<div class="wr-output-col"><div class="v2-card wr-output-card"><div class="wr-output-head"><h2>2. Review &amp; use</h2>' + engineBadge() + '</div>' +
        '<div id="writer-output" class="wr-output" aria-live="polite">' + (wrState.result ? resultHtml(wrState.result) : '<div class="wr-placeholder">' + RH2.icon('doc') + '<h3>Your drafts appear here</h3><p>Choose a document type, add your facts and click <strong>Generate writing</strong>. Each variant can be copied, and summaries can be sent straight to your builder.</p></div>') + '</div>' +
      '</div>' +
      '<div class="v2-card wr-skills-card" id="writer-skill-suggest">' + skillSuggestHtml() + '</div>' +
      '</div>';
  }

  function resultHtml(res) {
    if (!res || !Array.isArray(res.variants)) return '';
    return '<p class="wr-result-note">' + (res.engine === 'ai' ? RH2.icon('sparkles') : RH2.icon('check')) + ' ' + esc(res.note || '') + (res.provider ? ' · ' + esc(res.provider) : '') + '</p>' +
      res.variants.map((v, i) => '<article class="wr-variant" data-variant="' + i + '"><div class="wr-variant-head"><h3>' + esc(v.title || ('Variant ' + (i + 1))) + '</h3>' +
        '<div class="wr-variant-actions"><button type="button" class="btn btn-secondary btn-sm" data-wr-act="copy" data-i="' + i + '">' + RH2.icon('copy') + ' Copy</button>' +
        ((wrState.type === 'summary' || wrState.type === 'objective' || wrState.type === 'about') ? '<button type="button" class="btn btn-primary btn-sm" data-wr-act="use-summary" data-i="' + i + '">Use in builder summary</button>' : '') +
        '</div></div><p class="wr-variant-text">' + esc(v.text).replace(/\n/g, '<br>') + '</p></article>').join('');
  }

  function skillSuggestHtml() {
    const current = wrState.skills.split(/[,;|\n]+/).map(s => s.trim()).filter(Boolean);
    const sug = suggestSkills(current, wrState.role);
    return '<h3>' + RH2.icon('target') + ' Skill suggestions for “' + esc(wrState.role || 'your target role') + '”</h3>' +
      '<p class="v2-muted">Based on common requirements for this role. Add a skill only if you can honestly demonstrate it.</p>' +
      '<div class="wr-skill-chips">' + sug.map(s => '<button type="button" class="wr-skill-add" data-skill="' + esc(s) + '" title="Add to builder skills (if connected)">+ ' + esc(s) + '</button>').join('') + '</div>' +
      '<p class="v2-fine">Click a suggestion to append it to the Skills field (and the builder when connected).</p>';
  }

  function improveTabHtml() {
    return '<div class="wr-improve-grid">' +
      '<div class="v2-card"><h2>1. Paste or load the text to improve</h2>' +
        '<div class="wr-context"><button type="button" class="btn btn-secondary btn-sm" id="writer-load-resume">Load current builder resume text</button><span class="v2-fine">or paste any summary, bullet or full resume below</span></div>' +
        '<label class="v2-field"><span>Resume text</span><textarea id="writer-improve-text" rows="12" maxlength="12000" placeholder="Paste your resume text here…">' + esc(wrState.improveText) + '</textarea></label>' +
        '<div class="wr-generate-row"><button type="button" class="btn btn-primary" id="writer-analyze">' + RH2.icon('sparkles') + ' Find weak sentences &amp; improve</button>' +
        '<button type="button" class="btn btn-secondary" id="writer-reset-draft">Reset draft</button></div>' +
        '<p class="v2-fine">The improver flags weak openers, passive voice, first person, missing metrics and over-long sentences. Every rewrite is a suggestion — accept only what is true.</p>' +
      '</div>' +
      '<div class="v2-card"><h2>2. Improved draft</h2>' +
        '<label class="v2-field"><span>Accepted rewrites are applied here automatically; you can also edit directly</span><textarea id="writer-draft" rows="12" maxlength="12000">' + esc(wrState.draft || wrState.improveText) + '</textarea></label>' +
        '<div class="wr-generate-row"><button type="button" class="btn btn-primary" id="writer-apply-accepted">Apply all accepted</button>' +
        '<button type="button" class="btn btn-secondary" id="writer-copy-draft">' + RH2.icon('copy') + ' Copy draft</button>' +
        '<button type="button" class="btn btn-secondary" id="writer-download">' + RH2.icon('download') + ' Download .txt</button></div>' +
      '</div>' +
      '<div class="v2-card wr-issues-card" id="writer-issues-card"><h2>3. Sentence-by-sentence suggestions</h2><div id="writer-issues" class="wr-issues" aria-live="polite">' +
        (wrState.analyzed ? issuesHtml() : '<div class="wr-placeholder">' + RH2.icon('edit') + '<h3>No analysis yet</h3><p>Load your resume and click <strong>Find weak sentences &amp; improve</strong>. Each issue gets an explanation and up to three rewrites you can accept or reject.</p></div>') +
      '</div></div>' +
      '</div>';
  }

  function issuesHtml() {
    if (!wrState.issues.length) return RH2.alert('success', 'No weak sentences detected by the local checks. Your wording looks direct and active — still read it aloud for clarity.');
    return wrState.issues.map((it, idx) => {
      const decision = wrState.decisions[it.index];
      const stateCls = decision ? (decision.__rejected ? 'is-rejected' : 'is-accepted') : '';
      return '<article class="wr-issue ' + stateCls + '" data-idx="' + it.index + '">' +
        '<div class="wr-issue-head"><span class="wr-issue-num">#' + (idx + 1) + '</span><div class="wr-issue-tags">' + it.issues.map(i => RH2.pill(i.label, i.code === 'no_metric' ? 'warn' : 'bad')).join('') + '</div></div>' +
        '<p class="wr-issue-original">“' + esc(it.sentence) + '”</p>' +
        '<p class="wr-issue-why">' + esc(it.explanation) + '</p>' +
        '<div class="wr-suggestions">' + it.alternatives.map((s, si) => '<label class="wr-suggestion"><input type="radio" name="wr-sug-' + it.index + '" value="' + si + '"' + (decision && !decision.__rejected && decision.__choice === si ? ' checked' : (si === 0 && !decision ? ' checked' : '')) + '><span>' + esc(s) + '</span></label>').join('') + '</div>' +
        '<div class="wr-issue-actions"><button type="button" class="btn btn-primary btn-sm" data-wr-act="accept" data-idx="' + it.index + '">' + RH2.icon('check') + ' Accept rewrite</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-wr-act="reject" data-idx="' + it.index + '">Reject</button>' +
        (decision && !decision.__rejected ? '<span class="wr-decision is-ok">Accepted</span>' : decision && decision.__rejected ? '<span class="wr-decision is-no">Rejected — original kept</span>' : '') +
        '</div></article>';
    }).join('');
  }

  function shellHtml() {
    return '<div class="container v2-section wr-page">' +
      '<div class="v2-page-head"><div><span class="v2-eyebrow">AI Resume Writer</span><h1>Write and improve resume text without inventing a thing</h1>' +
      '<p class="v2-lead">Generate summaries, objectives, bullets and skill lists from facts you provide, then improve weak sentences one by one with accept / reject. The local engine works instantly in your browser; if the owner configured a server AI provider, it can enhance the same forms with keys kept off the client.</p></div>' + engineBadge() + '</div>' +
      '<div class="wr-tabs" role="tablist" aria-label="Writer modes">' +
        '<button type="button" role="tab" aria-selected="' + (wrState.tab === 'write') + '" class="wr-tab' + (wrState.tab === 'write' ? ' is-on' : '') + '" data-wr-tab="write">Write content</button>' +
        '<button type="button" role="tab" aria-selected="' + (wrState.tab === 'improve') + '" class="wr-tab' + (wrState.tab === 'improve' ? ' is-on' : '') + '" data-wr-tab="improve">Improve existing text</button>' +
      '</div>' +
      '<div id="wr-tab-body">' + (wrState.tab === 'write' ? writeTabHtml() : improveTabHtml()) + '</div>' +
      '<p class="v2-fine wr-honesty">Honesty note: generated and suggested text is a writing aid. Never claim skills, roles, degrees, employers, dates or metrics that are not true — recruiters verify them.</p>' +
      '</div>';
  }

  function render(view) { if (view) view.innerHTML = shellHtml(); }

  function collectWriteForm(view) {
    const g = id => { const n = view.querySelector('#' + id); return n ? n.value : ''; };
    wrState.type = g('writer-type'); wrState.role = g('writer-role').trim(); wrState.years = g('writer-years');
    wrState.tone = g('writer-tone'); wrState.skills = g('writer-skills'); wrState.facts = g('writer-facts');
    const ai = view.querySelector('#writer-use-ai'); wrState.useAi = ai ? ai.checked : wrState.useAi;
  }

  async function onGenerate(view) {
    collectWriteForm(view);
    const out = view.querySelector('#writer-output');
    wrState.generating = true;
    out.innerHTML = RH2.loading(wrState.useAi && wrState.aiOn ? 'Writing with the configured AI provider…' : 'Writing variants with the local engine…');
    const opts = { type: wrState.type, role: wrState.role, years: wrState.years, tone: wrState.tone, skills: wrState.skills, facts: wrState.facts };
    let res = null;
    if (wrState.useAi && wrState.aiOn) {
      const ai = await aiGenerate(opts);
      if (ai.ok) res = ai;
      else { const local = localGenerate(opts); local.note = 'Server AI was unavailable (' + ai.error + '), so the local engine wrote these. ' + local.note; res = local; }
    } else {
      await new Promise(r => setTimeout(r, 60));
      res = localGenerate(opts);
    }
    wrState.result = res; wrState.generating = false;
    out.innerHTML = resultHtml(res);
  }

  function applySkill(skill) {
    const st = RH2.builder.state();
    if (!st) { RH2.toast('Builder not available on this page load.', 'warn'); return; }
    const list = String(st.skills || '').split(/[,;|\n]+/).map(s => s.trim()).filter(Boolean);
    if (list.some(s => s.toLowerCase() === skill.toLowerCase())) { RH2.toast('“' + skill + '” is already in your skills.', 'info'); return; }
    list.push(skill);
    const ok = RH2.builder.setState(Object.assign({}, st, { skills: list.join(', ') }));
    if (ok) {
      wrState.skills = list.join(', ');
      const input = document.querySelector('#writer-skills'); if (input) input.value = wrState.skills;
      RH2.toast('Added “' + skill + '” to your builder skills.', 'success');
    } else RH2.toast('Could not update the builder state.', 'error');
  }

  function onAnalyze(view) {
    const ta = view.querySelector('#writer-improve-text');
    wrState.improveText = ta ? ta.value : wrState.improveText;
    if (!wrState.improveText.trim()) { RH2.toast('Paste or load some resume text first.', 'warn'); return; }
    wrState.issues = findWeakSentences(wrState.improveText);
    wrState.decisions = {};
    wrState.draft = wrState.improveText;
    wrState.analyzed = true;
    const list = view.querySelector('#writer-issues'); if (list) list.innerHTML = issuesHtml();
    const draft = view.querySelector('#writer-draft'); if (draft) draft.value = wrState.draft;
    RH2.toast(wrState.issues.length ? 'Found ' + wrState.issues.length + ' sentence' + (wrState.issues.length === 1 ? '' : 's') + ' to improve.' : 'No weak sentences found.', wrState.issues.length ? 'info' : 'success');
  }

  function onAccept(view, idx) {
    const it = wrState.issues.filter(x => x.index === idx)[0]; if (!it) return;
    const chosen = view.querySelector('input[name="wr-sug-' + idx + '"]:checked');
    const choiceIdx = chosen ? parseInt(chosen.value, 10) : 0;
    const text = it.alternatives[choiceIdx] || it.suggestion;
    wrState.decisions[idx] = { __choice: choiceIdx, text: text };
    wrState.draft = applyAccepted(wrState.improveText, Object.fromEntries(Object.entries(wrState.decisions).filter(([, d]) => d && !d.__rejected).map(([k, d]) => [k, d.text])));
    const draft = view.querySelector('#writer-draft'); if (draft) draft.value = wrState.draft;
    const card = view.querySelector('.wr-issue[data-idx="' + idx + '"]'); if (card) { card.classList.add('is-accepted'); card.classList.remove('is-rejected'); const acts = card.querySelector('.wr-issue-actions'); if (acts && !acts.querySelector('.wr-decision')) acts.insertAdjacentHTML('beforeend', '<span class="wr-decision is-ok">Accepted</span>'); }
    RH2.toast('Rewrite applied to the draft.', 'success');
  }
  function onReject(view, idx) {
    wrState.decisions[idx] = { __rejected: true };
    const card = view.querySelector('.wr-issue[data-idx="' + idx + '"]'); if (card) { card.classList.add('is-rejected'); card.classList.remove('is-accepted'); const old = card.querySelector('.wr-decision'); if (old) old.remove(); const acts = card.querySelector('.wr-issue-actions'); if (acts) acts.insertAdjacentHTML('beforeend', '<span class="wr-decision is-no">Rejected — original kept</span>'); }
  }

  RH2.register('writer', {
    title: 'AI Resume Writer',
    async show(view) {
      wrState.aiOn = await aiAvailable();
      if (!wrState.role || !wrState.skills || !wrState.facts) {
        const ctx = builderContext();
        if (ctx && RH2.builder.hasContent()) {
          if (!wrState.role) wrState.role = ctx.role;
          if (!wrState.skills) wrState.skills = ctx.skills;
          if (!wrState.facts) wrState.facts = ctx.facts;
        }
      }
      render(view);

      view.onclick = e => {
        const tab = e.target.closest('[data-wr-tab]');
        if (tab) { wrState.tab = tab.dataset.wrTab; render(view); return; }
        const actBtn = e.target.closest('[data-wr-act]');
        if (actBtn) {
          const act = actBtn.dataset.wrAct;
          if (act === 'copy') {
            const v = wrState.result && wrState.result.variants[Number(actBtn.dataset.i)];
            if (v) RH2.copy(v.text).then(() => RH2.toast('Copied to clipboard.', 'success')).catch(() => RH2.toast('Could not copy — select the text manually.', 'warn'));
            return;
          }
          if (act === 'use-summary') {
            const v = wrState.result && wrState.result.variants[Number(actBtn.dataset.i)];
            if (!v) return;
            const st = RH2.builder.state();
            if (!st) { RH2.toast('Resume Builder is not available.', 'error'); return; }
            const ok = RH2.builder.setState(Object.assign({}, st, { summary: v.text }));
            if (ok) RH2.toast('Summary replaced in the builder. Open the builder to review.', 'success');
            else RH2.toast('Could not update the builder.', 'error');
            return;
          }
          if (act === 'accept') { onAccept(view, Number(actBtn.dataset.idx)); return; }
          if (act === 'reject') { onReject(view, Number(actBtn.dataset.idx)); return; }
        }
        const skillBtn = e.target.closest('.wr-skill-add');
        if (skillBtn) { applySkill(skillBtn.dataset.skill); return; }
        if (e.target.closest('#writer-generate')) { onGenerate(view).catch(err => { console.error(err); RH2.toast('Generation failed — the local engine is still available.', 'error'); }); return; }
        if (e.target.closest('#writer-analyze')) { onAnalyze(view); return; }
        if (e.target.closest('#writer-load-builder')) {
          const ctx = builderContext();
          if (!ctx) { RH2.toast('Builder not available.', 'warn'); return; }
          wrState.role = ctx.role; wrState.skills = ctx.skills; wrState.facts = ctx.facts;
          render(view); RH2.toast('Pulled role, skills and experience facts from the builder.', 'success'); return;
        }
        if (e.target.closest('#writer-load-resume')) {
          const txt = (RH2.builder.text && RH2.builder.text()) || (RH2.builder.state() ? (RH2.builder.state().summary || '') : '');
          if (!txt || txt.length < 20) { RH2.toast('The builder resume is empty — fill it in first or paste text.', 'warn'); return; }
          wrState.improveText = txt; wrState.draft = txt; wrState.analyzed = false; wrState.issues = []; wrState.decisions = {};
          render(view); RH2.toast('Loaded the current builder resume text.', 'success'); return;
        }
        if (e.target.closest('#writer-reset-draft')) {
          wrState.draft = wrState.improveText; wrState.decisions = {}; wrState.analyzed = false; wrState.issues = [];
          render(view); return;
        }
        if (e.target.closest('#writer-apply-accepted')) {
          const draft = view.querySelector('#writer-draft');
          if (draft) wrState.draft = draft.value;
          const accepted = Object.fromEntries(Object.entries(wrState.decisions).filter(([, d]) => d && !d.__rejected).map(([k, d]) => [k, d.text]));
          wrState.draft = applyAccepted(wrState.improveText, accepted);
          if (draft) draft.value = wrState.draft;
          RH2.toast('Applied ' + Object.keys(accepted).length + ' accepted rewrite' + (Object.keys(accepted).length === 1 ? '' : 's') + '.', 'success');
          return;
        }
        if (e.target.closest('#writer-copy-draft')) {
          const draft = view.querySelector('#writer-draft');
          RH2.copy(draft ? draft.value : wrState.draft).then(() => RH2.toast('Draft copied.', 'success')).catch(() => RH2.toast('Could not copy.', 'warn'));
          return;
        }
        if (e.target.closest('#writer-download')) {
          const draft = view.querySelector('#writer-draft');
          const text = draft ? draft.value : wrState.draft;
          RH2.download(text, RH2.safeFilename('Resume-Improved-Draft') + '.txt', 'text/plain');
          RH2.toast('TXT downloaded.', 'success');
          return;
        }
      };
      view.oninput = e => {
        if (e.target.id === 'writer-improve-text') wrState.improveText = e.target.value;
        if (e.target.id === 'writer-draft') wrState.draft = e.target.value;
      };
      view.onchange = e => {
        if (e.target.closest('#writer-facts, #writer-skills, #writer-role, #writer-type, #writer-years, #writer-tone, #writer-use-ai')) collectWriteForm(view);
      };
    }
  });

  RH2.writerLib = {
    generate: async function (opts) {
      if (opts && opts.useAi && await aiAvailable()) { const r = await aiGenerate(opts); if (r.ok) return r; }
      return localGenerate(opts);
    },
    generateLocal: localGenerate,
    suggestSkills: suggestSkills,
    improveSentence: improveSentence,
    findWeakSentences: findWeakSentences,
    applyAccepted: applyAccepted,
    splitSentences: splitSentences,
    aiAvailable: aiAvailable
  };
})();
