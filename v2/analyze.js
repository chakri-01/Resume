/* ResumeHealth V2 — resume engine part 2: resume analyzer, ATS compatibility estimator
   and job-description matcher. Deterministic, local, explainable scoring. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const D = RH2.data || {};
  const E = RH2.engine = RH2.engine || {};

  const ACTION_VERBS = ('led|built|developed|created|designed|implemented|launched|improved|reduced|increased|optimized|optimised|automated|managed|mentored|delivered|collaborated|analyzed|analysed|architected|migrated|streamlined|spearheaded|drove|achieved|generated|negotiated|coordinated|established|introduced|refactored|shipped|cut|boosted|resolved|trained|owned|modernized|integrated|tested|documented|presented|researched|wrote|produced|planned|organized|organised|supervised|advised|coached|facilitated|identified|eliminated|accelerated|transformed|redesigned|scaled|engineered|deployed|monitored|maintained|supported|partnered|initiated|pioneered|executed|directed|chaired|reviewed|audited|forecasted|helped|assisted|prepared|processed|reconciled|sourced|recruited|tutored|volunteered|won|saved|grew|raised|authored|programmed|configured|debugged|benchmarked|prototyped|validated|mapped|modeled|modelled|visualized|visualised|summarized|summarised|published|edited|translated|represented|orchestrated|championed|overhauled|revamped|upgraded|secured|minimized|minimised|maximized|maximised|expanded|cultivated|guided|educated|scheduled|reported|corrected|assembled|installed|repaired|prepared|served|promoted|closed|handled|examined|diagnosed|resolved').split('|');
  const ACTION_SET = {};
  ACTION_VERBS.forEach(v => { ACTION_SET[v] = true; });

  /* ~60 commonly misspelled words (real misspellings only — not UK/US variants). */
  const SPELLING = {
    recieve: 'receive', recieved: 'received', recieving: 'receiving', seperate: 'separate', seperated: 'separated', seperately: 'separately',
    definately: 'definitely', occured: 'occurred', occuring: 'occurring', untill: 'until', accomodate: 'accommodate', acheive: 'achieve',
    acheived: 'achieved', acheivement: 'achievement', managment: 'management', enviroment: 'environment', goverment: 'government',
    buisness: 'business', succesful: 'successful', sucessful: 'successful', responsable: 'responsible', comunication: 'communication',
    comunicate: 'communicate', writting: 'writing', developement: 'development', devlopment: 'development', experiance: 'experience',
    knowlege: 'knowledge', langauge: 'language', tecnology: 'technology', techology: 'technology', profecient: 'proficient',
    profficient: 'proficient', analitics: 'analytics', analyis: 'analysis', anaylsis: 'analysis', colaborate: 'collaborate',
    colaboration: 'collaboration', teammwork: 'teamwork', leadreship: 'leadership', organisaton: 'organization', orgnization: 'organization',
    implementaion: 'implementation', implementtion: 'implementation', maintainance: 'maintenance', maintenence: 'maintenance',
    perfomance: 'performance', performace: 'performance', alot: 'a lot', cant: "can't", dont: "don't", doesnt: "doesn't", didnt: "didn't",
    wont: "won't", isnt: "isn't", wasnt: "wasn't", werent: "weren't", couldnt: "couldn't", shouldnt: "shouldn't", wouldnt: "wouldn't",
    hasnt: "hasn't", havent: "haven't", thier: 'their', freind: 'friend', beleive: 'believe', calender: 'calendar', cemetary: 'cemetery',
    concious: 'conscious', embarass: 'embarrass', existance: 'existence', foriegn: 'foreign', gaurd: 'guard', harrass: 'harass',
    independant: 'independent', liason: 'liaison', neccessary: 'necessary', necesary: 'necessary', noticable: 'noticeable',
    occassion: 'occasion', persistant: 'persistent', priviledge: 'privilege', publically: 'publicly', recomend: 'recommend',
    reccomend: 'recommend', refered: 'referred', relevent: 'relevant', rythm: 'rhythm', sucess: 'success', supercede: 'supersede',
    tommorow: 'tomorrow', tounge: 'tongue', truely: 'truly', withdrawl: 'withdrawal', adaptabilty: 'adaptability', responsibilty: 'responsibility',
    attenton: 'attention', detials: 'details', detailled: 'detailed', developped: 'developed', enginer: 'engineer', enginering: 'engineering',
    enterprize: 'enterprise', presentaton: 'presentation', presentatons: 'presentations', progamming: 'programming',
    softwear: 'software', softwares: 'software', sumary: 'summary', summay: 'summary', techncal: 'technical', techincal: 'technical'
  };

  const WEAK_PHRASES = [
    ['responsible for', 'Say what you did and the outcome — "Led", "Owned", "Managed" + result.'],
    ['worked on', 'Be specific: what did you build, and what changed because of it?'],
    ['worked with', 'Show what you achieved together — "Partnered with … to …".'],
    ['helped with', 'Describe your own contribution — "Built", "Implemented", "Ran".'],
    ['helped to', 'Describe your own contribution with a stronger verb.'],
    ['duties included', 'Use achievement bullets, not a list of duties.'],
    ['assisted in', 'Say what you personally delivered and the result.'],
    ['in charge of', 'Prefer "Led" or "Managed" plus the scope (team size, budget, timeline).'],
    ['hard worker', 'Show it with an achievement instead of saying it.'],
    ['hard-working', 'Show it with an achievement instead of saying it.'],
    ['team player', 'Prove it with an example of collaboration and its outcome.'],
    ['detail oriented', 'Show it with an example, or remove the phrase.'],
    ['detail-oriented', 'Show it with an example, or remove the phrase.'],
    ['go-getter', 'Replace with a concrete achievement.'],
    ['self-starter', 'Replace with a concrete achievement.'],
    ['think outside the box', 'Replace with an example of a creative solution.'],
    ['out of the box', 'Replace with an example of a creative solution.'],
    ['various', 'Name the specific tools, tasks or teams.'],
    ['etc.', 'Replace "etc." with the specific items that matter.'],
    ['familiar with', 'Show hands-on use in a project instead.'],
    ['utilize', 'Use "use" or a stronger, more specific verb.'],
    ['utilized', 'Use "used" or a stronger, more specific verb.'],
    ['proven track record', 'Replace with the actual result you achieved.'],
    ['results-driven', 'Show the results instead of claiming to be driven by them.'],
    ['dynamic professional', 'Cut the filler and start with what you do.'],
    ['passionate about', 'Show passion through work you actually did.'],
    ['synergy', 'Use plain language.'],
    ['seeking a position', 'Your objective is the job you are applying for — say what you offer instead.'],
    ['references available', 'Remove — references are assumed and this wastes space.'],
    ['duties and responsibilities', 'Use achievement bullets instead of duty lists.']
  ];

  function hasPhrase(text, phrase) {
    const t = String(text || '');
    const p = String(phrase || '').trim();
    if (!p) return false;
    const parts = p.toLowerCase().split(/\s+/).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    try { return new RegExp('(?:^|[^a-z0-9])' + parts.join('[\\s-]+') + '(?![a-z0-9])', 'i').test(t); } catch (e) { return t.toLowerCase().indexOf(p.toLowerCase()) >= 0; }
  }
  function pct(n, d) { return d > 0 ? n / d : 0; }
  function startsWithVerb(text) {
    const m = String(text || '').replace(/^[^A-Za-z]+/, '').match(/^([A-Za-z]+)/);
    return Boolean(m && ACTION_SET[m[1].toLowerCase()]);
  }
  function isQuantified(text) {
    const t = String(text || '');
    return /[$€£₹]\s?\d|\b\d+(\.\d+)?\s?%|\b\d+(\.\d+)?x\b|\b\d+\+|[\d,]+\s*(k|m|bn)\b|\b\d+\s+(users?|customers?|clients?|people|members?|teams?|agents?|students?|hours?|hrs?|days?|weeks?|months?|years?|projects?|tests?|bugs?|pages?|requests?|tickets?|leads?|accounts?|stores?|percent|points?|pts?|languages?|countries?|cities?)\b/i.test(t) || /\b(from|by|to)\s+\d+(\.\d+)?\b/i.test(t) || /\b(two|three|four|five|six|seven|eight|nine|ten|double|triple|half|twice)\b/i.test(t);
  }
  function grade(score) {
    return score >= 85 ? { label: 'Excellent', tone: 'good' } : score >= 72 ? { label: 'Strong', tone: 'good' } : score >= 58 ? { label: 'Good', tone: 'ok' } : score >= 42 ? { label: 'Needs work', tone: 'warn' } : { label: 'Major gaps', tone: 'bad' };
  }
  function findSpelling(text) {
    const t = String(text || '');
    const out = [];
    Object.keys(SPELLING).forEach(bad => {
      const re = new RegExp('(^|[^a-z])(' + bad + ')(?![a-z])', 'gi');
      const m = t.match(re);
      if (m && m.length) {
        const first = (t.match(new RegExp('(^|[^a-z])(' + bad + ')(?![a-z])', 'i')) || ['', '', bad]);
        const raw = first[2] || bad;
        const sug = /^[A-Z]/.test(raw) ? SPELLING[bad].charAt(0).toUpperCase() + SPELLING[bad].slice(1) : SPELLING[bad];
        out.push({ wrong: raw, suggestion: sug, count: m.length });
      }
    });
    return out;
  }
  function findWeakPhrases(text) {
    const t = String(text || '');
    const out = [];
    WEAK_PHRASES.forEach(pair => {
      const phrase = pair[0];
      const re = new RegExp('(?:^|[^a-z])' + phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\?\./g, '\\.?') + '(?![a-z])', 'gi');
      const m = t.match(re);
      if (m && m.length) out.push({ phrase: phrase, hint: pair[1], count: m.length });
    });
    return out;
  }
  function findRepeated(text) {
    const out = [];
    const seen = {};
    const re = /\b([A-Za-z]{3,})\s+\1\b/gi;
    let m;
    while ((m = re.exec(String(text || '')))) {
      const key = m[1].toLowerCase();
      if (!seen[key]) { seen[key] = true; out.push({ word: m[1], text: m[0] }); }
    }
    return out;
  }

  /* =====================================================================
     RESUME ANALYZER — weighted checks totalling 100 points
     ===================================================================== */
  function analyzeResume(profile) {
    const p = profile || {};
    const h = p.header || {};
    const text = p.rawText || '';
    const words = p.wordCount || E.countWords(text);
    const bullets = E.allBullets(p);
    const ev = E.evidenceEntries(p);
    const skills = p.skills || [];
    const present = p.present || {};
    const edu = (p.entries.education || []).filter(e => e.title || e.org);
    const checks = [];
    function add(key, label, max, score, note) {
      checks.push({ key: key, label: label, max: max, score: Math.max(0, Math.min(max, Math.round(score))), note: note || '' });
    }

    /* 1. Contact & links (16) */
    const emailOk = E.validEmail(h.email);
    add('email', 'Email address', 8, emailOk ? 8 : 0, emailOk ? 'Found: ' + h.email : 'No valid email address found.');
    const phoneOk = E.phoneDigits(h.phone).length >= 10;
    add('phone', 'Phone number', 4, phoneOk ? 4 : 0, phoneOk ? 'Found a phone number.' : 'Add a phone number with country code.');
    const links = h.links || [];
    add('links', 'Online links', 4, links.length ? 4 : 0, links.length ? links.length + ' link' + (links.length > 1 ? 's' : '') + ' found (LinkedIn, GitHub, portfolio…).' : 'Add a LinkedIn, GitHub or portfolio link.');

    /* 2. Name & headline (5) */
    add('identity', 'Name & headline', 5, (h.fullName ? 3 : 0) + (h.jobTitle ? 2 : 0), (h.fullName ? h.fullName : 'Name missing') + (h.jobTitle ? ' · ' + h.jobTitle : ' · no headline/title under the name'));

    /* 3. Summary (10) */
    const sum = String(p.sections.summary || '').trim();
    const sumWords = E.countWords(sum);
    let sumScore = 0;
    if (sumWords >= 10) sumScore += 4; else if (sumWords > 0) sumScore += 2;
    if (sumWords >= 30 && sumWords <= 100) sumScore += 3; else if (sumWords >= 15 && sumWords <= 140) sumScore += 1;
    const sumLower = sum.toLowerCase();
    const roleWords = String(h.jobTitle || '').toLowerCase().split(/[^a-z+#.]+/).filter(w => w.length >= 4);
    const relevant = sumWords >= 10 && (skills.some(s => hasPhrase(sumLower, s.toLowerCase()) || hasPhrase(sumLower, s.toLowerCase().split(/[\s/]+/)[0])) || roleWords.some(w => hasPhrase(sumLower, w)));
    if (sumWords >= 10) sumScore += relevant ? 3 : 1;
    add('summary', 'Professional summary', 10, sumScore, sumWords === 0 ? 'No summary found.' : sumWords + ' words' + (sumWords >= 30 && sumWords <= 100 ? ' — good length' : sumWords < 30 ? ' — aim for 30–100 words' : sumWords > 100 ? ' — trim to 30–100 words' : '') + (relevant ? ', mentions your role/skills.' : ', make it specific to your target role.'));

    /* 4. Experience, internships & projects (18) */
    const n = ev.length;
    const breadth = n >= 3 ? 6 : n === 2 ? 4 : n === 1 ? 2 : 0;
    const bulletCount = bullets.length;
    const bScore = bulletCount >= 6 ? 6 : bulletCount >= 3 ? 4 : bulletCount >= 1 ? 2 : 0;
    const dated = ev.filter(e => e.dates).length;
    const dScore = n === 0 ? 0 : dated >= Math.ceil(n / 2) ? 3 : dated > 0 ? 2 : 0;
    const deep = ev.filter(e => (e.bullets || []).length >= 2).length;
    const depth = deep >= 2 ? 3 : deep === 1 ? 2 : n > 0 ? 1 : 0;
    add('evidence', 'Experience, internships & projects', 18, breadth + bScore + dScore + depth,
      n === 0 ? 'No work experience, internships or projects found.' : n + ' entr' + (n === 1 ? 'y' : 'ies') + ' · ' + bulletCount + ' bullet' + (bulletCount === 1 ? '' : 's') + ' · ' + dated + ' with dates');

    /* 5. Education (10) */
    let eduScore = 0;
    let eduNote = 'No education section found.';
    if (edu.length) {
      eduScore = 7;
      const hasDate = edu.some(e => e.dates);
      const hasDetail = edu.some(e => (e.bullets || []).length || /gpa|cgpa|honou?rs|coursework|percentage|grade|university|college|institute/i.test([e.title, e.org].concat(e.bullets || []).join(' ')));
      if (hasDate) eduScore += 2;
      if (hasDetail) eduScore += 1;
      eduNote = (edu[0].title || edu[0].org || 'Education entry') + (hasDate ? ' · dates included' : ' · add graduation dates (or expected year)');
    }
    add('education', 'Education', 10, eduScore, eduNote);

    /* 6. Skills (12) */
    const sc = skills.length;
    const skillScore = sc >= 8 ? 12 : sc >= 5 ? 9 : sc >= 3 ? 6 : sc >= 1 ? 3 : 0;
    add('skills', 'Skills & keywords', 12, skillScore, sc === 0 ? 'No recognised skills detected.' : sc + ' recognised skill' + (sc === 1 ? '' : 's') + (sc >= 8 ? ' — strong list.' : ' — aim for 8–12 relevant skills.'));

    /* 7. Bullet structure (10) */
    const verbHits = bullets.filter(b => startsWithVerb(b.text)).length;
    const verbRatio = pct(verbHits, bulletCount);
    const lens = bullets.map(b => E.countWords(b.text));
    const avgLen = lens.length ? lens.reduce((a, b) => a + b, 0) / lens.length : 0;
    let bStruct = 0;
    if (bulletCount >= 4) bStruct += 4; else if (bulletCount >= 2) bStruct += 2; else if (bulletCount === 1) bStruct += 1;
    if (bulletCount) bStruct += verbRatio >= 0.7 ? 3 : verbRatio >= 0.4 ? 2 : verbHits > 0 ? 1 : 0;
    if (bulletCount) bStruct += (avgLen >= 8 && avgLen <= 32) ? 3 : (avgLen >= 5 && avgLen <= 45) ? 2 : 1;
    add('bullets', 'Bullet-point structure', 10, bStruct,
      bulletCount === 0 ? 'No bullet points found.' : bulletCount + ' bullets · ' + Math.round(verbRatio * 100) + '% start with an action verb · average ' + Math.round(avgLen) + ' words each');

    /* 8. Quantified achievements (8) */
    const qHits = bullets.filter(b => isQuantified(b.text)).length;
    const qRatio = pct(qHits, bulletCount);
    const qScore = bulletCount ? (qRatio >= 0.5 ? 8 : qRatio >= 0.25 ? 6 : qRatio >= 0.12 ? 4 : qHits > 0 ? 2 : 0) : (isQuantified(text) ? 2 : 0);
    add('quantified', 'Measurable results', 8, qScore, bulletCount ? qHits + ' of ' + bulletCount + ' bullets (' + Math.round(qRatio * 100) + '%) include numbers, %, or scale.' : 'Add bullets with measurable outcomes.');

    /* 9. Length (6) */
    const lenScore = (words >= 320 && words <= 800) ? 6 : (words >= 250 && words <= 950) ? 4 : (words >= 150 && words <= 1150) ? 2 : (words > 1150 ? 1 : 0);
    add('length', 'Length', 6, lenScore, words + ' words' + (words < 250 ? ' — too short, aim for 350–700' : words > 950 ? ' — too long, trim toward 350–700' : ' — good range'));

    /* 10. Formatting & consistency (5) */
    let fmt = 5;
    const fmtNotes = [];
    const presCount = ['summary', 'skills', 'experience', 'projects', 'education'].filter(k => present[k]).length;
    if (presCount < 3) { fmt -= 2; fmtNotes.push('fewer than 3 standard sections detected'); }
    const textLines = text.split('\n');
    const maxLine = textLines.reduce((m, l) => Math.max(m, l.length), 0);
    if (maxLine > 240) { fmt -= 1; fmtNotes.push('some lines are very long (over 240 characters)'); }
    const glyphSet = {}; (text.match(/[•▪◦‣·●○■□➢➤►]/g) || []).forEach(g => { glyphSet[g] = 1; });
    if (Object.keys(glyphSet).length > 1) { fmt -= 1; fmtNotes.push('mixed bullet symbols'); }
    const firstPerson = bullets.some(b => /(^|\s)(I|my|me|My|Me)\s/.test(b.text));
    if (firstPerson) { fmt -= 1; fmtNotes.push('first-person words ("I", "my") in bullets'); }
    if (/\t{3,}/.test(text) || /\S\s{7,}\S[^\n]*\S\s{7,}\S/.test(text)) { fmt -= 1; fmtNotes.push('column/table spacing detected — single-column text is safer for ATS'); }
    fmt = Math.max(0, fmt);
    add('formatting', 'Formatting & consistency', 5, fmt, fmtNotes.length ? 'Issues: ' + fmtNotes.join('; ') + '.' : 'Clean structure, consistent bullets, no first-person wording.');

    const total = Math.min(100, checks.reduce((s, c) => s + c.score, 0));
    const g = grade(total);

    /* ---------- detailed text checks ---------- */
    const spelling = findSpelling(text);
    const weak = findWeakPhrases(text);
    const repeated = findRepeated(text);

    /* ---------- issues + recommendations ---------- */
    const issues = [];
    function issue(severity, title, detail, fix) { issues.push({ severity: severity, title: title, detail: detail, fix: fix }); }
    if (!emailOk) issue('high', 'Add a valid email address', 'Recruiters and ATS software look for an email in the header.', 'Add a professional email address at the top of your resume (e.g. firstname.lastname@email.com).');
    if (!phoneOk) issue('medium', 'Add a phone number', 'No phone number with at least 10 digits was found.', 'Add a phone number with your country code so recruiters can call you.');
    if (!links.length) issue('medium', 'Add at least one professional link', 'No LinkedIn, GitHub or portfolio link was found.', 'Add a LinkedIn, GitHub or portfolio URL in the header — recruiters check them.');
    if (!h.fullName) issue('high', 'Your name was not detected', 'The header should start with your full name.', 'Put your full name as the first line, in a larger font size.');
    if (!h.jobTitle) issue('medium', 'Add a headline under your name', 'A target title helps recruiters and ATS match you to the role.', 'Add the job title you are targeting directly under your name (e.g. "Frontend Developer").');
    if (sumWords === 0) issue('high', 'Add a professional summary', 'There is no summary section.', 'Write a 2–3 sentence summary (30–100 words) that names your role, top skills and one standout result.');
    else if (sumWords < 25) issue('medium', 'Expand your summary', 'Your summary is only ' + sumWords + ' words.', 'Expand the summary to 30–100 words: who you are, your strongest 2–3 skills and what you have delivered.');
    else if (sumWords > 140) issue('low', 'Shorten your summary', 'Your summary is ' + sumWords + ' words — recruiters skim.', 'Trim the summary to 30–100 words so it stays skimmable.');
    if (sumWords >= 10 && !relevant) issue('low', 'Make your summary role-specific', 'The summary does not mention your target title or any of your skills.', 'Name your target role and 2–3 of your strongest skills in the first sentence of the summary.');
    if (n === 0) issue('high', 'Add experience, internships or projects', 'No experience, internship or project entries were found.', 'Add at least one experience, internship or project entry with 2–4 bullet points showing what you did and the result.');
    if (n > 0 && bulletCount === 0) issue('high', 'Turn your descriptions into bullet points', 'Entries were found but no bullet points.', 'Rewrite each description as 2–4 short bullets that start with an action verb and end with an outcome.');
    if (bulletCount > 0 && verbRatio < 0.4) issue('medium', 'Start bullets with stronger verbs', 'Only ' + Math.round(verbRatio * 100) + '% of your bullets start with an action verb.', 'Start each bullet with a strong action verb such as Led, Built, Designed, Improved or Reduced.');
    if (bulletCount > 0 && qHits === 0) issue('high', 'Add numbers to your bullet points', 'None of your ' + bulletCount + ' bullets include a number, percentage or scale.', 'Add measurable results to at least half of your bullets — percentages, counts, time or money saved (e.g. "cut load time by 28%").');
    else if (bulletCount > 0 && qRatio < 0.25) issue('medium', 'Quantify more of your bullets', 'Only ' + Math.round(qRatio * 100) + '% of bullets include numbers.', 'Add a metric to more bullets — how many, how much, how fast, or by what percentage.');
    if (bulletCount > 0 && avgLen > 45) issue('low', 'Shorten some bullet points', 'Bullets average ' + Math.round(avgLen) + ' words.', 'Keep each bullet to roughly 12–24 words — one idea per bullet.');
    if (bulletCount > 0 && avgLen < 6) issue('low', 'Bullets are very short', 'Bullets average only ' + Math.round(avgLen) + ' words.', 'Add a little context to very short bullets: what you did, how, and with what result.');
    if (sc === 0) issue('high', 'Add a skills section', 'No recognised skills were detected.', 'Add a Skills section listing 8–12 concrete skills (tools, languages, frameworks) that you can back up in your experience.');
    else if (sc < 5) issue('medium', 'List more relevant skills', 'Only ' + sc + ' recognised skill' + (sc === 1 ? '' : 's') + ' found.', 'Add the tools, languages and frameworks you genuinely use — aim for 8–12 in the Skills section.');
    if (!edu.length) issue('medium', 'Add your education', 'No education entry was found.', 'Add your degree or qualification, institution and graduation year (or expected year).');
    else if (!edu.some(e => e.dates)) issue('low', 'Add dates to your education', 'Your education entry has no year.', 'Add your graduation year or expected graduation date to the education entry.');
    if (!present.certifications) issue('low', 'Add certifications or achievements', 'No certifications, courses or awards were found.', 'Add relevant certifications, courses or achievements (e.g. hackathons, awards, MOOC certificates) — they strengthen a short resume.');
    if (words < 250) issue('medium', 'Your resume is short', 'About ' + words + ' words were analysed.', 'Aim for 350–700 words: add detail to your bullets, projects and skills.');
    else if (words > 950) issue('low', 'Your resume is long', 'About ' + words + ' words were analysed.', 'Trim toward 350–700 words — keep the strongest, most recent and most relevant achievements.');
    if (spelling.length) {
      const nSp = spelling.reduce((s, x) => s + x.count, 0);
      issue(nSp >= 3 ? 'high' : 'medium', 'Fix ' + nSp + ' likely spelling mistake' + (nSp === 1 ? '' : 's'), spelling.slice(0, 4).map(s => '"' + s.wrong + '" → "' + s.suggestion + '"').join(', '), 'Correct these spelling mistakes — they are easy for recruiters to spot: ' + spelling.slice(0, 6).map(s => s.wrong + ' → ' + s.suggestion).join(', ') + '.');
    }
    if (weak.length) issue('low', 'Replace weak or filler phrases', weak.slice(0, 4).map(w => '"' + w.phrase + '"').join(', ') + (weak.length > 4 ? ' and more' : '') + '.', 'Replace weak phrases with specific achievements: ' + weak.slice(0, 4).map(w => '"' + w.phrase + '" → ' + w.hint).join(' '));
    if (repeated.length) issue('low', 'Remove repeated words', repeated.slice(0, 3).map(r => '"' + r.word + ' ' + r.word + '"').join(', ') + '.', 'Remove the repeated words: ' + repeated.slice(0, 4).map(r => r.text).join(', ') + '.');
    if (fmtNotes.length) issue('low', 'Fix formatting inconsistencies', RH2.cap(fmtNotes.join('; ')) + '.', 'Use one standard bullet symbol across the whole resume, keep lines short, start bullets with verbs (no "I" or "my"), and avoid tables/columns for ATS-friendly files.');

    const order = { high: 0, medium: 1, low: 2 };
    issues.sort((a, b) => order[a.severity] - order[b.severity]);

    const recommendations = [];
    issues.forEach(i => { if (recommendations.indexOf(i.fix) < 0 && recommendations.length < 8) recommendations.push(i.fix); });
    const br = E.bestRoleForSkills(new Set(skills));
    if (br && br.role) {
      const missingTop = br.role.skills.filter(s => skills.indexOf(s) < 0).slice(0, 4);
      if (missingTop.length && br.have >= 2) {
        recommendations.push('Your resume reads like a ' + br.role.name + ' profile. If you have real experience with ' + missingTop.join(', ') + ', add it with an example — these are commonly expected for this role.');
      }
    }
    if (!recommendations.length) recommendations.push('Your resume is in great shape — tailor the summary and skills to each job description before you apply.');

    const coverage = [
      { key: 'contact', label: 'Contact details', ok: emailOk && phoneOk },
      { key: 'links', label: 'Online links', ok: links.length > 0 },
      { key: 'summary', label: 'Summary', ok: sumWords >= 30 && relevant },
      { key: 'skills', label: 'Skills (5+)', ok: sc >= 5 },
      { key: 'evidence', label: 'Experience / projects', ok: n > 0 && bulletCount >= 2 },
      { key: 'results', label: 'Measurable results', ok: qRatio >= 0.25 },
      { key: 'education', label: 'Education', ok: edu.length > 0 },
      { key: 'extras', label: 'Certifications / extras', ok: Boolean(present.certifications) }
    ];

    return {
      score: total, grade: g, checks: checks, issues: issues, recommendations: recommendations, coverage: coverage,
      stats: {
        words: words, characters: text.length, bullets: bulletCount, quantified: qHits, quantifiedPct: Math.round(qRatio * 100),
        actionPct: Math.round(verbRatio * 100), avgBulletWords: Math.round(avgLen), skills: sc, entries: n, dated: dated,
        readingMinutes: Math.max(1, Math.round(words / 200))
      },
      spelling: spelling, weak: weak, repeated: repeated, engine: 'local', generatedAt: Date.now()
    };
  }

  /* =====================================================================
     ATS COMPATIBILITY CHECKER — an estimate, never a guarantee
     ===================================================================== */
  const ATS_DISCLAIMER = 'This is an estimate based on common ATS best practices and the words in your resume — it is not a guarantee of how any specific applicant tracking system will read or score your resume. Always check the real application form and, when you can, upload a single-column PDF or DOCX.';

  function analyzeAts(profile, jdText) {
    const p = profile || {};
    const h = p.header || {};
    const text = p.rawText || '';
    const jd = String(jdText || '').trim();
    const hasJd = jd.length >= 40;
    const emailOk = E.validEmail(h.email);
    const phoneOk = E.phoneDigits(h.phone).length >= 10;
    const links = h.links || [];
    const bullets = E.allBullets(p);
    const ev = E.evidenceEntries(p);
    const skills = p.skills || [];
    const present = p.present || {};
    const edu = p.entries.education || [];
    const sum = String(p.sections.summary || '').trim();
    const sumWords = E.countWords(sum);

    /* ---- target keywords: from the pasted job description, or the best-fit role ---- */
    let targetSkills = [], targetTerms = [], targetName = '', targetId = '', basis = 'role';
    const jdInfo = hasJd ? E.extractJdInfo(jd) : null;
    if (hasJd) {
      basis = 'job';
      const jdRole = E.roleFromJd(jdInfo);
      targetSkills = (jdInfo.skills || []).slice();
      targetTerms = (jdInfo.terms || []).slice();
      targetName = jdInfo.title || (jdRole ? jdRole.name : 'the job description');
      targetId = jdRole ? jdRole.id : '';
      if (!targetSkills.length && jdRole) targetSkills = jdRole.skills.slice();
    } else {
      const br = E.bestRoleForSkills(new Set(skills));
      const role = br ? br.role : (D.ROLES || [])[0];
      if (role) { targetSkills = role.skills.slice(); targetName = role.name; targetId = role.id; }
    }
    const skillSet = new Set(skills);
    const foundSkills = targetSkills.filter(s => skillSet.has(s));
    const missingSkills = targetSkills.filter(s => !skillSet.has(s));
    const foundTerms = targetTerms.filter(t => hasPhrase(text, t));
    const missingTerms = targetTerms.filter(t => !hasPhrase(text, t));
    const skillCov = pct(foundSkills.length, targetSkills.length);
    const termCov = pct(foundTerms.length, targetTerms.length);
    const kwUniverse = targetSkills.length + targetTerms.length;
    const kwCov = kwUniverse ? (foundSkills.length + foundTerms.length) / kwUniverse : 0;
    const kwPts = Math.round(30 * kwCov);

    /* ---- 1. Standard sections (25) ---- */
    const secRaw = (emailOk ? 10 : 0) + (phoneOk ? 6 : 0) + (links.length ? 4 : 0) + (present.summary && sumWords >= 5 ? 15 : 0) +
      ((present.skills && skills.length >= 3) ? 20 : present.skills ? 12 : 0) + ((present.experience || present.projects) ? 25 : 0) + (edu.length ? 20 : 0);
    const secPts = Math.round(25 * secRaw / 100);
    const secPresent = [present.summary && 'Summary', present.skills && 'Skills', present.experience && 'Experience', present.projects && 'Projects', present.education && 'Education'].filter(Boolean);

    /* ---- 3. Formatting & readability (25) ---- */
    const bulletCount = bullets.length;
    const verbHits = bullets.filter(b => startsWithVerb(b.text)).length;
    const verbRatio = pct(verbHits, bulletCount);
    const qHits = bullets.filter(b => isQuantified(b.text)).length;
    const qRatio = pct(qHits, bulletCount);
    const fBull = bulletCount >= 4 ? 20 : bulletCount >= 1 ? 10 : 0;
    const fVerb = verbRatio >= 0.6 ? 15 : verbRatio >= 0.3 ? 10 : verbHits > 0 ? 5 : 0;
    const fNum = qRatio >= 0.3 ? 15 : qRatio >= 0.15 ? 10 : qHits > 0 ? 5 : 0;
    let multiCol = false;
    if (p.source === 'builder' && RH2.builder && RH2.builder.state) {
      const st = RH2.builder.state() || {};
      const meta = (RH2.builder.designs() || []).filter(d => d.id === st.design)[0];
      multiCol = Boolean(meta && meta.layout === 'sidebar');
    }
    const tabArtifacts = (text.match(/\t{3,}/g) || []).length + (text.match(/\S\s{8,}\S[^\n]*\S\s{8,}\S/g) || []).length;
    let fLayout = tabArtifacts ? 6 : 20;
    if (multiCol) fLayout = Math.min(fLayout, 10);
    const presN = ['summary', 'skills', 'experience', 'projects', 'education'].filter(k => present[k]).length;
    const fHead = presN >= 4 ? 15 : presN >= 2 ? 10 : presN >= 1 ? 5 : 0;
    const maxLine = text.split('\n').reduce((m, l) => Math.max(m, l.length), 0);
    const fLine = maxLine <= 240 ? 10 : 4;
    const glyphKinds = {};
    (text.match(/[•▪◦‣·●○■□➢➤►]/g) || []).forEach(g => { glyphKinds[g] = 1; });
    const fBulletStyle = Object.keys(glyphKinds).length <= 1 ? 5 : 2;
    const fmtRaw = fBull + fVerb + fNum + fLayout + fHead + fLine + fBulletStyle;
    const fmtPts = Math.round(25 * fmtRaw / 100);

    /* ---- 4. Completeness (20) ---- */
    const dated = ev.filter(e => e.dates).length;
    const elements = [
      ['Name', Boolean(h.fullName)], ['Headline / job title', Boolean(h.jobTitle)], ['Email', emailOk], ['Phone', phoneOk], ['Online link', links.length > 0],
      ['Summary', present.summary && sumWords >= 5], ['Skills (5+)', skills.length >= 5], ['Experience or projects', ev.length > 0],
      ['Education', edu.length > 0], ['Dates on entries', dated > 0]
    ];
    const compRaw = elements.filter(e => e[1]).length;
    const compPts = Math.round(20 * compRaw / elements.length);

    const score = Math.max(0, Math.min(100, secPts + kwPts + fmtPts + compPts));

    /* ---- suggestions ---- */
    const suggestions = [];
    if (hasJd && !targetSkills.length && !targetTerms.length) suggestions.push('We could not detect specific skills or keywords in this job description. Paste the full posting text (responsibilities + requirements) for a better estimate.');
    if (missingSkills.length) suggestions.push('Add these role keywords naturally where you have real experience: ' + missingSkills.slice(0, 8).join(', ') + '. Never list a skill you cannot back up in an interview.');
    if (missingTerms.length) suggestions.push('The description also emphasises: ' + missingTerms.slice(0, 8).join(', ') + '. Work two or three of these words into your summary and bullets where they are true.');
    if (!hasJd) suggestions.push('Paste a specific job description above to check your resume against the exact words that employer used.');
    if (!present.skills || skills.length < 3) suggestions.push('Add a clearly labelled "Skills" section with the tools and technologies from the job description.');
    if (!present.summary) suggestions.push('Add a "Summary" heading with a short paragraph that repeats your target job title.');
    if (multiCol) suggestions.push('Your chosen builder template uses a sidebar (two-column) layout. That looks great for humans, but some older ATS parsers read columns out of order — export a single-column design for online application portals.');
    if (tabArtifacts) suggestions.push('Spacing that looks like columns/tables was detected. Use a single-column layout without tables or text boxes.');
    if (bulletCount < 3) suggestions.push('Use bullet points (•) for your achievements so ATS parsers and recruiters can scan them.');
    if (bulletCount > 0 && verbRatio < 0.5) suggestions.push('Start more bullets with action verbs (Built, Led, Improved, Reduced).');
    if (bulletCount > 0 && qRatio < 0.25) suggestions.push('Quantify more bullets with numbers, %, or scale.');
    if (!links.length) suggestions.push('Add a LinkedIn or GitHub link — some ATS systems parse links separately from text.');
    if (!suggestions.length) suggestions.push('Strong, ATS-friendly structure. Keep the resume to standard headings, simple bullets and plain text when you paste it into application forms.');
    if (score < 70) suggestions.push('Use standard section names — Summary, Skills, Experience, Education, Certifications — because ATS software maps these headings to fields.');

    const g = grade(score);
    return {
      score: score, grade: g,
      categories: [
        { key: 'sections', label: 'Standard sections', pts: secPts, max: 25, detail: secPresent.length ? 'Found: ' + secPresent.join(', ') + '.' + (emailOk ? '' : ' Email missing.') + (phoneOk ? '' : ' Phone missing.') : 'Standard headings were not detected.', items: secPresent },
        { key: 'keywords', label: 'Keyword relevance', pts: kwPts, max: 30, detail: kwUniverse ? foundSkills.length + ' of ' + targetSkills.length + ' target skills matched' + (targetTerms.length ? ' · ' + foundTerms.length + ' of ' + targetTerms.length + ' key terms found' : '') + ' — compared with ' + (hasJd ? 'the job description' : 'the ' + targetName + ' role profile') + '.' : 'Not enough keyword data to compare.', items: foundSkills.concat(foundTerms).slice(0, 24) },
        { key: 'formatting', label: 'Formatting & readability', pts: fmtPts, max: 25, detail: bulletCount + ' bullets · ' + Math.round(verbRatio * 100) + '% action verbs · ' + Math.round(qRatio * 100) + '% quantified · ' + (multiCol ? 'sidebar template (two columns)' : tabArtifacts ? 'column/table spacing detected' : 'single-column text') + '.', items: [] },
        { key: 'completeness', label: 'Completeness', pts: compPts, max: 20, detail: compRaw + ' of ' + elements.length + ' core elements present' + (elements.filter(e => !e[1]).length ? ' — missing: ' + elements.filter(e => !e[1]).map(e => e[0]).join(', ') : '') + '.', items: elements.map(e => ({ label: e[0], ok: e[1] })) }
      ],
      keywords: {
        found: foundSkills.concat(foundTerms), missing: missingSkills.concat(missingTerms),
        foundSkills: foundSkills, missingSkills: missingSkills, foundTerms: foundTerms, missingTerms: missingTerms,
        matchPct: Math.round(kwCov * 100), targetSkills: targetSkills
      },
      target: { name: targetName, id: targetId, basis: basis, hasJd: hasJd },
      role: targetId ? (D.ROLE_BY_ID[targetId] || null) : null,
      disclaimer: ATS_DISCLAIMER,
      suggestions: suggestions,
      readability: { bullets: bulletCount, quantifiedPct: Math.round(qRatio * 100), actionPct: Math.round(verbRatio * 100), multiColumn: multiCol, columnArtifacts: tabArtifacts > 0, words: p.wordCount || E.countWords(text) },
      engine: 'local', generatedAt: Date.now()
    };
  }

  /* =====================================================================
     JOB DESCRIPTION MATCHER
     ===================================================================== */
  function matchJobDescription(profile, jdText) {
    const p = profile || {};
    const jd = String(jdText || '').trim();
    if (jd.length < 20) return { ok: false, error: 'Paste a job description (at least a few lines) to compare against your resume.' };
    const info = E.extractJdInfo(jd);
    const jdRole = E.roleFromJd(info);
    let reqSkills = (info.skills || []).slice();
    const terms = (info.terms || []).slice();
    let usedRoleFallback = false;
    if (!reqSkills.length && jdRole) { reqSkills = jdRole.skills.slice(); usedRoleFallback = true; }
    const have = new Set(p.skills || []);
    const matched = reqSkills.filter(s => have.has(s));
    const missing = reqSkills.filter(s => !have.has(s));
    const bonus = (p.skills || []).filter(s => reqSkills.indexOf(s) < 0);
    const foundTerms = terms.filter(t => hasPhrase(p.rawText || '', t));
    const missingTerms = terms.filter(t => !hasPhrase(p.rawText || '', t));
    const universe = reqSkills.length + terms.length;
    if (!universe) {
      return {
        ok: true, score: 0, label: 'Not enough detail', tone: 'warn', matched: [], missing: [], bonus: bonus, foundTerms: [], missingTerms: [], terms: [],
        skillCoverage: 0, keywordCoverage: 0, title: info.title || '', role: jdRole ? { id: jdRole.id, name: jdRole.name } : null,
        suggestions: ['We could not detect specific skills or keywords in this text. Paste the complete job description — including the responsibilities and requirements sections — for an accurate comparison.'], jdWords: E.countWords(jd), engine: 'local', generatedAt: Date.now()
      };
    }
    const skillCov = pct(matched.length, reqSkills.length);
    const kwCov = (matched.length + foundTerms.length) / Math.max(1, reqSkills.length + terms.length);
    let score = Math.round(100 * (0.7 * skillCov + 0.3 * kwCov));
    if (!reqSkills.length) score = Math.round(100 * termCovOnly(foundTerms, terms));
    if (usedRoleFallback) score = Math.round(100 * termCovForFallback(matched, reqSkills, foundTerms, terms));
    const label = score >= 80 ? 'Excellent match' : score >= 65 ? 'Strong match' : score >= 45 ? 'Moderate match' : score >= 25 ? 'Partial match' : 'Low match';
    const tone = score >= 65 ? 'good' : score >= 45 ? 'ok' : score >= 25 ? 'warn' : 'bad';

    const suggestions = [];
    if (missing.length) {
      suggestions.push('Your resume is missing ' + missing.length + ' skill' + (missing.length === 1 ? '' : 's') + ' mentioned in the job description: ' + missing.slice(0, 10).join(', ') + '. For each one you have genuinely used, add a bullet or project that proves it.');
      const top = missing.slice(0, 3);
      top.forEach(sk => { suggestions.push('If you have used ' + sk + ', show it with evidence: a project, internship or course where you applied it — and say what changed as a result.'); });
    } else {
      suggestions.push('Great — your resume covers every skill we detected in this job description. Now mirror the exact job title in your headline and summary.');
    }
    if (missingTerms.length) suggestions.push('The posting also stresses: ' + missingTerms.slice(0, 8).join(', ') + '. Weave two or three of these words naturally into your summary and bullets where they are true.');
    if (matched.length) suggestions.push('Your strongest overlaps are ' + matched.slice(0, 6).join(', ') + '. Move the most important ones into your summary and your most recent role.');
    if (!p.present || !p.present.summary) suggestions.push('Add a short summary that opens with the job title from the posting' + (info.title ? ' ("' + info.title + '")' : '') + '.');
    if (score < 70) suggestions.push('Tailor the top third of your resume (headline, summary, skills and latest role) to this posting — recruiters scan that part first.');
    const qBullets = E.allBullets(p).filter(b => isQuantified(b.text)).length;
    if (!qBullets) suggestions.push('Add measurable results (numbers, %, time saved) — they make your matching skills far more convincing.');
    if (E.countWords(jd) < 60) suggestions.push('This job description is short. Paste the full posting for a more reliable match score.');
    if (usedRoleFallback) suggestions.push('No specific tools were named in the description, so the missing list uses the typical ' + (jdRole ? jdRole.name : 'role') + ' skill profile as a guide.');

    return {
      ok: true, score: score, label: label, tone: tone,
      matched: matched, missing: missing, bonus: bonus, terms: terms, foundTerms: foundTerms, missingTerms: missingTerms,
      jdSkills: reqSkills, skillCoverage: Math.round(skillCov * 100), keywordCoverage: Math.round(kwCov * 100),
      usedRoleFallback: usedRoleFallback, role: jdRole ? { id: jdRole.id, name: jdRole.name } : null,
      title: info.title || (jdRole ? jdRole.name : ''), suggestions: suggestions, jdWords: E.countWords(jd), engine: 'local', generatedAt: Date.now()
    };
  }
  function termCovOnly(foundTerms, terms) { return pct(foundTerms.length, terms.length); }
  function termCovForFallback(matched, reqSkills, foundTerms, terms) {
    const kw = (matched.length + foundTerms.length) / Math.max(1, reqSkills.length + terms.length);
    return 0.7 * pct(matched.length, reqSkills.length) + 0.3 * kw;
  }

  Object.assign(E, {
    ACTION_VERBS, SPELLING, WEAK_PHRASES, ATS_DISCLAIMER,
    hasPhrase, startsWithVerb, isQuantified, grade, findSpelling, findWeakPhrases, findRepeated,
    analyzeResume, analyzeAts, matchJobDescription
  });
})();
