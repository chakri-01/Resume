'use strict';
const { json, fail, getQuery } = require('./_lib');
const { OFFICIAL_SOURCES } = require('./_sources');
const { verifyListing, isExpired } = require('./_verify');

/* GET /api/jobs — verified Jobs & Internships from public job APIs.
   Sources: Remotive, Arbeitnow (live listings) and Jobicy (remote listings).
   Official company/government portals (NCS, AICTE, Google, Microsoft, …) are
   returned separately in `portals` as OFFICIAL PORTAL LINKS ONLY — they are
   never presented as live vacancies because none of them offer a public
   vacancy API we are authorised to consume.

   Query params: type=jobs|internships (default jobs), q, sort=newest|oldest,
                 limit (1-300, default 100), offset (default 0).
   Every listing carries a `verification` object computed server-side. REJECTED
   (fraud-flagged) and expired listings are never returned in active results. */

const CACHE_TTL_MS = 10 * 60 * 1000;
let cache = { at: 0, payload: null };

const UA = 'ResumeHealthV2/3.0 (+https://resumehealth.vercel.app)';

/* ---------------- text helpers ---------------- */

function stripHtml(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&rsquo;|&#x27;/gi, "'")
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function truncate(text, max) {
  const t = String(text || '').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

function cap(s, max) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max || 160);
}

function toIso(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number' && v < 1e12) v = v * 1000;
  const d = new Date(v);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

function cleanHttpUrl(u) {
  try {
    const url = new URL(String(u || '').trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (url.username || url.password) return '';
    const h = url.hostname;
    if (h === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.indexOf(':') >= 0) return '';
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.toString();
  } catch (e) { return ''; }
}

function normalizeTags(list) {
  if (!Array.isArray(list)) list = list ? [list] : [];
  const out = [];
  list.forEach(t => {
    const v = cap(t, 32).replace(/^#/, '');
    if (v && out.indexOf(v) < 0) out.push(v);
  });
  return out.slice(0, 12);
}

/* ---------------- classification helpers ---------------- */

function classifyExperience(title, tags, jobTypes, desc) {
  const t = (String(title || '') + ' ' + String(tags || '') + ' ' + String(jobTypes || '')).toLowerCase();
  if (/\b(intern|internship|trainee|praktik|werkstudent|apprentice)\b/.test(t)) return 'internship';
  if (/\b(graduate|entry[- ]level|junior|jr\.?|fresher|associate)\b/.test(t)) return 'fresher';
  if (/\b(senior|sr\.?|staff|principal|lead|head|manager|director|architect)\b/.test(t)) return 'experienced';
  const d = String(desc || '').toLowerCase();
  if (/\b(0\s*[-–]\s*[12]|0\s*[-–]\s*[12]\s*years?|1\+?\s*years?|no prior experience|recent graduate)\b/.test(d)) return 'fresher';
  return 'mid';
}

const SKILL_WORDS = [
  'JavaScript', 'TypeScript', 'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Express',
  'Python', 'Django', 'Flask', 'Java', 'Spring Boot', 'C++', 'C#', '.NET', 'PHP', 'Laravel', 'Ruby',
  'Kotlin', 'Swift', 'HTML', 'CSS', 'Sass', 'Tailwind CSS', 'SQL', 'MySQL', 'PostgreSQL', 'MongoDB',
  'Redis', 'GraphQL', 'REST API', 'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD',
  'Git', 'GitHub', 'Linux', 'Machine Learning', 'Deep Learning', 'NLP', 'Data Science', 'Data Analysis',
  'Pandas', 'NumPy', 'TensorFlow', 'PyTorch', 'Power BI', 'Tableau', 'Excel', 'Figma', 'UI/UX', 'UX Design',
  'Product Design', 'Agile', 'Scrum', 'Jira', 'Salesforce', 'SAP', 'Android', 'iOS', 'Flutter', 'React Native',
  'Cybersecurity', 'DevOps', 'Selenium', 'Jest', 'Cypress', 'Playwright', 'Kafka', 'Spark', 'Hadoop', 'SEO',
  'Content Marketing', 'Digital Marketing', 'Project Management', 'Business Analysis', 'Technical Writing',
  'Communication', 'Leadership', 'Customer Support', 'Accounting', 'Recruiting', 'Nursing', 'AutoCAD'
];

function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
const SKILL_PATTERNS = SKILL_WORDS.map(s => ({ name: s, re: new RegExp('(^|[^A-Za-z0-9])' + escRe(s) + '($|[^A-Za-z0-9+#])', 'i') }));

function extractSkills(tags, text) {
  const hay = String(text || '');
  const out = [];
  const lowerTags = tags.map(t => t.toLowerCase());
  SKILL_PATTERNS.forEach(sp => {
    if (out.length >= 14) return;
    if (sp.re.test(hay) || lowerTags.indexOf(sp.name.toLowerCase()) >= 0) out.push(sp.name);
  });
  return out;
}

function detectWorkMode(remoteFlag, title, location, desc) {
  const text = (String(title || '') + ' ' + String(location || '') + ' ' + String(desc || '')).toLowerCase();
  if (remoteFlag === true) return 'remote';
  if (/\bhybrid\b/.test(text)) return 'hybrid';
  if (/\b(on[- ]?site|in[- ]?office|in[- ]?person|work from office)\b/.test(text)) return 'onsite';
  if (/\b(remote|work from home|wfh|anywhere)\b/.test(text)) return 'remote';
  return 'unspecified';
}

function normalizeEmployment(jobType, title, desc, kind) {
  const t = String(jobType || '').toLowerCase() + ' ' + String(title || '').toLowerCase();
  if (kind === 'internship' || /\bintern(ship)?\b/.test(t)) return 'Internship';
  if (/\bpart[-_ ]?time\b/.test(t)) return 'Part-time';
  if (/\b(contract|contractor|freelance)\b/.test(t)) return 'Contract';
  if (/\b(temporary|seasonal|temp)\b/.test(t)) return 'Temporary';
  if (/\bfull[-_ ]?time\b|\bpermanent\b/.test(t)) return 'Full-time';
  return '';
}

function extractYears(text) {
  const s = String(text || '');
  let m = /(\d{1,2})\s*(?:\+|plus)?\s*(?:-|–|to)\s*(\d{1,2})\s*\+?\s*years?/i.exec(s);
  if (m && Number(m[1]) <= 25 && Number(m[2]) <= 30) return m[1] + '–' + m[2] + ' years';
  m = /(\d{1,2})\s*\+\s*years?/i.exec(s);
  if (m && Number(m[1]) <= 25) return m[1] + '+ years';
  m = /\b(?:at least|minimum(?: of)?|min\.?)\s+(\d{1,2})\s+years?/i.exec(s);
  if (m && Number(m[1]) <= 25) return m[1] + '+ years';
  return '';
}

function extractEligibility(desc) {
  const s = String(desc || '');
  const m = /\b(?:eligibility|who can apply|qualifications?|requirements?|education)\s*[:\-–]\s*([^\n]{10,220})/i.exec(s);
  return m ? cap(m[1], 220) : '';
}

function sanitizeSalary(salary) {
  let s = stripHtml(salary);
  s = s.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').replace(/\s+/g, ' ');
  if (!s || /^[–\-—,\s]+$/.test(s)) return '';
  if (s.length > 90) s = s.slice(0, 90).trim() + '…';
  return s;
}

/* ---------------- feed fetchers ---------------- */

async function fetchJson(url, timeoutMs) {
  const r = await fetch(url, {
    headers: { 'Accept': 'application/json', 'User-Agent': UA },
    signal: AbortSignal.timeout(timeoutMs || 9000)
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

async function fetchRemotive() {
  const data = await fetchJson('https://remotive.com/api/remote-jobs?limit=120');
  const jobs = Array.isArray(data && data.jobs) ? data.jobs : [];
  return jobs.map(j => ({
    id: 'remotive-' + j.id, source: 'remotive', sourceName: 'Remotive',
    title: j.title, company: j.company_name, logo: j.company_logo, url: j.url,
    location: j.candidate_required_location || 'Remote', remote: true,
    jobType: String(j.job_type || '').replace(/_/g, ' '), category: j.category || '',
    tags: j.tags, publishedAt: j.publication_date || '', deadline: '',
    salary: j.salary || '', description: stripHtml(j.description)
  }));
}

async function fetchArbeitnow() {
  const data = await fetchJson('https://www.arbeitnow.com/api/job-board-api');
  const jobs = Array.isArray(data && data.data) ? data.data : [];
  return jobs.map(j => {
    const types = Array.isArray(j.job_types) ? j.job_types.join(' ') : String(j.job_types || '');
    const created = j.created_at ? new Date(Number(j.created_at) * 1000) : null;
    return {
      id: 'arbeitnow-' + (j.slug || Math.random().toString(36).slice(2)), source: 'arbeitnow', sourceName: 'Arbeitnow',
      title: j.title, company: j.company_name, logo: '', url: j.url,
      location: j.location || (j.remote ? 'Remote' : '') || 'Not specified', remote: Boolean(j.remote),
      jobType: types.replace(/_/g, ' '), category: '',
      tags: Array.isArray(j.tags) ? j.tags : [], publishedAt: created && !isNaN(created) ? created.toISOString() : '',
      deadline: '', salary: '', description: stripHtml(j.description)
    };
  });
}

async function fetchJobicy() {
  const data = await fetchJson('https://jobicy.com/api/v2/remote-jobs?count=60');
  const jobs = Array.isArray(data && data.jobs) ? data.jobs : [];
  return jobs.map(j => {
    const min = j.annualSalaryMin, max = j.annualSalaryMax, cur = j.salaryCurrency || '';
    let sal = '';
    if (min && max) sal = min + ' – ' + max + (cur ? ' ' + cur : '');
    else if (min) sal = cur ? cur + ' ' + min : String(min);
    else if (max) sal = cur ? cur + ' ' + max : String(max);
    return {
      id: 'jobicy-' + (j.id || Math.random().toString(36).slice(2)), source: 'jobicy', sourceName: 'Jobicy',
      title: j.jobTitle, company: j.companyName, logo: j.companyLogo, url: j.url,
      location: j.jobGeo || 'Remote', remote: true, jobType: String(j.jobType || '').replace(/_/g, ' '),
      category: Array.isArray(j.jobIndustry) ? (j.jobIndustry[0] || '') : String(j.jobIndustry || ''),
      tags: Array.isArray(j.jobIndustry) ? j.jobIndustry : [], publishedAt: j.pubDate || '',
      deadline: '', salary: sal, description: stripHtml(j.jobDescription || j.jobExcerpt || '')
    };
  });
}

/* ---------------- normalization + verification ---------------- */

function finalize(raw, now) {
  const title = cap(raw.title, 160);
  const company = cap(raw.company, 120);
  const descFull = String(raw.description || '').trim();
  const url = cleanHttpUrl(raw.url);
  const tags = normalizeTags(raw.tags);
  const jobType = cap(raw.jobType, 40);
  const skills = extractSkills(tags, title + ' ' + tags.join(' ') + ' ' + descFull);
  const experience = classifyExperience(title, tags.join(' '), jobType, descFull);
  const kind = experience === 'internship' ? 'internship' : 'job';
  const location = cap(raw.location, 120) || 'Not specified';
  const workMode = detectWorkMode(raw.remote, title, location, descFull);
  const publishedAt = toIso(raw.publishedAt);
  const deadline = toIso(raw.deadline);
  const salary = sanitizeSalary(raw.salary);
  const employmentType = normalizeEmployment(jobType, title, descFull, kind);
  const listing = {
    id: cap(raw.id, 120),
    source: raw.source,
    sourceName: raw.sourceName,
    sourceKey: raw.source,
    title: title,
    company: company,
    companyWebsite: '',
    logo: cleanHttpUrl(raw.logo),
    url: url,
    location: location,
    remote: workMode === 'remote',
    workMode: workMode,
    jobType: jobType,
    employmentType: employmentType,
    category: cap(raw.category, 80),
    tags: tags,
    skills: skills,
    publishedAt: publishedAt,
    deadline: deadline,
    salary: salary,
    description: truncate(descFull, 700),
    experience: experience,
    eligibility: extractEligibility(descFull),
    experienceYears: extractYears(title + ' ' + descFull),
    kind: kind,
    verification: null
  };
  const full = Object.assign({}, listing, { description: descFull, eligibility: listing.eligibility });
  const ver = verifyListing(full, { now: now, allowedDomains: null });
  listing.verification = {
    status: ver.status, checks: ver.checks, reasons: ver.reasons, checkedAt: ver.checkedAt, disclaimer: ver.disclaimer
  };
  listing._expired = ver.expired;
  return listing;
}

function processRaw(rawList, now, stats) {
  const out = [];
  rawList.forEach(raw => {
    let listing;
    try { listing = finalize(raw, now); } catch (e) { stats.rejected++; return; }
    if (!listing.title || !listing.company || !listing.url) { stats.rejected++; return; }
    if (listing.verification.status === 'REJECTED') { stats.rejected++; return; }
    if (listing._expired || isExpired(listing, now)) { stats.expired++; return; }
    delete listing._expired;
    stats.count++;
    if (listing.verification.status === 'VERIFIED') stats.verified++; else stats.pending++;
    out.push(listing);
  });
  return out;
}

function dedupe(jobs) {
  const rank = { VERIFIED: 2, PENDING: 1 };
  const byKey = new Map();
  jobs.forEach(j => {
    const key = (j.title + '|' + j.company).toLowerCase().replace(/[^a-z0-9|]/g, '');
    const prev = byKey.get(key);
    if (!prev || (rank[j.verification.status] || 0) > (rank[prev.verification.status] || 0)) byKey.set(key, j);
  });
  return Array.from(byKey.values());
}

function recency(job) {
  const t = Date.parse(job.publishedAt || '');
  return isNaN(t) ? 0 : t;
}

/* ---------------- portal cards (never vacancies) ---------------- */

function portalsFor(kind) {
  return OFFICIAL_SOURCES.filter(s => s.kinds.indexOf(kind) >= 0).map(s => ({
    key: s.key, name: s.name, short: s.short, category: s.category, country: s.country,
    url: s.url, note: s.note, kinds: s.kinds.slice(), kind: kind, portal: true
  }));
}

/* ---------------- loader + cache ---------------- */

async function loadJobs(opts) {
  const force = Boolean(opts && opts.force);
  const now = Date.now();
  if (!force && cache.payload && now - cache.at < CACHE_TTL_MS) {
    return Object.assign({}, cache.payload, { cached: true, stale: false });
  }
  const defs = [
    { key: 'remotive', name: 'Remotive', fn: fetchRemotive },
    { key: 'arbeitnow', name: 'Arbeitnow', fn: fetchArbeitnow },
    { key: 'jobicy', name: 'Jobicy', fn: fetchJobicy }
  ];
  const settled = await Promise.allSettled(defs.map(d => d.fn()));
  const all = [];
  const sources = [];
  let rejectedCount = 0;
  let expiredCount = 0;
  settled.forEach((r, i) => {
    const d = defs[i];
    if (r.status === 'fulfilled') {
      const stats = { count: 0, verified: 0, pending: 0, rejected: 0, expired: 0 };
      const items = processRaw(Array.isArray(r.value) ? r.value : [], now, stats);
      all.push.apply(all, items);
      rejectedCount += stats.rejected;
      expiredCount += stats.expired;
      sources.push({ key: d.key, name: d.name, ok: true, count: stats.count, verified: stats.verified, pending: stats.pending, rejected: stats.rejected, expired: stats.expired });
    } else {
      sources.push({ key: d.key, name: d.name, ok: false, count: 0, verified: 0, pending: 0, rejected: 0, expired: 0, error: String((r.reason && r.reason.message) || r.reason || 'Unavailable').slice(0, 160) });
    }
  });

  if (!sources.some(s => s.ok)) {
    if (cache.payload) return Object.assign({}, cache.payload, { cached: true, stale: true, sources: sources });
    throw Object.assign(new Error('All job sources are unreachable'), { code: 'JOBS_UNAVAILABLE' });
  }

  const jobs = dedupe(all.filter(l => l.kind === 'job')).sort((a, b) => recency(b) - recency(a));
  const internships = dedupe(all.filter(l => l.kind === 'internship')).sort((a, b) => recency(b) - recency(a));
  const payload = {
    listings: jobs.concat(internships),
    sources: sources,
    portals: { jobs: portalsFor('jobs'), internships: portalsFor('internships') },
    rejectedCount: rejectedCount,
    expiredCount: expiredCount,
    fetchedAt: new Date(now).toISOString()
  };
  cache = { at: now, payload: payload };
  return Object.assign({}, payload, { cached: false, stale: false });
}

function clearCache() { cache = { at: 0, payload: null }; }

/* ---------------- HTTP handler ---------------- */

async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use GET.');
  }
  const q = getQuery(req);
  const type = String(q.type || '').toLowerCase() === 'internships' || String(q.type || '').toLowerCase() === 'internship' ? 'internships' : 'jobs';
  const wantedKind = type === 'internships' ? 'internship' : 'job';
  try {
    const data = await loadJobs();
    let items = data.listings.filter(l => l.kind === wantedKind);
    const terms = String(q.q || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
    if (terms.length) {
      items = items.filter(j => {
        const hay = [j.title, j.company, j.category, j.location, j.employmentType, j.experience, (j.tags || []).join(' '), (j.skills || []).join(' '), j.description].join(' ').toLowerCase();
        return terms.every(w => hay.indexOf(w) >= 0);
      });
    }
    if (String(q.sort || '').toLowerCase() === 'oldest') items = items.slice().sort((a, b) => recency(a) - recency(b));
    const total = items.length;
    const limit = Math.min(Math.max(parseInt(q.limit || '100', 10) || 100, 1), 300);
    const offset = Math.min(Math.max(parseInt(q.offset || '0', 10) || 0, 0), 5000);
    const page = items.slice(offset, offset + limit).map(it => type === 'internships'
      ? Object.assign({}, it, { stipend: it.salary || '', duration: '' })
      : it);
    const payload = {
      ok: true,
      kind: type,
      items: page,
      jobs: page,
      total: total,
      limit: limit,
      offset: offset,
      hasMore: offset + page.length < total,
      portals: data.portals,
      sources: data.sources,
      rejectedCount: data.rejectedCount,
      expiredCount: data.expiredCount,
      fetchedAt: data.fetchedAt,
      cached: Boolean(data.cached),
      stale: Boolean(data.stale),
      verificationNotice: 'Verification is an automated best-effort signal, not a guarantee. Always apply on the official employer or government website and never pay any fee.'
    };
    if (type === 'internships') payload.internships = page;
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
    return json(res, 200, payload);
  } catch (e) {
    if (cache.payload) {
      const data = cache.payload;
      const items = data.listings.filter(l => l.kind === wantedKind).slice(0, 100);
      return json(res, 200, {
        ok: true, kind: type, items: items, jobs: items, total: items.length, portals: data.portals, sources: data.sources,
        fetchedAt: data.fetchedAt, cached: true, stale: true,
        verificationNotice: 'Verification is an automated best-effort signal, not a guarantee.'
      });
    }
    return fail(res, 502, 'JOBS_UNAVAILABLE', 'Live job sources are unreachable right now. Please try again shortly.');
  }
}

module.exports = handler;
module.exports.loadJobs = loadJobs;
module.exports.clearCache = clearCache;
module.exports.CACHE_TTL_MS = CACHE_TTL_MS;
