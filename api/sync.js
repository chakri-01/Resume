'use strict';
const crypto = require('crypto');
const { json, fail, getQuery, supabaseRest, isDbConfigured, cronConfigured, checkCron } = require('./_lib');
const { OFFICIAL_SOURCES, hostMatches } = require('./_sources');
const { loadJobs } = require('./jobs');

/* GET|POST /api/sync — scheduled maintenance job (Vercel Cron → daily 02:30 UTC).
   Auth: CRON_SECRET (Authorization: Bearer, x-cron-secret or ?secret=).
   1. Refreshes the public job feeds and re-runs verification.
   2. Link-checks the official career portals in the allowlisted catalog only
      (never arbitrary URLs; every redirect hop is re-validated against the
      source's official domains).
   3. Persists sources / listings / verification history / sync logs to
      Supabase (service-role key) when configured. Original published_at and
      first_seen_at are preserved on every refresh; admin-rejected rows stay
      rejected; rows past their deadline are marked expired (soft status only,
      nothing is deleted).
   Without a configured database the endpoint still runs and returns
   `stored:false` + `DB_NOT_CONFIGURED` — it never fakes persistence. */

const PORTAL_TIMEOUT_MS = 6000;

function uid() { return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex'); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function withRetry(fn, tries) {
  const n = tries || 3;
  let last;
  for (let i = 0; i < n; i++) {
    try { return await fn(); }
    catch (e) {
      last = e;
      if (e && e.code === 'DB_NOT_CONFIGURED') throw e;
      if (i < n - 1) await sleep(300 * (i + 1));
    }
  }
  throw last;
}

function pgIn(values) {
  return 'in.(' + values.map(v => '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',') + ')';
}

function chunks(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/* ---------- official portal link check (allowlisted hosts only) ---------- */

async function probePortal(src) {
  const started = Date.now();
  const base = { key: src.key, name: src.name, url: src.url };
  let current;
  try { current = new URL(src.url); }
  catch (e) { return Object.assign(base, { ok: false, status: 0, error: 'Invalid catalog URL', ms: Date.now() - started }); }
  const seen = new Set();
  for (let hop = 0; hop < 5; hop++) {
    if (current.protocol !== 'https:' || !hostMatches(current.hostname, src.domains) || seen.has(current.toString())) {
      return Object.assign(base, { ok: false, status: 0, finalUrl: current.toString(), error: 'Redirect left the official domain or looped', ms: Date.now() - started });
    }
    seen.add(current.toString());
    let r;
    try {
      r = await fetch(current.toString(), {
        method: 'GET', redirect: 'manual',
        headers: { 'User-Agent': 'ResumeHealthV2-LinkCheck/3.0 (+https://resumehealth.vercel.app)', 'Accept': 'text/html,application/xhtml+xml' },
        signal: AbortSignal.timeout(PORTAL_TIMEOUT_MS)
      });
    } catch (e) {
      const msg = (e && e.name === 'TimeoutError') ? 'Timed out after ' + PORTAL_TIMEOUT_MS + 'ms' : String((e && e.message) || 'Network error').slice(0, 120);
      return Object.assign(base, { ok: false, status: 0, finalUrl: current.toString(), error: msg, ms: Date.now() - started });
    }
    try { if (r.body && typeof r.body.cancel === 'function') await r.body.cancel(); } catch (e) { /* ignore */ }
    if ([301, 302, 303, 307, 308].indexOf(r.status) >= 0) {
      const loc = r.headers.get('location');
      if (!loc) return Object.assign(base, { ok: false, status: r.status, finalUrl: current.toString(), error: 'Redirect without Location header', ms: Date.now() - started });
      try { current = new URL(loc, current); }
      catch (e) { return Object.assign(base, { ok: false, status: r.status, finalUrl: current.toString(), error: 'Invalid redirect target', ms: Date.now() - started }); }
      continue;
    }
    const ok = r.status >= 200 && r.status < 400;
    return Object.assign(base, { ok: ok, status: r.status, finalUrl: current.toString(), error: ok ? '' : ('HTTP ' + r.status), ms: Date.now() - started });
  }
  return Object.assign(base, { ok: false, status: 0, finalUrl: current.toString(), error: 'Too many redirects', ms: Date.now() - started });
}

async function probePortals() {
  const settled = await Promise.allSettled(OFFICIAL_SOURCES.map(probePortal));
  return settled.map((r, i) => r.status === 'fulfilled' ? r.value : { key: OFFICIAL_SOURCES[i].key, name: OFFICIAL_SOURCES[i].name, url: OFFICIAL_SOURCES[i].url, ok: false, status: 0, error: String((r.reason && r.reason.message) || r.reason || 'Probe failed').slice(0, 120), ms: 0 });
}

/* ---------- DB row builders ---------- */

function listingRow(l, nowIso, existing, kind) {
  const prev = existing || null;
  const keepRejected = prev && prev.status === 'rejected';
  const deadline = l.deadline && !isNaN(Date.parse(l.deadline)) ? new Date(l.deadline).toISOString() : null;
  const expired = deadline ? Date.parse(deadline) < Date.now() : false;
  const publishedAt = (prev && prev.published_at) ? prev.published_at : (l.publishedAt || nowIso);
  const firstSeen = (prev && prev.first_seen_at) ? prev.first_seen_at : nowIso;
  const row = {
    external_key: l.id,
    source: l.source,
    source_key: l.sourceKey || l.source,
    source_name: l.sourceName || l.source,
    title: l.title,
    company: l.company,
    company_website: l.companyWebsite || '',
    logo: l.logo || '',
    apply_url: l.url,
    location: l.location || '',
    remote: Boolean(l.remote),
    work_mode: l.workMode || 'unspecified',
    job_type: l.jobType || '',
    employment_type: l.employmentType || '',
    category: l.category || '',
    tags: Array.isArray(l.tags) ? l.tags : [],
    skills: Array.isArray(l.skills) ? l.skills : [],
    description: l.description || '',
    salary: l.salary || '',
    experience: l.experience || 'mid',
    eligibility: l.eligibility || '',
    experience_years: l.experienceYears || '',
    deadline: deadline,
    published_at: publishedAt,
    first_seen_at: firstSeen,
    last_checked_at: nowIso,
    last_seen_at: nowIso,
    verification_status: (l.verification && l.verification.status) || 'PENDING',
    verification: l.verification || {},
    status: keepRejected ? 'rejected' : (expired ? 'expired' : 'active'),
    expired_at: expired ? (prev && prev.expired_at) || nowIso : null
  };
  if (kind === 'internship') {
    row.stipend = l.stipend || l.salary || '';
    row.duration = l.duration || '';
  }
  return row;
}

const TABLE = { job: 'job_listings', internship: 'internship_listings' };

async function readExisting(table, keys) {
  const map = new Map();
  if (!keys.length) return map;
  for (const part of chunks(keys, 50)) {
    const rows = await supabaseRest(table + '?select=external_key,published_at,first_seen_at,status,expired_at&external_key=' + encodeURIComponent(pgIn(part)), { timeoutMs: 12000 });
    (Array.isArray(rows) ? rows : []).forEach(r => map.set(r.external_key, r));
  }
  return map;
}

async function upsertListings(kind, listings, nowIso, summary) {
  const table = TABLE[kind];
  if (!listings.length) return;
  const keys = listings.map(l => l.id);
  const existing = await withRetry(() => readExisting(table, keys), 2);
  const rows = listings.map(l => listingRow(l, nowIso, existing.get(l.id), kind));
  for (const part of chunks(rows, 60)) {
    await withRetry(() => supabaseRest(table + '?on_conflict=external_key', {
      method: 'POST', body: part, prefer: 'resolution=merge-duplicates,return=minimal', timeoutMs: 15000
    }), 3);
  }
  summary[kind === 'job' ? 'jobListings' : 'internshipListings'] = rows.length;
}

async function expirePastDeadline(table, nowIso) {
  const rows = await withRetry(() => supabaseRest(table + '?status=eq.active&deadline=lt.' + encodeURIComponent(nowIso) + '&select=external_key', {
    method: 'PATCH', body: { status: 'expired', expired_at: nowIso, updated_at: nowIso }, prefer: 'return=representation', timeoutMs: 12000
  }), 2);
  return Array.isArray(rows) ? rows.length : 0;
}

/* ---------- main sync ---------- */

async function runSync(opts) {
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const runId = uid();
  const force = !opts || opts.force !== false;
  const nowIso = startedAt;
  const errors = [];

  const results = await Promise.allSettled([
    loadJobs({ force: force }),
    probePortals()
  ]);
  const feedRes = results[0];
  const portalRes = results[1];
  const portals = portalRes.status === 'fulfilled' ? portalRes.value : [];
  if (portalRes.status === 'rejected') errors.push('Portal checks failed: ' + String((portalRes.reason && portalRes.reason.message) || portalRes.reason));

  let feed = null;
  if (feedRes.status === 'fulfilled') feed = feedRes.value;
  else errors.push('Job feeds failed: ' + String((feedRes.reason && feedRes.reason.message) || feedRes.reason));

  const jobListings = feed ? feed.listings.filter(l => l.kind === 'job') : [];
  const internshipListings = feed ? feed.listings.filter(l => l.kind === 'internship') : [];
  const totalActive = jobListings.length + internshipListings.length;

  const summary = {
    ok: true,
    runId: runId,
    startedAt: startedAt,
    finishedAt: '',
    durationMs: 0,
    stored: false,
    db: { configured: isDbConfigured(), ok: false },
    feeds: {
      ok: Boolean(feed),
      sources: feed ? feed.sources : [],
      jobs: jobListings.length,
      internships: internshipListings.length,
      rejected: feed ? feed.rejectedCount : 0,
      expired: feed ? feed.expiredCount : 0,
      fetchedAt: feed ? feed.fetchedAt : ''
    },
    portals: portals.map(p => ({ key: p.key, name: p.name, ok: p.ok, status: p.status, ms: p.ms, error: p.error || '', finalUrl: p.finalUrl || p.url })),
    dbSummary: { sources: 0, jobListings: 0, internshipListings: 0, verificationLogs: 0, expiredJobListings: 0, expiredInternshipListings: 0, syncLogs: 0 },
    errors: errors,
    note: ''
  };

  /* DB persistence */
  if (!isDbConfigured()) {
    summary.db = { configured: false, ok: false, code: 'DB_NOT_CONFIGURED' };
    summary.note = 'Database is not configured on this server. The sync ran and the fresh results were served, but nothing was persisted (DB_NOT_CONFIGURED).';
  } else {
    try {
      /* a. official source catalog (seed/refresh; admin edits like active=false are preserved by only updating check fields) */
      const portalByKey = {};
      portals.forEach(p => { portalByKey[p.key] = p; });
      const sourceRows = OFFICIAL_SOURCES.map(s => ({
        key: s.key, name: s.name, short: s.short, category: s.category, country: s.country,
        kinds: s.kinds, url: s.url, domains: s.domains, mode: s.mode, note: s.note,
        last_checked_at: nowIso,
        last_status: portalByKey[s.key] ? { ok: portalByKey[s.key].ok, status: portalByKey[s.key].status, error: portalByKey[s.key].error || '', finalUrl: portalByKey[s.key].finalUrl || s.url, ms: portalByKey[s.key].ms, checkedAt: nowIso } : {},
        updated_at: nowIso
      }));
      /* Upsert without touching `active` (soft-suspend by admin) or overriding custom notes:
         on_conflict merge only sends the columns present, so we omit note/active for existing rows by
         upserting in two shapes: insert missing via ignore-duplicates, then patch check status. */
      await withRetry(() => supabaseRest('job_sources?on_conflict=key', {
        method: 'POST', body: sourceRows, prefer: 'resolution=ignore-duplicates,return=minimal', timeoutMs: 12000
      }), 2);
      /* Update only the check columns via merge-duplicates (columns omitted here are left untouched,
         so admin edits such as active=false or custom notes are preserved). */
      const checkRows = sourceRows.map(s => {
        const p = portalByKey[s.key];
        return {
          key: s.key, last_checked_at: nowIso, updated_at: nowIso,
          last_status: p ? { ok: p.ok, status: p.status, error: p.error || '', finalUrl: p.finalUrl || s.url, ms: p.ms, checkedAt: nowIso } : {}
        };
      });
      await withRetry(() => supabaseRest('job_sources?on_conflict=key', {
        method: 'POST', body: checkRows, prefer: 'resolution=merge-duplicates,return=minimal', timeoutMs: 12000
      }), 2);
      summary.dbSummary.sources = sourceRows.length;

      /* b. listings */
      await upsertListings('job', jobListings, nowIso, summary.dbSummary);
      await upsertListings('internship', internshipListings, nowIso, summary.dbSummary);

      /* c. expire rows past deadline (soft status, no deletion) */
      summary.dbSummary.expiredJobListings = await expirePastDeadline('job_listings', nowIso);
      summary.dbSummary.expiredInternshipListings = await expirePastDeadline('internship_listings', nowIso);

      /* d. verification history (one log per active listing per run, batched) */
      const logRows = [];
      jobListings.concat(internshipListings).forEach(l => {
        const v = l.verification || {};
        logRows.push({
          listing_kind: l.kind === 'internship' ? 'internship' : 'job',
          listing_external_key: l.id,
          source: l.source || '',
          status: v.status || 'PENDING',
          reasons: v.reasons || [],
          checks: (v.checks || []).map(c => ({ id: c.id, label: c.label, passed: c.passed, detail: c.detail })),
          action: 'sync',
          checked_at: nowIso
        });
      });
      let logsWritten = 0;
      for (const part of chunks(logRows, 80)) {
        await withRetry(() => supabaseRest('verification_logs', {
          method: 'POST', body: part, prefer: 'return=minimal', timeoutMs: 15000
        }), 2);
        logsWritten += part.length;
      }
      summary.dbSummary.verificationLogs = logsWritten;

      /* e. sync logs: feeds + portals */
      const syncRows = [];
      (feed ? feed.sources : []).forEach(s => {
        syncRows.push({
          run_id: runId, source_key: s.key, source_name: s.name, kind: 'feed', ok: Boolean(s.ok),
          http_status: s.ok ? 200 : null, items_count: s.count || 0, active_count: s.count || 0,
          rejected_count: s.rejected || 0, expired_count: s.expired || 0,
          error: s.error || '', details: { verified: s.verified || 0, pending: s.pending || 0 },
          duration_ms: 0, created_at: nowIso
        });
      });
      portals.forEach(p => {
        syncRows.push({
          run_id: runId, source_key: p.key, source_name: p.name, kind: 'portal', ok: Boolean(p.ok),
          http_status: p.status || null, items_count: 0, active_count: 0, rejected_count: 0, expired_count: 0,
          error: p.error || '', details: { finalUrl: p.finalUrl || '', officialUrl: p.url || '' },
          duration_ms: p.ms || 0, created_at: nowIso
        });
      });
      await withRetry(() => supabaseRest('source_sync_logs', {
        method: 'POST', body: syncRows, prefer: 'return=minimal', timeoutMs: 12000
      }), 2);
      summary.dbSummary.syncLogs = syncRows.length;

      summary.stored = true;
      summary.db = { configured: true, ok: true };
      summary.note = 'Sync complete. Original published_at/first_seen_at preserved; expired rows moved out of active without deletion.';
    } catch (e) {
      const msg = String((e && e.message) || e).slice(0, 300);
      errors.push('Database step failed: ' + msg);
      summary.db = { configured: true, ok: false, code: (e && e.code) || 'DB_ERROR', error: msg };
      summary.note = 'The sync ran but some database writes failed. Nothing was faked; check source_sync_logs and retry.';
    }
  }

  if (errors.length) summary.ok = false;
  summary.finishedAt = new Date().toISOString();
  summary.durationMs = Date.now() - startedMs;
  summary.totals = { activeListings: totalActive, rejected: feed ? feed.rejectedCount : 0, expired: feed ? feed.expiredCount : 0, portalsChecked: portals.length, portalsReachable: portals.filter(p => p.ok).length };
  return summary;
}

async function handler(req, res) {
  if (req.method && req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use GET (Vercel Cron) or POST.');
  }
  const q = getQuery(req);
  if (!cronConfigured()) {
    return fail(res, 503, 'CRON_NOT_CONFIGURED', 'Scheduled sync is not configured on this server. Set CRON_SECRET to enable /api/sync.');
  }
  if (!checkCron(req, q)) {
    res.setHeader('WWW-Authenticate', 'Bearer');
    return fail(res, 401, 'UNAUTHORIZED', 'A valid cron secret is required.');
  }
  try {
    const summary = await runSync({ force: true });
    return json(res, summary.ok ? 200 : 502, summary);
  } catch (e) {
    return fail(res, 500, 'SYNC_FAILED', 'Sync failed unexpectedly: ' + String((e && e.message) || e).slice(0, 160));
  }
}

module.exports = handler;
module.exports.runSync = runSync;
module.exports.probePortal = probePortal;
module.exports.config = { maxDuration: 60 };
