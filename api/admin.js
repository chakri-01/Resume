'use strict';
const crypto = require('crypto');
const {
  json, fail, readFail, readJson, getQuery,
  adminConfigured, checkAdmin, serviceConfig, supabaseRest, rateLimit, clientIp
} = require('./_lib');
const { OFFICIAL_SOURCES, sourceByKey, hostMatches } = require('./_sources');
const { verifyListing, inspectUrl, parseDeadline } = require('./_verify');

/* /api/admin — secure administration API.
   Auth: x-admin-token: <ADMIN_TOKEN>  OR  Authorization: Bearer <ADMIN_TOKEN>.
   503 ADMIN_NOT_CONFIGURED when no ADMIN_TOKEN is set; 401 otherwise.
   GET  /api/admin?resource=overview|sources|listings|reports|logs|reviews|duplicates|expired|sync-logs
   POST /api/admin  { action: 'add-source'|'update-source'|'add-listing'|'review'|'review-report'|'expire'|'run-sync', ... }
   All writes are audited in admin_reviews (and listing decisions in verification_logs).
   Nothing is ever hard-deleted: suspending a source sets active=false; rejecting or
   expiring a listing is a status change only. */

const TABLES = { job: 'job_listings', internship: 'internship_listings' };
const LISTING_STATUSES = ['active', 'pending', 'expired', 'rejected', 'closed'];
const REPORT_STATUSES = ['open', 'reviewing', 'resolved', 'dismissed'];

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 200);
}
function cleanMultiline(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max || 2000);
}
function slugKey(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || ('source-' + Date.now().toString(36));
}
function isUuid(v) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || '')); }
function first(data) { return Array.isArray(data) ? data[0] || null : data || null; }
function dbFail(res, e) {
  if (e && e.code === 'DB_NOT_CONFIGURED') return fail(res, 503, 'DB_NOT_CONFIGURED', 'The database is not configured on this server. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  const st = e && e.dbStatus === 409 ? 409 : 502;
  return fail(res, st, st === 409 ? 'CONFLICT' : 'DB_ERROR', String((e && e.message) || 'Database error').slice(0, 240));
}

function requireDb(res) {
  if (serviceConfig()) return true;
  fail(res, 503, 'DB_NOT_CONFIGURED', 'The database is not configured on this server. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  return false;
}

/* ---------------- audit helpers ---------------- */

async function audit(entry, warnings) {
  const row = {
    listing_kind: clean(entry.listing_kind || 'job', 30),
    listing_external_key: clean(entry.listing_external_key || '', 200),
    decision: entry.decision,
    reason: clean(entry.reason || '', 300),
    notes: cleanMultiline(entry.notes || '', 1500),
    reviewer: 'admin',
    details: entry.details || {}
  };
  try {
    await supabaseRest('admin_reviews', { method: 'POST', body: row, prefer: 'return=minimal', timeoutMs: 9000 });
  } catch (e) {
    if (warnings) warnings.push('Audit log write failed: ' + String((e && e.message) || e).slice(0, 120));
  }
}

async function logVerification(row, warnings) {
  try {
    await supabaseRest('verification_logs', {
      method: 'POST', prefer: 'return=minimal', timeoutMs: 9000,
      body: {
        listing_kind: row.listing_kind || 'job',
        listing_external_key: row.listing_external_key || '',
        source: row.source || '',
        status: row.status || 'PENDING',
        reasons: row.reasons || [],
        checks: row.checks || [],
        action: row.action || 'admin_review'
      }
    });
  } catch (e) {
    if (warnings) warnings.push('Verification log write failed: ' + String((e && e.message) || e).slice(0, 120));
  }
}

/* ---------------- GET resources ---------------- */

async function overview() {
  let live = { ok: false, error: '', jobs: 0, internships: 0, sources: [], portals: { jobs: OFFICIAL_SOURCES.filter(s => s.kinds.indexOf('jobs') >= 0).length, internships: OFFICIAL_SOURCES.filter(s => s.kinds.indexOf('internships') >= 0).length }, fetchedAt: '' };
  try {
    const data = await require('./jobs').loadJobs();
    live = {
      ok: true, error: '',
      jobs: data.listings.filter(l => l.kind === 'job').length,
      internships: data.listings.filter(l => l.kind === 'internship').length,
      sources: data.sources, rejectedCount: data.rejectedCount, expiredCount: data.expiredCount,
      fetchedAt: data.fetchedAt
    };
  } catch (e) { live.error = String((e && e.message) || e).slice(0, 160); }
  return {
    ok: true, resource: 'overview',
    configured: { database: Boolean(serviceConfig()) },
    catalog: OFFICIAL_SOURCES,
    live: live,
    adminNotice: 'Only authorized administrators can approve, reject, expire or import listings. Every action is recorded in admin_reviews.'
  };
}

function safeIlike(v) {
  return String(v || '').replace(/[,()*%\\"']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

async function getListings(resource, q) {
  const kind = String(q.kind || '').toLowerCase() === 'internships' || String(q.kind || '').toLowerCase() === 'internship' ? 'internship' : 'job';
  const table = TABLES[kind];
  const status = String(q.status || '').toLowerCase();
  const limit = Math.min(Math.max(parseInt(q.limit || '50', 10) || 50, 1), 100);
  const offset = Math.min(Math.max(parseInt(q.offset || '0', 10) || 0, 0), 10000);
  let path = table + '?select=*&order=published_at.desc&limit=' + limit + '&offset=' + offset;
  if (LISTING_STATUSES.indexOf(status) >= 0) path += '&status=eq.' + status;
  const term = safeIlike(q.q);
  if (term) path += '&or=' + encodeURIComponent('(title.ilike.*' + term + '*,company.ilike.*' + term + '*)');
  const items = await supabaseRest(path, { timeoutMs: 12000 });
  return { ok: true, resource: resource, kind: kind, items: Array.isArray(items) ? items : [], limit: limit, offset: offset };
}

async function getDuplicates() {
  const select = 'select=external_key,title,company,kind,source,status,published_at&status=eq.active&limit=1500';
  const results = await Promise.all([
    supabaseRest('job_listings?' + select, { timeoutMs: 12000 }).catch(() => []),
    supabaseRest('internship_listings?' + select, { timeoutMs: 12000 }).catch(() => [])
  ]);
  const rows = [].concat(Array.isArray(results[0]) ? results[0] : [], Array.isArray(results[1]) ? results[1] : []);
  const groups = new Map();
  rows.forEach(r => {
    const k = (String(r.title || '') + '|' + String(r.company || '')).toLowerCase().replace(/[^a-z0-9|]/g, '');
    if (!k || k === '|') return;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ external_key: r.external_key, title: r.title, company: r.company, kind: r.kind, source: r.source, status: r.status, published_at: r.published_at });
  });
  const items = [];
  groups.forEach(list => { if (list.length > 1) items.push({ key: list[0].title + ' | ' + list[0].company, count: list.length, listings: list }); });
  items.sort((a, b) => b.count - a.count);
  return { ok: true, resource: 'duplicates', scanned: rows.length, items: items.slice(0, 100) };
}

async function getExpired() {
  const nowIso = new Date().toISOString();
  const select = 'select=external_key,title,company,kind,source,status,deadline,apply_url,verification_status';
  const filter = '&status=eq.active&deadline=lt.' + encodeURIComponent(nowIso) + '&order=deadline.asc&limit=100';
  const results = await Promise.all([
    supabaseRest('job_listings?' + select + filter, { timeoutMs: 12000 }).catch(() => []),
    supabaseRest('internship_listings?' + select + filter, { timeoutMs: 12000 }).catch(() => [])
  ]);
  const items = [].concat(Array.isArray(results[0]) ? results[0] : [], Array.isArray(results[1]) ? results[1] : []);
  return { ok: true, resource: 'expired', checkedAt: nowIso, items: items };
}

/* ---------------- POST actions ---------------- */

function parseDomains(input, fallbackHost) {
  let list = [];
  if (Array.isArray(input)) list = input;
  else if (typeof input === 'string') list = input.split(/[\s,]+/);
  list = list.map(d => clean(d, 80).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^\*\./, '')).filter(Boolean);
  if (!list.length && fallbackHost) list = [String(fallbackHost).toLowerCase().replace(/^www\./, '')];
  const valid = list.every(d => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(d));
  return { list: Array.from(new Set(list)).slice(0, 10), valid: valid };
}

async function addSource(body) {
  const name = clean(body.name, 100);
  const short = clean(body.short, 30) || name.slice(0, 20);
  const category = clean(body.category, 20).toLowerCase();
  const country = clean(body.country, 40) || 'Global';
  const note = clean(body.note, 300);
  const rawKinds = Array.isArray(body.kinds) ? body.kinds : String(body.kinds || '').split(/[\s,]+/);
  const kinds = Array.from(new Set(rawKinds.map(k => clean(k, 20).toLowerCase()).filter(k => k === 'jobs' || k === 'internships')));

  if (name.length < 2) return { error: [400, 'BAD_REQUEST', 'Source name is required (2–100 characters).'] };
  if (['government', 'company'].indexOf(category) < 0) return { error: [400, 'BAD_REQUEST', 'Category must be "government" or "company".'] };
  if (!kinds.length) return { error: [400, 'BAD_REQUEST', 'Kinds must include "jobs" and/or "internships".'] };
  const link = inspectUrl(body.url);
  if (!link.ok) return { error: [400, 'BAD_REQUEST', 'Official URL must be a safe public HTTPS URL: ' + link.reason] };
  const dom = parseDomains(body.domains, link.host);
  if (!dom.valid || !dom.list.length) return { error: [400, 'BAD_REQUEST', 'Domains must be valid hostnames (e.g. careers.example.com).'] };
  if (!hostMatches(link.host, dom.list)) return { error: [400, 'BAD_REQUEST', 'The official URL host (' + link.host + ') must match one of the listed domains.'] };
  if (link.host.split('.').length < 2) return { error: [400, 'BAD_REQUEST', 'Invalid host.'] };

  const wantedKey = clean(body.key, 40).toLowerCase();
  const key = /^[a-z0-9][a-z0-9-]{1,39}$/.test(wantedKey) ? wantedKey : slugKey(short || name);
  const row = {
    key: key, name: name, short: short, category: category, country: country, kinds: kinds,
    url: link.url, domains: dom.list, mode: 'portal', note: note, active: true, updated_at: new Date().toISOString()
  };
  let inserted;
  try {
    inserted = first(await supabaseRest('job_sources', { method: 'POST', body: row, prefer: 'return=representation', timeoutMs: 10000 }));
  } catch (e) {
    if (e && e.dbStatus === 409) return { error: [409, 'KEY_EXISTS', 'A source with this key already exists. Choose another key.'] };
    throw e;
  }
  return { ok: true, item: inserted || row };
}

async function updateSource(body) {
  const key = clean(body.key, 40).toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(key)) return { error: [400, 'BAD_REQUEST', 'A valid source key is required.'] };
  const existing = first(await supabaseRest('job_sources?key=eq.' + encodeURIComponent(key) + '&select=*', { timeoutMs: 9000 }));
  if (!existing) return { error: [404, 'NOT_FOUND', 'Source not found.'] };
  const patch = { updated_at: new Date().toISOString() };
  if (typeof body.active === 'boolean') patch.active = body.active;
  if (body.note !== undefined) patch.note = clean(body.note, 300);
  if (body.name !== undefined) { const n = clean(body.name, 100); if (n.length < 2) return { error: [400, 'BAD_REQUEST', 'Name is too short.'] }; patch.name = n; }
  if (body.short !== undefined) patch.short = clean(body.short, 30);
  if (body.country !== undefined) patch.country = clean(body.country, 40);
  if (body.url !== undefined || body.domains !== undefined) {
    const urlRaw = body.url !== undefined ? body.url : existing.url;
    const link = inspectUrl(urlRaw);
    if (!link.ok) return { error: [400, 'BAD_REQUEST', 'Official URL must be a safe public HTTPS URL: ' + link.reason] };
    const dom = parseDomains(body.domains !== undefined ? body.domains : existing.domains, null);
    if (!dom.valid || !dom.list.length) return { error: [400, 'BAD_REQUEST', 'Domains must be valid hostnames.'] };
    if (!hostMatches(link.host, dom.list)) return { error: [400, 'BAD_REQUEST', 'The official URL host must match one of the listed domains.'] };
    patch.url = link.url; patch.domains = dom.list;
  }
  if (Object.keys(patch).length === 1) return { error: [400, 'BAD_REQUEST', 'Nothing to update. Send active, note, name, short, country, url or domains.'] };
  const updated = first(await supabaseRest('job_sources?key=eq.' + encodeURIComponent(key), { method: 'PATCH', body: patch, prefer: 'return=representation', timeoutMs: 10000 }));
  return { ok: true, item: updated, action: typeof body.active === 'boolean' ? (body.active ? 'source-activated' : 'source-suspended') : 'source-updated' };
}

async function addListing(body) {
  const kind = body.kind === 'internship' ? 'internship' : 'job';
  const table = TABLES[kind];
  const title = clean(body.title, 160);
  const company = clean(body.company, 120);
  const description = cleanMultiline(body.description, 6000);
  const sourceKey = clean(body.source_key || body.sourceKey, 40).toLowerCase();
  if (title.length < 2) return { error: [400, 'BAD_REQUEST', 'Title is required.'] };
  if (company.length < 2) return { error: [400, 'BAD_REQUEST', 'Company / organisation is required.'] };
  if (!sourceKey) return { error: [400, 'BAD_REQUEST', 'Choose an approved official source (source_key).'] };
  const link = inspectUrl(body.url);
  if (!link.ok) return { error: [400, 'BAD_REQUEST', 'Apply URL must be a safe public HTTPS URL: ' + link.reason] };

  const wantedKind = kind === 'internship' ? 'internships' : 'jobs';
  let source = sourceByKey(sourceKey);
  if (!source) {
    const row = first(await supabaseRest('job_sources?key=eq.' + encodeURIComponent(sourceKey) + '&select=*', { timeoutMs: 9000 }));
    if (row && row.active) source = { key: row.key, name: row.name, domains: row.domains || [], kinds: row.kinds || [] };
  }
  if (!source) return { error: [400, 'SOURCE_REQUIRED', 'The listing must come from an approved official source. Add the source first (add-source).'] };
  if (source.kinds && source.kinds.indexOf(wantedKind) < 0) return { error: [400, 'BAD_REQUEST', 'This source is not approved for ' + wantedKind + '.'] };
  const domains = Array.isArray(source.domains) ? source.domains : [];
  if (!hostMatches(link.host, domains)) return { error: [400, 'DOMAIN_NOT_ALLOWED', 'The apply URL host (' + link.host + ') is not on the approved domain list for ' + source.name + '.'] };

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  let deadline = '';
  if (body.deadline) {
    const t = parseDeadline(body.deadline);
    if (t == null) return { error: [400, 'BAD_REQUEST', 'Deadline must be a valid date (YYYY-MM-DD).'] };
    deadline = new Date(t).toISOString();
  }
  let publishedAt = nowIso;
  if (body.published_at) { const t = Date.parse(body.published_at); if (!isNaN(t)) publishedAt = new Date(t).toISOString(); }

  const workModeRaw = clean(body.work_mode, 20).toLowerCase();
  const workMode = ['remote', 'hybrid', 'onsite', 'unspecified'].indexOf(workModeRaw) >= 0 ? workModeRaw : 'unspecified';
  const expRaw = clean(body.experience, 20).toLowerCase();
  const experience = ['internship', 'fresher', 'mid', 'experienced'].indexOf(expRaw) >= 0 ? expRaw : (kind === 'internship' ? 'internship' : 'mid');
  const tags = (Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(',')).map(t => clean(t, 32)).filter(Boolean).slice(0, 12);
  const skills = (Array.isArray(body.skills) ? body.skills : String(body.skills || '').split(',')).map(t => clean(t, 32)).filter(Boolean).slice(0, 14);
  const externalKey = 'admin-' + crypto.createHash('sha256').update(link.url.toLowerCase()).digest('hex').slice(0, 24);

  const listing = {
    id: externalKey, source: source.key, sourceName: source.name, sourceKey: source.key,
    title: title, company: company, companyWebsite: '', logo: '', url: link.url, location: clean(body.location, 120) || 'Not specified',
    remote: workMode === 'remote', workMode: workMode, jobType: clean(body.job_type, 40), employmentType: clean(body.employment_type, 40) || (kind === 'internship' ? 'Internship' : ''),
    category: clean(body.category, 80), tags: tags, skills: skills, publishedAt: publishedAt, deadline: deadline,
    salary: clean(body.salary || body.stipend, 90), description: description, experience: experience,
    eligibility: clean(body.eligibility, 220), experienceYears: clean(body.experience_years, 40), kind: kind,
    duration: clean(body.duration, 40), stipend: clean(body.stipend || body.salary, 90)
  };
  const ver = verifyListing(Object.assign({}, listing, { description: description }), { allowedDomains: domains, now: now });
  if (ver.status === 'REJECTED') return { error: [400, 'VERIFICATION_FAILED', 'The listing failed fraud checks and cannot be imported: ' + ver.reasons.join('; ')] };

  const deadlineMs = deadline ? parseDeadline(deadline) : null;
  const row = {
    external_key: externalKey, source: source.key, source_key: source.key, source_name: source.name,
    title: title, company: company, company_website: '', logo: '', apply_url: link.url,
    location: listing.location, remote: listing.remote, work_mode: workMode, job_type: listing.jobType,
    employment_type: listing.employmentType, category: listing.category, tags: tags, skills: skills,
    description: description, salary: listing.salary, experience: experience, eligibility: listing.eligibility,
    experience_years: listing.experienceYears, deadline: deadline || null, published_at: publishedAt,
    first_seen_at: nowIso, last_checked_at: nowIso, last_seen_at: nowIso,
    verification_status: ver.status, verification: { status: ver.status, checks: ver.checks, reasons: ver.reasons, checkedAt: ver.checkedAt, disclaimer: ver.disclaimer },
    status: (deadlineMs != null && deadlineMs < now) ? 'expired' : (ver.status === 'VERIFIED' ? 'active' : 'pending'),
    expired_at: (deadlineMs != null && deadlineMs < now) ? nowIso : null
  };
  if (kind === 'internship') { row.stipend = listing.stipend; row.duration = listing.duration; }
  let inserted;
  try {
    inserted = first(await supabaseRest(table, { method: 'POST', body: row, prefer: 'return=representation', timeoutMs: 12000 }));
  } catch (e) {
    if (e && e.dbStatus === 409) return { error: [409, 'DUPLICATE', 'This apply URL has already been imported.'] };
    throw e;
  }
  return { ok: true, item: inserted || row, verification: ver };
}

async function reviewListing(body) {
  const kind = body.kind === 'internship' ? 'internship' : 'job';
  const table = TABLES[kind];
  const key = clean(body.external_key || body.externalKey, 160);
  const decision = clean(body.decision, 20).toLowerCase();
  const reason = clean(body.reason, 300);
  const notes = cleanMultiline(body.notes, 1500);
  if (!key) return { error: [400, 'BAD_REQUEST', 'external_key is required.'] };
  if (decision !== 'approve' && decision !== 'reject') return { error: [400, 'BAD_REQUEST', 'decision must be "approve" or "reject".'] };
  if (decision === 'reject' && reason.length < 2) return { error: [400, 'BAD_REQUEST', 'A short reason is required when rejecting.'] };
  const row = first(await supabaseRest(table + '?external_key=eq.' + encodeURIComponent(key) + '&select=*', { timeoutMs: 10000 }));
  if (!row) return { error: [404, 'NOT_FOUND', 'Listing not found.'] };
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  let newStatus;
  if (decision === 'reject') {
    newStatus = 'rejected';
  } else {
    if (row.verification_status === 'REJECTED') return { error: [400, 'CANNOT_APPROVE', 'This listing is REJECTED for fraud indicators and cannot be approved. Add a new listing from an official source or reject it.'] };
    const dl = parseDeadline(row.deadline);
    newStatus = (dl != null && dl < now) ? 'expired' : 'active';
  }
  const patch = { status: newStatus, updated_at: nowIso };
  if (newStatus === 'expired') patch.expired_at = nowIso;
  if (newStatus === 'active') patch.expired_at = null;
  const updated = first(await supabaseRest(table + '?external_key=eq.' + encodeURIComponent(key), {
    method: 'PATCH', body: patch, prefer: 'return=representation', timeoutMs: 10000
  }));
  const warnings = [];
  await audit({ listing_kind: kind, listing_external_key: key, decision: decision, reason: reason, notes: notes, details: { previous_status: row.status, new_status: newStatus, source: row.source || '' } }, warnings);
  await logVerification({
    listing_kind: kind, listing_external_key: key, source: row.source || '', status: row.verification_status || 'PENDING',
    reasons: [reason || ('Admin ' + decision)], checks: (row.verification && row.verification.checks) || [], action: 'admin_' + decision
  }, warnings);
  return { ok: true, item: updated || Object.assign({}, row, patch), warnings: warnings };
}

async function reviewReport(body) {
  const id = clean(body.id, 40);
  const status = clean(body.status, 20).toLowerCase();
  const notes = cleanMultiline(body.notes, 1500);
  if (!isUuid(id)) return { error: [400, 'BAD_REQUEST', 'A valid report id is required.'] };
  if (REPORT_STATUSES.indexOf(status) < 0) return { error: [400, 'BAD_REQUEST', 'status must be one of: ' + REPORT_STATUSES.join(', ')] };
  const updated = first(await supabaseRest('job_reports?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH', body: { status: status, admin_notes: notes, updated_at: new Date().toISOString() }, prefer: 'return=representation', timeoutMs: 10000
  }));
  if (!updated) return { error: [404, 'NOT_FOUND', 'Report not found.'] };
  const warnings = [];
  await audit({ listing_kind: 'report', listing_external_key: id, decision: 'report_update', reason: status, notes: notes, details: { listing_external_key: updated.listing_external_key || '', report_reason: updated.reason || '' } }, warnings);
  return { ok: true, item: updated, warnings: warnings };
}

async function expireListing(body) {
  const kind = body.kind === 'internship' ? 'internship' : 'job';
  const table = TABLES[kind];
  const key = clean(body.external_key || body.externalKey, 160);
  const reason = clean(body.reason, 300) || 'Expired or closed (admin)';
  if (!key) return { error: [400, 'BAD_REQUEST', 'external_key is required.'] };
  const row = first(await supabaseRest(table + '?external_key=eq.' + encodeURIComponent(key) + '&select=*', { timeoutMs: 10000 }));
  if (!row) return { error: [404, 'NOT_FOUND', 'Listing not found.'] };
  const nowIso = new Date().toISOString();
  const updated = first(await supabaseRest(table + '?external_key=eq.' + encodeURIComponent(key), {
    method: 'PATCH', body: { status: 'expired', expired_at: nowIso, updated_at: nowIso }, prefer: 'return=representation', timeoutMs: 10000
  }));
  const warnings = [];
  await audit({ listing_kind: kind, listing_external_key: key, decision: 'expire', reason: reason, details: { previous_status: row.status, source: row.source || '' } }, warnings);
  await logVerification({
    listing_kind: kind, listing_external_key: key, source: row.source || '', status: row.verification_status || 'PENDING',
    reasons: [reason], checks: (row.verification && row.verification.checks) || [], action: 'admin_expire'
  }, warnings);
  return { ok: true, item: updated || row, warnings: warnings };
}

/* ---------------- handler ---------------- */

module.exports = async function handler(req, res) {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use GET or POST.');
  }
  if (!adminConfigured()) {
    return fail(res, 503, 'ADMIN_NOT_CONFIGURED', 'The admin API is disabled because ADMIN_TOKEN is not set on this server.');
  }
  if (!checkAdmin(req)) {
    const f = rateLimit('admin-fail:' + clientIp(req), 10, 10 * 60 * 1000);
    if (!f.ok) { res.setHeader('Retry-After', String(f.retryAfter)); return fail(res, 429, 'RATE_LIMITED', 'Too many failed admin auth attempts. Try again later.'); }
    res.setHeader('WWW-Authenticate', 'Bearer realm="ResumeHealth Admin"');
    return fail(res, 401, 'UNAUTHORIZED', 'A valid admin token is required.');
  }
  /* Generous per-IP budget for authenticated admin traffic (protects the service-role DB). */
  const rl = rateLimit('admin:' + clientIp(req), 240, 60 * 1000);
  if (!rl.ok) { res.setHeader('Retry-After', String(rl.retryAfter)); return fail(res, 429, 'RATE_LIMITED', 'Too many admin requests. Slow down and try again shortly.'); }

  if (method === 'GET') {
    const q = getQuery(req);
    const resource = clean(q.resource || 'overview', 30).toLowerCase() || 'overview';
    try {
      if (resource === 'overview') return json(res, 200, await overview());
      if (!requireDb(res)) return;
      if (resource === 'sources') {
        const items = await supabaseRest('job_sources?select=*&order=key.asc', { timeoutMs: 10000 });
        return json(res, 200, { ok: true, resource: 'sources', items: Array.isArray(items) ? items : [] });
      }
      if (resource === 'listings') return json(res, 200, await getListings(resource, q));
      if (resource === 'reports') {
        const status = clean(q.status, 20).toLowerCase();
        let path = 'job_reports?select=*&order=created_at.desc&limit=100';
        if (REPORT_STATUSES.indexOf(status) >= 0) path += '&status=eq.' + status;
        const items = await supabaseRest(path, { timeoutMs: 10000 });
        return json(res, 200, { ok: true, resource: 'reports', items: Array.isArray(items) ? items : [] });
      }
      if (resource === 'logs' || resource === 'sync-logs') {
        const type = resource === 'sync-logs' ? 'sync' : clean(q.type || 'verification', 20).toLowerCase();
        if (type === 'sync') {
          const items = await supabaseRest('source_sync_logs?select=*&order=created_at.desc&limit=100', { timeoutMs: 10000 });
          return json(res, 200, { ok: true, resource: 'sync-logs', items: Array.isArray(items) ? items : [] });
        }
        const items = await supabaseRest('verification_logs?select=*&order=checked_at.desc&limit=100', { timeoutMs: 10000 });
        return json(res, 200, { ok: true, resource: 'logs', type: 'verification', items: Array.isArray(items) ? items : [] });
      }
      if (resource === 'reviews') {
        const items = await supabaseRest('admin_reviews?select=*&order=created_at.desc&limit=100', { timeoutMs: 10000 });
        return json(res, 200, { ok: true, resource: 'reviews', items: Array.isArray(items) ? items : [] });
      }
      if (resource === 'duplicates') return json(res, 200, await getDuplicates());
      if (resource === 'expired') return json(res, 200, await getExpired());
      return fail(res, 400, 'BAD_REQUEST', 'Unknown resource. Use overview, sources, listings, reports, logs, sync-logs, reviews, duplicates or expired.');
    } catch (e) { return dbFail(res, e); }
  }

  /* POST actions */
  let body;
  try { body = await readJson(req, 64 * 1024); }
  catch (e) { return readFail(res, e); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(res, 400, 'BAD_REQUEST', 'Send a JSON object.');
  const action = clean(body.action, 30).toLowerCase();
  try {
    if (action === 'add-source') {
      if (!requireDb(res)) return;
      const out = await addSource(body);
      if (out.error) return fail(res, out.error[0], out.error[1], out.error[2]);
      const warnings = [];
      await audit({ listing_kind: 'source', listing_external_key: out.item.key || '', decision: 'add', reason: 'Official source added', details: { key: out.item.key, name: out.item.name, category: out.item.category } }, warnings);
      return json(res, 200, { ok: true, action: action, item: out.item, warnings: warnings });
    }
    if (action === 'update-source') {
      if (!requireDb(res)) return;
      const out = await updateSource(body);
      if (out.error) return fail(res, out.error[0], out.error[1], out.error[2]);
      const warnings = [];
      await audit({ listing_kind: 'source', listing_external_key: out.item.key || clean(body.key, 40), decision: out.action === 'source-suspended' ? 'update' : 'update', reason: out.action, notes: clean(body.note || '', 300), details: { key: out.item.key, active: out.item.active } }, warnings);
      return json(res, 200, { ok: true, action: out.action, item: out.item, warnings: warnings });
    }
    if (action === 'add-listing') {
      if (!requireDb(res)) return;
      const out = await addListing(body);
      if (out.error) return fail(res, out.error[0], out.error[1], out.error[2]);
      const warnings = [];
      await audit({ listing_kind: body.kind === 'internship' ? 'internship' : 'job', listing_external_key: out.item.external_key || '', decision: 'add', reason: 'Official listing imported', details: { source: out.item.source, status: out.item.status, verification: out.verification.status } }, warnings);
      return json(res, 200, { ok: true, action: action, item: out.item, verification: out.verification, warnings: warnings });
    }
    if (action === 'review') {
      if (!requireDb(res)) return;
      const out = await reviewListing(body);
      if (out.error) return fail(res, out.error[0], out.error[1], out.error[2]);
      return json(res, 200, { ok: true, action: action, item: out.item, warnings: out.warnings });
    }
    if (action === 'review-report' || action === 'update-report') {
      if (!requireDb(res)) return;
      const out = await reviewReport(body);
      if (out.error) return fail(res, out.error[0], out.error[1], out.error[2]);
      return json(res, 200, { ok: true, action: 'review-report', item: out.item, warnings: out.warnings });
    }
    if (action === 'expire') {
      if (!requireDb(res)) return;
      const out = await expireListing(body);
      if (out.error) return fail(res, out.error[0], out.error[1], out.error[2]);
      return json(res, 200, { ok: true, action: action, item: out.item, warnings: out.warnings });
    }
    if (action === 'run-sync') {
      const summary = await require('./sync').runSync({ force: true });
      return json(res, summary.ok ? 200 : 502, Object.assign({ action: action }, summary));
    }
    return fail(res, 400, 'BAD_REQUEST', 'Unknown action. Use add-source, update-source, add-listing, review, review-report, expire or run-sync.');
  } catch (e) { return dbFail(res, e); }
};

module.exports.verifyListing = verifyListing;
