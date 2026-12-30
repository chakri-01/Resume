'use strict';
const { json, fail, getQuery } = require('./_lib');

/* GET /api/jobs — aggregates live listings from public job APIs.
   Sources: Remotive, Arbeitnow, Jobicy. Only real, currently published jobs
   are returned, each with a direct link to the original posting. Results are
   cached in memory for 10 minutes. If a source fails it is reported in
   `sources[]` and the remaining sources are still returned. */

const CACHE_TTL_MS = 10 * 60 * 1000;
let cache = { at: 0, data: null };

function stripHtml(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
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

function classifyExperience(title, tags, jobTypes, desc) {
  const t = (title + ' ' + tags + ' ' + jobTypes).toLowerCase();
  if (/\b(intern|internship|trainee|praktik|werkstudent|apprentice)\b/.test(t)) return 'internship';
  if (/\b(graduate|entry[- ]level|junior|jr\.?|fresher|associate|trainee)\b/.test(t)) return 'fresher';
  if (/\b(senior|sr\.?|staff|principal|lead|head|manager|director|architect)\b/.test(t)) return 'experienced';
  const d = String(desc || '').toLowerCase();
  if (/\b(0[-–]2|0[-–]1|1\+? ?years?|no prior experience|recent graduate)\b/.test(d)) return 'fresher';
  return 'mid';
}

function cleanUrl(u) {
  try {
    const url = new URL(String(u));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return url.toString();
  } catch (e) { return ''; }
}

function normalizeTags(list) {
  if (!Array.isArray(list)) return [];
  return list.map(t => String(t || '').trim()).filter(Boolean).slice(0, 12);
}

async function fetchJson(url, timeoutMs) {
  const r = await fetch(url, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'ResumeHealthV2/2.0 (+https://resumehealth.vercel.app)' },
    signal: AbortSignal.timeout(timeoutMs || 9000)
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

async function fromRemotive() {
  const data = await fetchJson('https://remotive.com/api/remote-jobs?limit=120');
  const jobs = Array.isArray(data && data.jobs) ? data.jobs : [];
  return jobs.map(j => {
    const tags = normalizeTags(j.tags);
    const desc = stripHtml(j.description);
    return {
      id: 'remotive-' + j.id,
      source: 'remotive',
      sourceName: 'Remotive',
      title: String(j.title || '').trim(),
      company: String(j.company_name || '').trim(),
      logo: cleanUrl(j.company_logo),
      url: cleanUrl(j.url),
      location: String(j.candidate_required_location || 'Remote').trim() || 'Remote',
      remote: true,
      jobType: String(j.job_type || '').replace(/_/g, ' '),
      category: String(j.category || ''),
      tags: tags,
      publishedAt: j.publication_date || '',
      deadline: '',
      salary: String(j.salary || ''),
      description: truncate(desc, 700),
      experience: classifyExperience(j.title, tags.join(' '), j.job_type || '', desc)
    };
  });
}

async function fromArbeitnow() {
  const data = await fetchJson('https://www.arbeitnow.com/api/job-board-api');
  const jobs = Array.isArray(data && data.data) ? data.data : [];
  return jobs.map(j => {
    const tags = normalizeTags(j.tags);
    const desc = stripHtml(j.description);
    const types = Array.isArray(j.job_types) ? j.job_types.join(' ') : String(j.job_types || '');
    const created = j.created_at ? new Date(Number(j.created_at) * 1000) : null;
    const exp = classifyExperience(j.title, tags.join(' '), types, desc);
    return {
      id: 'arbeitnow-' + (j.slug || Math.random().toString(36).slice(2)),
      source: 'arbeitnow',
      sourceName: 'Arbeitnow',
      title: String(j.title || '').trim(),
      company: String(j.company_name || '').trim(),
      logo: '',
      url: cleanUrl(j.url),
      location: String(j.location || (j.remote ? 'Remote' : '')).trim() || 'Not specified',
      remote: Boolean(j.remote),
      jobType: types.replace(/_/g, ' '),
      category: '',
      tags: tags,
      publishedAt: created && !isNaN(created) ? created.toISOString() : '',
      deadline: '',
      salary: '',
      description: truncate(desc, 700),
      experience: exp === 'mid' && /intern/i.test(types) ? 'internship' : exp
    };
  });
}

async function fromJobicy() {
  const data = await fetchJson('https://jobicy.com/api/v2/remote-jobs?count=60');
  const jobs = Array.isArray(data && data.jobs) ? data.jobs : [];
  return jobs.map(j => {
    const tags = normalizeTags(j.jobIndustry || []);
    const desc = stripHtml(j.jobDescription || j.jobExcerpt || '');
    const exp = classifyExperience(j.jobTitle, tags.join(' '), j.jobType || '', desc);
    return {
      id: 'jobicy-' + (j.id || Math.random().toString(36).slice(2)),
      source: 'jobicy',
      sourceName: 'Jobicy',
      title: String(j.jobTitle || '').trim(),
      company: String(j.companyName || '').trim(),
      logo: cleanUrl(j.companyLogo),
      url: cleanUrl(j.url),
      location: String(j.jobGeo || 'Remote').trim() || 'Remote',
      remote: true,
      jobType: String(j.jobType || '').replace(/_/g, ' '),
      category: Array.isArray(j.jobIndustry) ? j.jobIndustry[0] || '' : String(j.jobIndustry || ''),
      tags: tags,
      publishedAt: j.pubDate || '',
      deadline: '',
      salary: [j.annualSalaryMin, j.annualSalaryMax].filter(Boolean).join(' – ') + (j.salaryCurrency ? ' ' + j.salaryCurrency : ''),
      description: truncate(desc, 700),
      experience: exp
    };
  });
}

function dedupe(jobs) {
  const seen = new Set();
  const out = [];
  for (const j of jobs) {
    if (!j.title || !j.company || !j.url) continue;
    const key = (j.title + '|' + j.company).toLowerCase().replace(/[^a-z0-9|]/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(j);
  }
  return out;
}

function recency(job) {
  const t = Date.parse(job.publishedAt || '');
  return isNaN(t) ? 0 : t;
}

async function loadJobs() {
  const now = Date.now();
  if (cache.data && now - cache.at < CACHE_TTL_MS) {
    return Object.assign({}, cache.data, { cached: true });
  }
  const defs = [
    { name: 'Remotive', key: 'remotive', fn: fromRemotive },
    { name: 'Arbeitnow', key: 'arbeitnow', fn: fromArbeitnow },
    { name: 'Jobicy', key: 'jobicy', fn: fromJobicy }
  ];
  const settled = await Promise.allSettled(defs.map(d => d.fn()));
  const jobs = [];
  const sources = [];
  settled.forEach((r, i) => {
    const d = defs[i];
    if (r.status === 'fulfilled') {
      jobs.push.apply(jobs, r.value);
      sources.push({ key: d.key, name: d.name, ok: true, count: r.value.length });
    } else {
      sources.push({ key: d.key, name: d.name, ok: false, count: 0, error: String((r.reason && r.reason.message) || r.reason || 'Unavailable').slice(0, 160) });
    }
  });
  const merged = dedupe(jobs).sort((a, b) => recency(b) - recency(a));
  const payload = { ok: true, jobs: merged, total: merged.length, sources: sources, fetchedAt: new Date().toISOString() };
  if (merged.length) cache = { at: now, data: payload };
  return Object.assign({}, payload, { cached: false });
}

module.exports = async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use GET.');
  }
  const q = getQuery(req);
  try {
    const data = await loadJobs();
    let jobs = data.jobs;
    const term = String(q.q || '').trim().toLowerCase();
    if (term) {
      jobs = jobs.filter(j => (j.title + ' ' + j.company + ' ' + j.tags.join(' ') + ' ' + j.category).toLowerCase().includes(term));
    }
    const limit = Math.min(Math.max(parseInt(q.limit || '240', 10) || 240, 1), 400);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
    return json(res, 200, Object.assign({}, data, { jobs: jobs.slice(0, limit), total: jobs.length }));
  } catch (e) {
    if (cache.data) return json(res, 200, Object.assign({}, cache.data, { cached: true, stale: true }));
    return fail(res, 502, 'JOBS_UNAVAILABLE', 'Live job sources are unreachable right now. Please try again shortly.');
  }
};
