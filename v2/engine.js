/* ResumeHealth V2 — resume engine part 1: helpers, skill detection, resume parsing
   (builder state or plain text from PDF/DOCX/paste) and the shared resume-source widget.
   Everything runs locally in the browser. No network, no libraries. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const D = RH2.data || {};
  const E = RH2.engine = RH2.engine || {};

  const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
  const URL_RE = /((?:https?:\/\/|www\.)[^\s,;|)\]]+|(?:linkedin|github|gitlab|behance|dribbble|medium|notion|kaggle|leetcode|hackerrank)\.com\/[^\s,;|)\]]+)/gi;
  const BULLET_RE = /^[•▪◦‣·●○■□➢➤►*\-–—]\s*/;
  const BULLET_CHARS = /[•▪◦‣·●○■□➢➤►]/g;
  const PHONE_RE = /(\+?\d[\d\s().-]{8,}\d)/g;
  const DATE_RE = /((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s*\d{4}|\b(19|20)\d{2}\b|present|current|till date|ongoing|now\b)/i;

  function str(v) { return typeof v === 'string' ? v : ''; }
  function countWords(t) {
    return String(t || '').replace(/[•▪◦‣·●○■□➢➤►]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  }
  function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function splitLines(text) { return String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean); }
  function uniq(arr) { const seen = {}; return arr.filter(x => { const k = String(x).toLowerCase(); if (seen[k]) return false; seen[k] = true; return true; }); }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function decap(s) {
    s = String(s || '').trim();
    if (/^[A-Z]{2,}/.test(s)) return s; /* keep acronyms like SQL, API */
    return s.charAt(0).toLowerCase() + s.slice(1);
  }
  function trimPunct(s) { return String(s || '').replace(/^[\s,;:\-–—]+|[\s,;:\-–—]+$/g, ''); }

  /* ---------------- links & contact ---------------- */
  function parseLinks(text) {
    const out = [];
    let m; URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(String(text || '')))) {
      let u = m[1].replace(/[.,;:]+$/, '');
      if (/^www\./i.test(u)) u = 'https://' + u;
      out.push(u);
    }
    return uniq(out);
  }
  function phoneDigits(s) { return String(s || '').replace(/\D/g, ''); }
  function findPhone(text) {
    let m; PHONE_RE.lastIndex = 0;
    while ((m = PHONE_RE.exec(String(text || '')))) {
      const d = phoneDigits(m[1]);
      if (d.length >= 10 && d.length <= 15) return m[1].trim();
    }
    return '';
  }
  function validEmail(s) { return EMAIL_RE.test(String(s || '').trim()); }

  /* ---------------- skill matching ---------------- */
  let skillRegexes = null;
  const SKIP_NAME_MATCH = { 'go': true }; /* plain "go" is too common in normal English */
  function buildSkillRegexes() {
    if (skillRegexes) return skillRegexes;
    skillRegexes = [];
    (D.SKILLS || []).forEach(skill => {
      const terms = [];
      if (!SKIP_NAME_MATCH[skill.name.toLowerCase()]) terms.push(skill.name);
      (skill.aliases || []).forEach(a => terms.push(a));
      const patterns = uniq(terms).map(t => String(t).trim().toLowerCase().split(/\s+/).map(escapeRe).join('[\\s-]+'));
      if (!patterns.length) return;
      try {
        const re = new RegExp('(?:^|[^a-z0-9])(' + patterns.join('|') + ')(?![a-z0-9])', 'i');
        skillRegexes.push({ skill: skill, re: re });
      } catch (e) { /* ignore malformed alias */ }
    });
    return skillRegexes;
  }
  function detectSkills(text) {
    const t = String(text || '').replace(/\u00a0/g, ' ').replace(/[‐‑‒]/g, '-');
    if (!t) return [];
    const found = [];
    buildSkillRegexes().forEach(item => { if (item.re.test(t)) found.push(item.skill.name); });
    /* Skill name ordering: keep knowledge-base order but make sure basics (SQL, Git) show first */
    return found;
  }
  function probeSkill(name) { return (D.SKILL_BY_NAME || {})[String(name || '').toLowerCase()] || null; }
  function skillCategory(name) { const s = probeSkill(name); return s ? s.cat : 'soft'; }
  function escapeRegex(s) { return escapeRe(s); }

  /* ---------------- job description info ---------------- */
  const STOP = ('a an the and or but if then than that this these those of to in on for with by from as at is are was were be been being am it its it\'s we you your our their they them he she his her i me my mine will would can could should may might must do does did have has had having not no yes so such about into over under again more most other some any each few both all own same very just also very while where when who whom which why how what there here out up down off only own too s t don now new using use used work works working role job position company team teams candidate candidates ideal strong ability able etc across within per including include includes required requirements requirement preferred plus must-have years year experience experienced looking join joining help helping ensure ensuring support supporting build building drive driving across based well like get make making take taking day days time full part remote hybrid onsite office apply application applications benefits salary equal opportunity employer diversity inclusive applicants')
    .split(/\s+/);
  const STOP_SET = {}; STOP.forEach(w => { STOP_SET[w] = true; });

  function extractJdInfo(jdText) {
    const text = String(jdText || '');
    const skills = detectSkills(text);
    const counts = {};
    (text.toLowerCase().match(/[a-z][a-z0-9+#.]{1,}/g) || []).forEach(raw => {
      const w = raw.replace(/[.#+]+$/, '');
      if (w.length < 3 || STOP_SET[w]) return;
      counts[w] = (counts[w] || 0) + 1;
    });
    const skillWords = {};
    skills.forEach(n => n.toLowerCase().split(/[\s/.-]+/).forEach(w => { if (w.length > 2) skillWords[w] = true; }));
    const terms = Object.keys(counts)
      .filter(w => !skillWords[w] && !/^\d+$/.test(w))
      .filter(w => counts[w] >= 2 || text.split(/\s+/).length < 90)
      .sort((a, b) => counts[b] - counts[a] || b.length - a.length)
      .filter(w => w.length >= 3)
      .slice(0, 14);
    let title = '';
    const lines = splitLines(text);
    if (lines.length) {
      const first = lines[0].replace(/^(job title|role|position)\s*[:\-]\s*/i, '').trim();
      if (first.length >= 3 && first.length <= 70 && !/[.!?]$/.test(first)) title = first;
    }
    return { skills: skills, terms: terms, title: title, counts: counts };
  }

  function roleFromJd(jdInfo) {
    const jdSkills = (jdInfo && jdInfo.skills) || [];
    if (!jdSkills.length && !(jdInfo && jdInfo.title)) return null;
    const title = String((jdInfo && jdInfo.title) || '').toLowerCase();
    let best = null, bestScore = 0;
    (D.ROLES || []).forEach(role => {
      let s = 0;
      const rn = role.name.toLowerCase().replace(/\s*\(.*?\)\s*/g, '');
      if (title && title.indexOf(rn.replace(' / ', ' ')) >= 0) s += 100;
      else if (title && title.indexOf(rn.split(' ')[0]) >= 0 && rn.split(' ')[0].length > 3) s += 30;
      jdSkills.forEach(sk => { if (role.skills.indexOf(sk) >= 0) s += 6; else if ((role.bonus || []).indexOf(sk) >= 0) s += 2; });
      if (s > bestScore) { bestScore = s; best = role; }
    });
    return bestScore >= 6 ? best : null;
  }
  function bestRoleForSkills(skillSet) {
    const set = skillSet instanceof Set ? skillSet : new Set(skillSet || []);
    let best = null, bestScore = -1, have = 0;
    (D.ROLES || []).forEach(role => {
      const h = role.skills.filter(s => set.has(s)).length;
      const score = h * 10 + (h / role.skills.length) * 10;
      if (score > bestScore) { bestScore = score; best = role; have = h; }
    });
    return best ? { role: best, have: have } : null;
  }

  /* ---------------- profile from builder state ---------------- */
  function splitDetails(text) { return splitLines(str(text)); }
  function mapEntries(list, group) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach(it => {
      if (!it || typeof it !== 'object') return;
      if (group === 'education') {
        const title = str(it.degree).trim(), org = str(it.school).trim(), dates = str(it.dates).trim();
        const bullets = splitDetails(it.details);
        if (!title && !org && !dates && !bullets.length) return;
        out.push({ title: title, org: org, dates: dates, bullets: bullets });
        return;
      }
      const title = str(it.title).trim(), org = str(it.company).trim(), dates = str(it.dates).trim();
      const bullets = splitDetails(it.details);
      if (!title && !org && !dates && !bullets.length) return;
      out.push({ title: title, org: org, dates: dates, bullets: bullets });
    });
    return out;
  }
  function presentSections(profile) {
    const p = profile;
    const hasEntries = k => p.entries[k] && p.entries[k].length > 0;
    const s = p.sections || {};
    return {
      summary: Boolean(str(s.summary).trim()) || p.lists.summary.length > 0,
      skills: p.skills.length > 0 || p.explicitSkills.length > 0,
      experience: hasEntries('experience') || hasEntries('internships'),
      projects: hasEntries('projects') || hasEntries('hackathons'),
      education: hasEntries('education') || p.lists.education.length > 0,
      certifications: p.lists.certifications.length > 0 || p.lists.achievements.length > 0
    };
  }
  function finalizeProfile(profile) {
    profile.entries.experience = profile.entries.experience || [];
    profile.entries.internships = profile.entries.internships || [];
    profile.entries.projects = profile.entries.projects || [];
    profile.entries.hackathons = profile.entries.hackathons || [];
    profile.entries.education = profile.entries.education || [];
    profile.lists = profile.lists || {};
    ['summary', 'skills', 'certifications', 'achievements', 'extras', 'languages', 'education'].forEach(k => { profile.lists[k] = profile.lists[k] || []; });
    profile.present = presentSections(profile);
    profile.wordCount = countWords(profile.rawText);
    return profile;
  }
  function rawFromEntries(entries) {
    const lines = [];
    ['experience', 'internships', 'projects', 'hackathons', 'education'].forEach(key => {
      (entries[key] || []).forEach(e => {
        const head = [e.title, e.org, e.dates].filter(Boolean).join(' | ');
        if (head) lines.push(head);
        (e.bullets || []).forEach(b => lines.push('• ' + b));
      });
    });
    return lines.join('\n');
  }
  function profileFromState(state) {
    const st = state || {};
    const entries = {
      experience: mapEntries(st.experience, 'experience'),
      internships: mapEntries(st.internships, 'internships'),
      projects: mapEntries(st.projects, 'projects'),
      hackathons: mapEntries(st.hackathons, 'hackathons'),
      education: mapEntries(st.education, 'education')
    };
    const extras = splitLines(st.extras);
    const summary = str(st.summary).trim();
    const skillsText = str(st.skills).trim();
    const header = {
      fullName: str(st.fullName).trim(), jobTitle: str(st.jobTitle).trim(),
      email: (str(st.email).match(EMAIL_RE) || [''])[0], phone: str(st.phone).trim(),
      location: str(st.location).trim(), links: parseLinks(st.website + ' ' + summary + ' ' + st.extras)
    };
    const explicitSkills = skillsText.split(/[,;|\n]+/).map(s => s.trim()).filter(Boolean);
    const rawText = [
      header.fullName, header.jobTitle, [header.email, header.phone, header.location, str(st.website)].filter(Boolean).join(' · '),
      summary ? 'SUMMARY\n' + summary : '',
      skillsText ? 'SKILLS\n' + skillsText : '',
      rawFromEntries(entries),
      extras.length ? 'CERTIFICATIONS & EXTRAS\n' + extras.map(x => '• ' + x).join('\n') : ''
    ].filter(Boolean).join('\n');
    const profile = {
      source: 'builder', fileName: '',
      header: header,
      sections: { summary: summary, skills: skillsText, experience: '', projects: '', education: '', certifications: extras.join('\n'), other: '' },
      entries: entries,
      lists: { summary: [], skills: [], certifications: extras, achievements: [], extras: extras, languages: [], education: [] },
      explicitSkills: explicitSkills,
      skills: detectSkills(rawText),
      rawText: rawText,
      lines: rawText.split('\n')
    };
    return finalizeProfile(profile);
  }

  /* ---------------- profile from plain text ---------------- */
  const HEADING_PATTERNS = [
    ['summary', /^(professional\s+|career\s+|executive\s+|personal\s+)?(summary|profile|objective|about(\s+me)?|professional\s+profile|career\s+objective|personal\s+statement|professional\s+summary)$/i],
    ['skills', /^(technical\s+|core\s+|key\s+|professional\s+|it\s+|computer\s+|soft\s+|technical\s+&?\s*soft\s+)?(skills|competencies|technologies|tech\s+stack|technical\s+proficiencies|proficiencies|areas\s+of\s+expertise|expertise|tools\s*(&|and)\s*technologies|skills\s*(&|and)\s*(tools|abilities|interests)|technical\s+skills\s*(&|and)\s*tools)$/i],
    ['experience', /^(work\s+|professional\s+|relevant\s+|employment\s+|career\s+|industry\s+|corporate\s+)?(experience|history|employment|work\s+history|professional\s+background|work\s+experience)$/i],
    ['internships', /^(internships?(\s+experience)?|industrial\s+training|summer\s+internship|training\s*(&|and)\s*internships?)$/i],
    ['projects', /^((academic|personal|key|major|selected|technical)\s+)?projects?(\s+experience)?$/i],
    ['education', /^(education|academic\s+background|academics|qualifications|educational\s+qualifications|academic\s+qualifications|academic\s+details|education\s*(&|and)\s*training)$/i],
    ['certifications', /^(certifications?(\s*(&|and)\s*(courses?|licenses?|training))?|certificates?|licenses?(\s*(&|and)\s*certifications?)?|courses?(\s*(&|and)\s*certifications?)?|training(\s*(&|and)\s*certifications?)?|professional\s+development)$/i],
    ['achievements', /^(achievements?|awards?(\s*(&|and)\s*(honors?|recognitions?))?|honors?(\s*(&|and)\s*awards?)?|accomplishments?|hackathons?(\s*(&|and)\s*(achievements?|awards?))?|positions?\s+of\s+responsibility|leadership(\s*(&|and)\s*activities)?|extracurricular(\s+activities)?|volunteer(\s+experience)?|activities|publications?|patents?)$/i],
    ['languages', /^(languages?|language\s+proficiency|languages\s+known)$/i],
    ['interests', /^(interests?|hobbies|hobbies\s*(&|and)\s*interests?)$/i],
    ['references', /^references?(\s+available.*)?$/i]
  ];
  function headingKey(line) {
    let s = String(line || '').trim().replace(/[:\-–—]+$/, '').trim();
    if (!s || s.length > 46 || /[@|]/.test(s)) return null;
    if (BULLET_RE.test(s)) return null;
    for (let i = 0; i < HEADING_PATTERNS.length; i++) {
      if (HEADING_PATTERNS[i][1].test(s)) return HEADING_PATTERNS[i][0];
    }
    /* ALL-CAPS short line with a known-ish heading word */
    if (/^[A-Z][A-Z &/,\-]{2,40}$/.test(s) && /\b(EXPERIENCE|SKILLS|EDUCATION|PROJECTS?|SUMMARY|PROFILE|CERTIFICATIONS?|ACHIEVEMENTS?|INTERNSHIPS?|AWARDS?|OBJECTIVE|ACTIVITIES|INTERESTS|LANGUAGES|TRAINING|PUBLICATIONS?|REFERENCES|COMPETENCIES|BACKGROUND|QUALIFICATIONS|PORTFOLIO|COURSES?|HONORS?)\b/.test(s)) {
      for (let i = 0; i < HEADING_PATTERNS.length; i++) if (HEADING_PATTERNS[i][1].test(s)) return HEADING_PATTERNS[i][0];
      if (/EXPERIENCE|EMPLOYMENT/.test(s)) return 'experience';
      if (/SKILL|COMPETENC|TECHNOLOG/.test(s)) return 'skills';
      if (/EDUCATION|QUALIFICATION/.test(s)) return 'education';
      if (/PROJECT/.test(s)) return 'projects';
      if (/CERTIF|COURSE|TRAINING/.test(s)) return 'certifications';
      if (/ACHIEV|AWARD|HONOR|ACTIVIT|LEADERSHIP/.test(s)) return 'achievements';
      if (/SUMMARY|PROFILE|OBJECTIVE|ABOUT/.test(s)) return 'summary';
    }
    return null;
  }

  function parseEntries(lines, heading) {
    const entries = [];
    let cur = null;
    function push() { if (cur && (cur.title || cur.org || cur.bullets.length || cur.dates)) entries.push(cur); cur = null; }
    (lines || []).forEach(raw => {
      const line = String(raw || '').trim();
      if (!line) return;
      if (BULLET_RE.test(line) && line.replace(BULLET_RE, '').trim()) {
        if (!cur) cur = { title: '', org: '', dates: '', bullets: [] };
        cur.bullets.push(line.replace(BULLET_RE, '').trim());
        return;
      }
      const hasDate = DATE_RE.test(line);
      if (!cur) { cur = { title: line, org: '', dates: '', bullets: [] }; if (hasDate && line.length > 42) cur.dates = ''; return; }
      if (!cur.bullets.length) {
        if (!cur.dates && hasDate && cur.title) { cur.dates = line; return; }
        if (!cur.org && cur.title && line.length <= 110 && !/^[A-Z\s]{4,}$/.test(cur.title)) { cur.org = line; return; }
        if (!cur.dates && hasDate) { cur.dates = line; return; }
        /* third plain line: if it looks like a sentence, treat as a description bullet */
        cur.bullets.push(line.replace(BULLET_RE, '').trim());
        return;
      }
      if (cur.dates && hasDate) { push(); cur = { title: line, org: '', dates: '', bullets: [] }; return; }
      if (cur.bullets.length && line.length > 38 && !hasDate && heading !== 'education') {
        /* plain-line description under a dated role (bullet glyphs lost in PDF extraction) */
        cur.bullets.push(line);
        return;
      }
      push();
      cur = { title: line, org: '', dates: '', bullets: [] };
    });
    push();
    return entries;
  }

  function parseExplicitSkills(lines) {
    const out = [];
    (lines || []).forEach(line => {
      let s = String(line || '').replace(BULLET_RE, '').trim();
      const colon = s.indexOf(':');
      if (colon > 0 && colon < 40) s = s.slice(colon + 1);
      s.split(/[,;|•·\t]+/).forEach(part => {
        part = trimPunct(part).replace(/\(.*?\)/g, '').trim();
        if (part && part.length <= 40 && /[a-z]/i.test(part)) out.push(part);
      });
    });
    return uniq(out).slice(0, 80);
  }

  function profileFromText(text, meta) {
    const m = meta || {};
    const raw = String(text || '').replace(/\u00a0/g, ' ').replace(/\r/g, '');
    const lines = raw.split('\n').map(l => l.replace(/\s+$/, ''));
    const sections = { summary: [], skills: [], experience: [], internships: [], projects: [], education: [], certifications: [], achievements: [], languages: [], interests: [], references: [], other: [] };
    const headerLines = [];
    let current = null, sawHeading = false;
    lines.forEach(rawLine => {
      const line = rawLine.trim();
      if (!line) return;
      const key = headingKey(line);
      if (key) { current = key; sawHeading = true; return; }
      if (!current) { if (!sawHeading) headerLines.push(line); else sections.other.push(line); return; }
      sections[current].push(line);
    });
    /* header parse */
    const header = { fullName: '', jobTitle: '', email: '', phone: '', location: '', links: [] };
    const segs = [];
    headerLines.forEach(l => l.split(/[·•|]/).forEach(s => { s = s.trim(); if (s) segs.push(s); }));
    const rest = [];
    segs.forEach(seg => {
      const em = seg.match(EMAIL_RE);
      if (em) { if (!header.email) header.email = em[0]; return; }
      const links = parseLinks(seg);
      if (links.length) { links.forEach(l => header.links.push(l)); const leftover = seg.replace(URL_RE, '').replace(/[\s,;|/]+$/g, '').replace(/^[\s,;|]+/g, '').trim(); if (leftover && leftover.replace(/[^a-z]/gi, '').length > 1) rest.push(leftover); else if (leftover && /\d/.test(leftover)) { /* stray */ } return; }
      const ph = findPhone(seg);
      if (ph && phoneDigits(seg).length <= 17 && !DATE_RE.test(seg.replace(ph, ''))) { if (!header.phone) header.phone = ph; const leftover = seg.replace(ph, '').replace(/^[\s,;|\-–]+|[\s,;|\-–]+$/g, '').trim(); if (leftover && /[a-z]{3,}/i.test(leftover)) rest.push(leftover); return; }
      rest.push(seg);
    });
    const leftoverSegs = [];
    rest.forEach(seg => {
      const isLoc = /^[A-Za-zÀ-ÿ .'-]+,\s*[A-Za-zÀ-ÿ .'-]+$/.test(seg) && seg.length <= 42 && !/\b(developer|engineer|designer|manager|analyst|intern|student|graduate|scientist|consultant|specialist|executive|officer|architect|administrator|accountant)\b/i.test(seg);
      if (isLoc && !header.location) header.location = seg; else leftoverSegs.push(seg);
    });
    if (leftoverSegs.length) header.fullName = leftoverSegs[0].replace(/^[#\s]+/, '').slice(0, 70);
    if (leftoverSegs.length > 1) header.jobTitle = leftoverSegs.slice(1).join(' · ').slice(0, 110);
    /* when no headings existed, try to pull email/phone/links from the whole header */
    if (!header.email) { const em = raw.match(EMAIL_RE); if (em) header.email = em[0]; }

    const entries = {
      experience: parseEntries(sections.experience, 'experience'),
      internships: parseEntries(sections.internships, 'internships'),
      projects: parseEntries(sections.projects, 'projects'),
      hackathons: [],
      education: parseEntries(sections.education, 'education')
    };
    const certs = sections.certifications.slice();
    const extra = rawFromEntries(entries);
    const skillsText = sections.skills.join(' ');
    const profile = {
      source: m.source || 'paste', fileName: m.fileName || '',
      header: header,
      sections: {
        summary: sections.summary.join(' '), skills: skillsText, experience: sections.experience.join('\n'), projects: sections.projects.join('\n'),
        education: sections.education.join('\n'), certifications: sections.certifications.join('\n'), other: sections.achievements.concat(sections.other).join('\n')
      },
      entries: entries,
      lists: {
        summary: sections.summary, skills: sections.skills, certifications: certs, achievements: sections.achievements,
        extras: certs.concat(sections.achievements), languages: sections.languages, education: sections.education
      },
      explicitSkills: parseExplicitSkills(sections.skills),
      skills: detectSkills(raw),
      rawText: raw, lines: lines
    };
    if (!profile.entries.projects.length && false) profile.entries.projects = [];
    return finalizeProfile(profile);
  }

  function isUsableProfile(profile) {
    return Boolean(profile && (profile.wordCount >= 25 || profile.skills.length >= 3));
  }
  function allBullets(profile) {
    const out = [];
    ['experience', 'internships', 'projects', 'hackathons'].forEach(k => {
      (profile.entries[k] || []).forEach(e => (e.bullets || []).forEach(b => out.push({ text: b, entry: e, group: k })));
    });
    return out;
  }
  function evidenceEntries(profile) {
    const out = [];
    ['experience', 'internships', 'projects', 'hackathons'].forEach(k => (profile.entries[k] || []).forEach(e => out.push(e)));
    return out;
  }
  function profileTextAll(profile) {
    const h = profile.header;
    return [h.fullName, h.jobTitle, h.email, h.phone, h.location, (h.links || []).join(' '), profile.rawText].filter(Boolean).join('\n');
  }

  /* ---------------- sample resume text (for demos + tests) ---------------- */
  const SAMPLE_RESUME = [
    'PRIYA SHARMA',
    'Frontend Developer',
    'Bengaluru, India · priya.sharma@email.com · +91 98450 12345',
    'github.com/priyasharma · linkedin.com/in/priyasharma',
    '',
    'SUMMARY',
    'Frontend developer with 2 years of experience building accessible, responsive web applications with React and TypeScript. Comfortable turning complex workflows into simple interfaces and shipping features end to end.',
    '',
    'SKILLS',
    'JavaScript, TypeScript, React, Next.js, HTML, CSS, Tailwind CSS, Git, REST API, Accessibility, Jest',
    '',
    'EXPERIENCE',
    'Frontend Developer — Brightline Labs | Jan 2024 – Present',
    '• Built reusable React and TypeScript components used across 4 products, cutting new page build time by 30%.',
    '• Improved Lighthouse accessibility scores from 72 to 96 by fixing contrast, focus states and semantic landmarks.',
    '• Led migration of 18 legacy pages to Next.js, reducing average load time by 1.4 seconds.',
    'Web Development Intern — Nimbus Studio | May 2023 – Dec 2023',
    '• Developed responsive landing pages for 3 product launches with HTML, CSS and JavaScript.',
    '• Worked on the design system and fixed 40+ UI bugs reported by QA.',
    '',
    'PROJECTS',
    'SpendWise — React, TypeScript, Chart.js',
    '• Built a personal finance dashboard that visualises monthly spending for 250+ users.',
    '• Wrote unit tests with Jest and reached 85% coverage on core calculations.',
    'Portfolio Generator — Next.js, Tailwind CSS',
    '• Created a tool that turns a resume into a shareable portfolio page in under 2 minutes.',
    '',
    'EDUCATION',
    'B.E. in Computer Science — Visvesvaraya Technological University | 2019 – 2023',
    'CGPA 8.6/10 · Coursework: Data Structures, DBMS, Operating Systems, Web Technologies',
    '',
    'CERTIFICATIONS',
    'Meta Front-End Developer Professional Certificate (2023)',
    'Google UX Design Certificate (2022)'
  ].join('\n');

  /* ---------------- resume source manager + widget ---------------- */
  const SRC_KEY = 'resume-source';
  const resumeSource = {
    get() {
      const s = RH2.store.get(SRC_KEY, null);
      if (s && (s.mode === 'uploaded' || s.mode === 'paste') && typeof s.text === 'string' && s.text.trim()) return s;
      return { mode: 'builder' };
    },
    set(src) {
      if (!src || src.mode === 'builder') RH2.store.remove(SRC_KEY);
      else RH2.store.set(SRC_KEY, { mode: src.mode, text: src.text || '', fileName: src.fileName || '', kind: src.kind || '', size: src.size || 0, updatedAt: Date.now() });
      RH2.emit('resume-source', this.get());
    },
    clear() { RH2.store.remove(SRC_KEY); RH2.emit('resume-source', { mode: 'builder' }); },
    profile() {
      const s = this.get();
      if (s.mode === 'uploaded' && s.text) return profileFromText(s.text, { source: 'uploaded', fileName: s.fileName });
      if (s.mode === 'paste' && s.text) return profileFromText(s.text, { source: 'paste' });
      return profileFromState(RH2.builder.state() || {});
    },
    describe() {
      const s = this.get();
      if (s.mode === 'uploaded') return { mode: 'uploaded', label: 'Uploaded: ' + (s.fileName || 'resume file') };
      if (s.mode === 'paste') return { mode: 'paste', label: 'Pasted resume text' };
      return { mode: 'builder', label: 'Resume Builder' };
    },
    /* Render the shared "choose a resume source" bar inside `host`.
       opts.onChange(profile) fires whenever the active resume changes. */
    mount(host, opts) {
      const o = opts || {};
      let src = resumeSource.get();
      let busy = false;
      let uploadError = '';
      let dragOver = false;
      let muted = 0;
      /* Store without echoing back into this widget: an empty uploaded/paste state is
         stored as-is, while resumeSource.get() normalises it to "builder" for analysis. */
      function setStored(next) { muted++; try { resumeSource.set(next); } finally { muted--; } }

      function changed() { if (typeof o.onChange === 'function') { try { o.onChange(resumeSource.profile()); } catch (e) { console.error(e); } } }
      function paint() {
        host.innerHTML = '<div class="v2-source">' +
          '<div class="v2-seg" role="group" aria-label="Choose which resume to analyze">' +
            ['builder', 'uploaded', 'paste'].map(k => '<button type="button" class="v2-seg-btn' + (src.mode === k ? ' is-on' : '') + '" data-src="' + k + '" aria-pressed="' + (src.mode === k) + '">' + RH2.icon(k === 'builder' ? 'edit' : k === 'uploaded' ? 'upload' : 'doc') + '<span>' + (k === 'builder' ? 'From builder' : k === 'uploaded' ? 'Upload file' : 'Paste text') + '</span></button>').join('') +
          '</div><div class="v2-source-body"></div></div>';
        RH2.qsa('.v2-seg-btn', host).forEach(b => b.addEventListener('click', () => setMode(b.dataset.src)));
        paintBody();
      }
      function setMode(mode) {
        if (mode === src.mode) return;
        uploadError = '';
        if (mode === 'builder') src = { mode: 'builder' };
        else if (mode === 'paste') src = { mode: 'paste', text: (src.text || '') };
        else src = { mode: 'uploaded', text: '', fileName: '' };
        setStored(src);
        paint();
        if (mode !== 'paste') changed();
      }
      function paintBody() {
        const body = host.querySelector('.v2-source-body');
        if (!body) return;
        if (src.mode === 'builder') {
          const st = RH2.builder.state() || {};
          const prof = profileFromState(st);
          const ok = isUsableProfile(prof);
          body.innerHTML = ok
            ? '<div class="v2-source-ok">' + RH2.icon('check') + '<div><strong>' + RH2.esc(prof.header.fullName || 'Your builder resume') + '</strong><span>' + (prof.header.jobTitle ? RH2.esc(prof.header.jobTitle) + ' · ' : '') + prof.wordCount + ' words · ' + prof.skills.length + ' skills detected · auto-updates as you edit</span></div></div>' +
              '<div class="v2-source-links"><a href="#editor" class="v2-link">Open the Resume Builder ' + RH2.icon('arrow') + '</a></div>'
            : RH2.alert('warn', '<strong>Your Resume Builder is empty.</strong> Fill it in and come back — or upload / paste a resume instead.') +
              '<div class="v2-source-actions"><a href="#editor" class="btn btn-primary btn-sm">Open the Resume Builder</a><button type="button" class="btn btn-secondary btn-sm" data-act="sample">Try a sample resume</button></div>';
        } else if (src.mode === 'uploaded') {
          if (busy) {
            body.innerHTML = RH2.loading('Reading your file in the browser…');
          } else if (src.text) {
            const sizeKb = Math.max(1, Math.round((src.size || src.text.length) / 1024));
            body.innerHTML = '<div class="v2-source-ok">' + RH2.icon('doc') +
              '<div><strong>' + RH2.esc(src.fileName || 'Resume file') + '</strong><span>' + sizeKb + ' KB · ' + src.text.length.toLocaleString() + ' characters extracted · processed locally in your browser</span></div>' +
              '<button type="button" class="v2-icon-btn" data-act="clear-upload" aria-label="Remove uploaded file" title="Remove file">' + RH2.icon('x') + '</button></div>' +
              '<pre class="v2-source-preview" tabindex="0" aria-label="Extracted resume text preview">' + RH2.esc(src.text.slice(0, 1400) + (src.text.length > 1400 ? '\n…' : '')) + '</pre>' +
              '<div class="v2-source-actions"><label class="v2-link v2-file-label">Replace file<input type="file" class="v2-sr-file" data-role="file" accept=".pdf,.docx,.txt,application/pdf,text/plain"></label></div>';
          } else {
            body.innerHTML = (uploadError ? RH2.alert('error', RH2.esc(uploadError) + ' <button type="button" class="v2-link" data-act="to-paste">Paste the text instead</button>') : '') +
              '<label class="v2-drop' + (dragOver ? ' is-drag' : '') + '" data-role="drop">' + RH2.icon('upload') +
                '<span class="v2-drop-title">Drop your resume here, or <u>browse files</u></span>' +
                '<span class="v2-drop-sub">PDF, DOCX or TXT · up to 5 MB · read entirely in your browser — nothing is uploaded</span>' +
                '<input type="file" class="v2-sr-file" data-role="file" accept=".pdf,.docx,.txt,application/pdf,text/plain">' +
              '</label>' +
              '<div class="v2-source-actions"><button type="button" class="btn btn-secondary btn-sm" data-act="sample-upload">Load a sample resume file</button></div>';
          }
        } else {
          const val = src.text || '';
          body.innerHTML = '<label class="v2-sr-label" for="v2-src-paste">Paste your resume text</label>' +
            '<textarea id="v2-src-paste" class="v2-sr-textarea" data-role="paste" rows="7" placeholder="Paste everything — name, contact details, summary, skills, experience, projects, education…" spellcheck="false">' + RH2.esc(val) + '</textarea>' +
            '<div class="v2-source-meta"><span data-role="count">' + countWords(val) + ' words · ' + val.length.toLocaleString() + ' characters' + (val && val.length < 60 ? ' — add a little more text' : '') + '</span>' +
              '<span class="v2-source-actions"><button type="button" class="v2-link" data-act="sample-paste">Use sample resume</button>' + (val ? '<button type="button" class="v2-link" data-act="clear-paste">Clear</button>' : '') + '</span></div>';
        }
        bindBody(body);
      }
      function bindBody(body) {
        const act = body.querySelector('[data-act="sample"]');
        if (act) act.addEventListener('click', () => { src = { mode: 'paste', text: SAMPLE_RESUME }; setStored(src); paint(); changed(); });
        const act2 = body.querySelector('[data-act="sample-upload"]');
        if (act2) act2.addEventListener('click', () => {
          const file = new File([SAMPLE_RESUME], 'Priya-Sharma-Resume.txt', { type: 'text/plain' });
          handleFile(file);
        });
        const act3 = body.querySelector('[data-act="sample-paste"]');
        if (act3) act3.addEventListener('click', () => { src = { mode: 'paste', text: SAMPLE_RESUME }; setStored(src); paint(); changed(); });
        const act4 = body.querySelector('[data-act="clear-paste"]');
        if (act4) act4.addEventListener('click', () => { src = { mode: 'paste', text: '' }; setStored(src); paint(); changed(); });
        const act5 = body.querySelector('[data-act="clear-upload"]');
        if (act5) act5.addEventListener('click', () => { uploadError = ''; src = { mode: 'uploaded', text: '', fileName: '' }; setStored(src); paint(); changed(); });
        const act6 = body.querySelector('[data-act="to-paste"]');
        if (act6) act6.addEventListener('click', () => { uploadError = ''; src = { mode: 'paste', text: '' }; setStored(src); paint(); });
        const fileInput = body.querySelector('[data-role="file"]');
        if (fileInput) fileInput.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) handleFile(f); });
        const drop = body.querySelector('[data-role="drop"]');
        if (drop) {
          ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); dragOver = true; drop.classList.add('is-drag'); }));
          ['dragleave', 'dragend'].forEach(ev => drop.addEventListener(ev, () => { dragOver = false; drop.classList.remove('is-drag'); }));
          drop.addEventListener('drop', e => {
            e.preventDefault(); dragOver = false; drop.classList.remove('is-drag');
            const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (f) handleFile(f);
          });
        }
        const ta = body.querySelector('[data-role="paste"]');
        if (ta) {
          const onInput = RH2.debounce(() => {
            src = { mode: 'paste', text: ta.value };
            setStored(src);
            const c = body.querySelector('[data-role="count"]');
            if (c) c.textContent = countWords(ta.value) + ' words · ' + ta.value.length.toLocaleString() + ' characters' + (ta.value && ta.value.length < 60 ? ' — add a little more text' : '');
            /* the Clear button is only rendered for non-empty text; add it on first input without repainting (keeps caret) */
            const actions = body.querySelector('.v2-source-actions');
            if (ta.value && actions && !actions.querySelector('[data-act="clear-paste"]')) {
              const clr = document.createElement('button');
              clr.type = 'button'; clr.className = 'v2-link'; clr.dataset.act = 'clear-paste'; clr.textContent = 'Clear';
              clr.addEventListener('click', () => { src = { mode: 'paste', text: '' }; setStored(src); paint(); changed(); });
              actions.appendChild(clr);
            }
            changed();
          }, 350);
          ta.addEventListener('input', onInput);
        }
      }
      async function handleFile(file) {
        busy = true; uploadError = '';
        paintBody();
        try {
          const res = await RH2.extract.readResumeFile(file);
          busy = false;
          src = { mode: 'uploaded', text: res.text, fileName: res.fileName, kind: res.kind, size: res.size };
          setStored(src);
          paintBody();
          changed();
          RH2.toast('Read ' + res.fileName + ' (' + res.text.length.toLocaleString() + ' characters)', 'success');
        } catch (err) {
          busy = false;
          uploadError = (err && err.message) || 'Could not read that file.';
          src = { mode: 'uploaded', text: '', fileName: '' };
          paintBody();
        }
      }
      const onSource = () => {
        if (busy || muted) return;
        const cur = resumeSource.get();
        /* repaint when another widget (or an example button) changed the source; skip self-echoes */
        if (cur.mode !== src.mode || (cur.text || '') !== (src.text || '')) { src = cur; paint(); }
      };
      RH2.on('resume-source', onSource);
      paint();
      return { refresh() { src = resumeSource.get(); paint(); }, showPaste() { setMode('paste'); }, destroy() { RH2.off('resume-source', onSource); } };
    }
  };

  Object.assign(E, {
    EMAIL_RE, BULLET_RE, DATE_RE,
    str, countWords, escapeRe, splitLines, uniq, cap, decap, trimPunct,
    parseLinks, findPhone, validEmail, phoneDigits,
    detectSkills, probeSkill, skillCategory, extractJdInfo, roleFromJd, bestRoleForSkills,
    profileFromState, profileFromText, isUsableProfile, allBullets, evidenceEntries, profileTextAll, finalizeProfile,
    SAMPLE_RESUME, resumeSource
  });
  RH2.resumeSource = resumeSource;
})();
