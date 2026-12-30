#!/usr/bin/env node
'use strict';
/* ResumeHealth V2 - API smoke test.
   Usage: start the dev server (node scripts/dev-server.js) and run
          npm.cmd run test:api            (or) node scripts/smoke-api.js [baseUrl]
   Verifies the contract of every /api/* route with and without optional keys:
   missing AI / DB / payment providers must return honest 503 setup errors,
   never a crash or a fake success. */

const fs = require('fs');
const path = require('path');

const BASE = (process.argv[2] || process.env.SMOKE_BASE || 'http://127.0.0.1:5500').replace(/\/+$/, '');

/* Read local .env values (if any) purely to assert that none of them leak into API responses. */
function localEnv() {
  const out = {};
  try {
    const p = path.resolve(__dirname, '..', '.env');
    if (!fs.existsSync(p)) return out;
    fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach(line => {
      const t = line.trim();
      if (!t || t.startsWith('#')) return;
      const i = t.indexOf('=');
      if (i > 0) out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    });
  } catch (e) { /* ignore */ }
  return out;
}
const ENV = localEnv();
function envVal(k) { return String(process.env[k] || ENV[k] || ''); }
const SECRET_KEYS = ['OPENAI_API_KEY', 'GROQ_API_KEY', 'GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'STRIPE_SECRET_KEY', 'ENTITLEMENT_SECRET', 'SUPABASE_SERVICE_ROLE_KEY', 'ADMIN_TOKEN', 'CRON_SECRET'];
function leaksSecret(text) {
  const reasons = [];
  SECRET_KEYS.forEach(k => { const v = envVal(k); if (v && v.length >= 8 && text.indexOf(v) >= 0) reasons.push('value of ' + k); });
  if (/service_role|sk_live_[A-Za-z0-9]|sk_test_[A-Za-z0-9]|gsk_[A-Za-z0-9]|sk-or-v1|AIza[0-9A-Za-z_-]{10}/.test(text)) reasons.push('secret-like pattern');
  return reasons;
}

let pass = 0, fail = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; failures.push(name + (detail ? ' -> ' + detail : '')); console.log('  FAIL  ' + name + (detail ? ' -> ' + detail : '')); }
}

async function call(method, path, body, rawBody, extraHeaders) {
  const headers = Object.assign({}, extraHeaders || {});
  const init = { method, headers };
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
  if (rawBody !== undefined) { headers['Content-Type'] = 'application/json'; init.body = rawBody; }
  let res;
  try { res = await fetch(BASE + path, init); }
  catch (e) { throw new Error('Cannot reach ' + BASE + path + ' (' + e.message + '). Start the dev server first: node scripts/dev-server.js'); }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { /* non-JSON */ }
  return { status: res.status, data, text, headers: res.headers };
}

(async function main() {
  console.log('ResumeHealth V2 API smoke test against ' + BASE + '\n');

  /* 1. health */
  console.log('[GET /api/health]');
  const health = await call('GET', '/api/health');
  check('health returns 200', health.status === 200, 'got ' + health.status);
  const h = health.data || {};
  check('health.ok === true', h.ok === true);
  check('health.version is a string', typeof h.version === 'string' && h.version.length > 0);
  check('health.ai.configured is boolean', h.ai && typeof h.ai.configured === 'boolean');
  check('health.supabase.configured is boolean', h.supabase && typeof h.supabase.configured === 'boolean');
  check('health.payments.configured is boolean', h.payments && typeof h.payments.configured === 'boolean');
  check('health.jobs.sources is an array', h.jobs && Array.isArray(h.jobs.sources) && h.jobs.sources.length > 0);
  check('health.jobs.officialPortals is 14', h.jobs && h.jobs.officialPortals === 14, String(h.jobs && h.jobs.officialPortals));
  check('health.admin.configured is boolean', h.admin && typeof h.admin.configured === 'boolean');
  check('health.cron.configured is boolean', h.cron && typeof h.cron.configured === 'boolean');
  check('health.reporting.configured is boolean', h.reporting && typeof h.reporting.configured === 'boolean');
  check('health.version is 3.x', /^3\./.test(String(h.version || '')), String(h.version));
  check('health.timestamp is ISO', typeof h.timestamp === 'string' && !isNaN(Date.parse(h.timestamp)));
  check('health leaks no secrets', leaksSecret(health.text).length === 0, leaksSecret(health.text).join(', '));
  const healthPost = await call('POST', '/api/health', {});
  check('health rejects POST with 405', healthPost.status === 405 && healthPost.data && healthPost.data.code === 'METHOD_NOT_ALLOWED', 'got ' + healthPost.status);

  /* 2. AI proxy */
  console.log('\n[/api/ai]');
  const aiGet = await call('GET', '/api/ai');
  check('ai rejects GET with 405', aiGet.status === 405 && aiGet.data && aiGet.data.code === 'METHOD_NOT_ALLOWED', 'got ' + aiGet.status);
  const aiBad = await call('POST', '/api/ai', {});
  check('ai rejects missing messages with 400', aiBad.status === 400 && aiBad.data && aiBad.data.code === 'BAD_REQUEST', 'got ' + aiBad.status + ' ' + (aiBad.data && aiBad.data.code));
  const aiBadRole = await call('POST', '/api/ai', { messages: [{ role: 'hacker', content: 'hi' }] });
  check('ai rejects unknown role with 400', aiBadRole.status === 400 && aiBadRole.data && aiBadRole.data.code === 'BAD_REQUEST', 'got ' + aiBadRole.status);
  const aiNoUser = await call('POST', '/api/ai', { messages: [{ role: 'system', content: 'hi' }] });
  check('ai requires a user message with 400', aiNoUser.status === 400 && aiNoUser.data && aiNoUser.data.code === 'BAD_REQUEST', 'got ' + aiNoUser.status);
  const aiTooBig = await call('POST', '/api/ai', { messages: [{ role: 'user', content: 'x'.repeat(25000) }] });
  check('ai rejects oversized conversation with 413', aiTooBig.status === 413 && aiTooBig.data && aiTooBig.data.code === 'PAYLOAD_TOO_LARGE', 'got ' + aiTooBig.status + ' ' + (aiTooBig.data && aiTooBig.data.code));
  const aiBadJson = await call('POST', '/api/ai', undefined, '{not json');
  check('ai rejects malformed JSON with 400', aiBadJson.status === 400, 'got ' + aiBadJson.status);
  const aiOk = await call('POST', '/api/ai', { messages: [{ role: 'user', content: 'Say hello in five words.' }], maxTokens: 40 });
  if (h.ai && h.ai.configured) {
    check('ai returns 200 when provider configured', aiOk.status === 200 && aiOk.data && aiOk.data.ok === true && typeof aiOk.data.text === 'string' && aiOk.data.text.length > 0, 'got ' + aiOk.status + ' ' + (aiOk.data && aiOk.data.code));
  } else {
    check('ai returns 503 AI_NOT_CONFIGURED when no provider key', aiOk.status === 503 && aiOk.data && aiOk.data.ok === false && aiOk.data.code === 'AI_NOT_CONFIGURED', 'got ' + aiOk.status + ' ' + (aiOk.data && aiOk.data.code));
  }

  /* 3. Jobs aggregator (live external sources; tolerate upstream outages) */
  console.log('\n[GET /api/jobs]');
  const jobs = await call('GET', '/api/jobs?limit=5');
  if (jobs.status === 200) {
    const j = jobs.data || {};
    check('jobs returns 200 with ok:true', j.ok === true);
    check('jobs.jobs is an array', Array.isArray(j.jobs));
    check('jobs.total is a number', typeof j.total === 'number');
    check('jobs.sources is an array', Array.isArray(j.sources));
    if (Array.isArray(j.jobs) && j.jobs.length) {
      const first = j.jobs[0];
      const looksReal = first && typeof first.title === 'string' && first.title && typeof first.company === 'string' && first.company && typeof first.url === 'string' && /^https?:\/\//.test(first.url) && first.source;
      check('job items carry real title/company/source/apply URL', Boolean(looksReal), JSON.stringify(first && { title: first.title, company: first.company, url: first.url }));
    } else {
      console.log('  NOTE  No jobs returned right now (upstream sources may be empty or rate-limited).');
    }
  } else {
    check('jobs returns honest 502 JOBS_UNAVAILABLE when upstreams unreachable', jobs.status === 502 && jobs.data && jobs.data.code === 'JOBS_UNAVAILABLE', 'got ' + jobs.status + ' ' + (jobs.data && jobs.data.code));
  }
  const jobsPost = await call('POST', '/api/jobs', {});
  check('jobs rejects POST with 405', jobsPost.status === 405, 'got ' + jobsPost.status);

  /* 3b. Verified jobs contract */
  if (jobs.status === 200) {
    const j = jobs.data || {};
    check('jobs.portals.jobs lists official portals (14 or fewer)', j.portals && Array.isArray(j.portals.jobs) && j.portals.jobs.length >= 10, String(j.portals && j.portals.jobs && j.portals.jobs.length));
    check('jobs.portals.internships includes NCS and AICTE', j.portals && Array.isArray(j.portals.internships) && j.portals.internships.some(p => p.key === 'ncs') && j.portals.internships.some(p => p.key === 'aicte'));
    check('portal cards are marked portal:true and carry official https URLs', j.portals && j.portals.jobs.every(p => p.portal === true && /^https:\/\//.test(p.url)));
    check('jobs response carries verificationNotice + rejectedCount', typeof j.verificationNotice === 'string' && typeof j.rejectedCount === 'number');
    if (Array.isArray(j.jobs) && j.jobs.length) {
      const f = j.jobs[0];
      const v = f.verification || {};
      check('job carries verification status/checks', ['VERIFIED', 'PENDING'].indexOf(v.status) >= 0 && Array.isArray(v.checks) && v.checks.length >= 8, v.status);
      check('job carries normalized fields (workMode, employmentType, skills, kind)', typeof f.workMode === 'string' && typeof f.employmentType === 'string' && Array.isArray(f.skills) && f.kind === 'job', JSON.stringify({ w: f.workMode, e: f.employmentType, k: f.kind }));
      check('no REJECTED listing is ever returned as active', j.jobs.every(x => x.verification && x.verification.status !== 'REJECTED'));
      check('no rejected-feed field leaks internals', !('_expired' in f));
    }
    const paged = await call('GET', '/api/jobs?limit=2&offset=1&type=jobs');
    check('jobs pagination returns limit/offset/hasMore', paged.status === 200 && paged.data && paged.data.limit === 2 && paged.data.offset === 1 && typeof paged.data.hasMore === 'boolean');
  }
  const intr = await call('GET', '/api/jobs?type=internships&limit=5');
  if (intr.status === 200) {
    const d = intr.data || {};
    check('internships request returns kind internships + items array', d.kind === 'internships' && Array.isArray(d.items) && Array.isArray(d.jobs) && Array.isArray(d.internships));
    check('internships are all kind internship', d.items.every(x => x.kind === 'internship' && typeof x.stipend === 'string'));
    check('internships portals include AICTE', d.portals && d.portals.internships.some(p => p.key === 'aicte'));
  } else {
    check('internships returns 200 or honest 502', intr.status === 502 && intr.data && intr.data.code === 'JOBS_UNAVAILABLE', 'got ' + intr.status);
  }

  /* 3c. Reports */
  console.log('\n[/api/reports]');
  const repGet = await call('GET', '/api/reports');
  check('reports rejects GET with 405', repGet.status === 405, 'got ' + repGet.status);
  const repBad = await call('POST', '/api/reports', { listingId: 'x', reason: 'nope' });
  check('reports rejects invalid reason with 400', repBad.status === 400 && repBad.data && repBad.data.code === 'BAD_REQUEST', 'got ' + repBad.status);
  const repEmpty = await call('POST', '/api/reports', {});
  check('reports rejects empty body with 400', repEmpty.status === 400, 'got ' + repEmpty.status);
  const repOther = await call('POST', '/api/reports', { listingId: 'x', reason: 'other', details: '' });
  check('reports requires details for "other"', repOther.status === 400, 'got ' + repOther.status);
  const repBadUrl = await call('POST', '/api/reports', { listingId: 'x', reason: 'fake_listing', url: 'javascript:alert(1)' });
  check('reports rejects non-http listing URL', repBadUrl.status === 400, 'got ' + repBadUrl.status);
  const repOk = await call('POST', '/api/reports', { listingId: 'smoke-test-listing', title: 'Smoke Test Role', company: 'Smoke Co', reason: 'fake_listing', details: 'Automated smoke test report.' });
  if (h.supabase && h.supabase.configured && ENV.SUPABASE_SERVICE_ROLE_KEY) {
    check('reports stores report (200) when service DB configured', repOk.status === 200 && repOk.data && repOk.data.ok === true && repOk.data.recorded === true, 'got ' + repOk.status + ' ' + (repOk.data && repOk.data.code));
  } else {
    check('reports returns 503 DB_NOT_CONFIGURED without service DB', repOk.status === 503 && repOk.data && repOk.data.code === 'DB_NOT_CONFIGURED', 'got ' + repOk.status + ' ' + (repOk.data && repOk.data.code));
  }
  const repBig = await call('POST', '/api/reports', { listingId: 'x', reason: 'other', details: 'x'.repeat(40000) });
  check('reports rejects oversized body with 413', repBig.status === 413 && repBig.data && repBig.data.code === 'PAYLOAD_TOO_LARGE', 'got ' + repBig.status);

  /* 3d. Sync (cron) */
  console.log('\n[/api/sync]');
  const syncNoAuth = await call('GET', '/api/sync');
  if (!h.cron || !h.cron.configured) {
    check('sync returns 503 CRON_NOT_CONFIGURED without CRON_SECRET', syncNoAuth.status === 503 && syncNoAuth.data && syncNoAuth.data.code === 'CRON_NOT_CONFIGURED', 'got ' + syncNoAuth.status + ' ' + (syncNoAuth.data && syncNoAuth.data.code));
  } else {
    check('sync rejects missing secret with 401', syncNoAuth.status === 401 && syncNoAuth.data && syncNoAuth.data.code === 'UNAUTHORIZED', 'got ' + syncNoAuth.status);
    const syncWrong = await call('GET', '/api/sync?secret=wrong-secret-value');
    check('sync rejects wrong secret with 401', syncWrong.status === 401, 'got ' + syncWrong.status);
    const syncOk = await call('POST', '/api/sync', {}, undefined, { 'x-cron-secret': envVal('CRON_SECRET') });
    const s = syncOk.data || {};
    check('sync runs with valid x-cron-secret (200 or honest 502) and reports summary', (syncOk.status === 200 || syncOk.status === 502) && typeof s.runId === 'string' && Array.isArray(s.portals) && s.portals.length === 14 && s.feeds && typeof s.stored === 'boolean', 'got ' + syncOk.status + ' ' + (s.code || ''));
    check('sync reports stored:false + DB_NOT_CONFIGURED when no service DB', ENV.SUPABASE_SERVICE_ROLE_KEY ? true : (s.stored === false && s.db && s.db.code === 'DB_NOT_CONFIGURED'));
  }
  const syncDel = await call('DELETE', '/api/sync');
  check('sync rejects DELETE with 405', syncDel.status === 405, 'got ' + syncDel.status);

  /* 3e. Admin */
  console.log('\n[/api/admin]');
  const admGet = await call('GET', '/api/admin');
  if (!h.admin || !h.admin.configured) {
    check('admin returns 503 ADMIN_NOT_CONFIGURED without ADMIN_TOKEN', admGet.status === 503 && admGet.data && admGet.data.code === 'ADMIN_NOT_CONFIGURED', 'got ' + admGet.status + ' ' + (admGet.data && admGet.data.code));
  } else {
    check('admin rejects missing token with 401', admGet.status === 401 && admGet.data && admGet.data.code === 'UNAUTHORIZED', 'got ' + admGet.status);
    const admWrong = await call('GET', '/api/admin?resource=overview', undefined, undefined, { 'x-admin-token': 'definitely-wrong-token' });
    check('admin rejects wrong token with 401', admWrong.status === 401, 'got ' + admWrong.status);
    const admOk = await call('GET', '/api/admin?resource=overview', undefined, undefined, { 'x-admin-token': envVal('ADMIN_TOKEN') });
    const ov = admOk.data || {};
    check('admin overview works with valid token and lists the 14-source catalog', admOk.status === 200 && ov.ok === true && Array.isArray(ov.catalog) && ov.catalog.length === 14 && ov.configured && typeof ov.configured.database === 'boolean', 'got ' + admOk.status + ' ' + (ov.code || ''));
    const admBearer = await call('GET', '/api/admin?resource=overview', undefined, undefined, { 'authorization': 'Bearer ' + envVal('ADMIN_TOKEN') });
    check('admin accepts Authorization: Bearer token too', admBearer.status === 200, 'got ' + admBearer.status);
    const admBadAction = await call('POST', '/api/admin', { action: 'nope' }, undefined, { 'x-admin-token': envVal('ADMIN_TOKEN') });
    check('admin rejects unknown action with 400', admBadAction.status === 400, 'got ' + admBadAction.status);
    const admSources = await call('GET', '/api/admin?resource=sources', undefined, undefined, { 'x-admin-token': envVal('ADMIN_TOKEN') });
    if (ENV.SUPABASE_SERVICE_ROLE_KEY) {
      check('admin sources returns 200 or DB error when service DB configured', admSources.status === 200 || admSources.status === 502, 'got ' + admSources.status);
    } else {
      check('admin sources returns 503 DB_NOT_CONFIGURED without service DB', admSources.status === 503 && admSources.data && admSources.data.code === 'DB_NOT_CONFIGURED', 'got ' + admSources.status);
    }
    const admAdd = await call('POST', '/api/admin', { action: 'add-listing', title: 'x' }, undefined, { 'x-admin-token': envVal('ADMIN_TOKEN') });
    if (ENV.SUPABASE_SERVICE_ROLE_KEY) {
      check('admin add-listing validates input', admAdd.status === 400, 'got ' + admAdd.status);
    } else {
      check('admin write returns 503 DB_NOT_CONFIGURED without service DB', admAdd.status === 503, 'got ' + admAdd.status);
    }
  }
  const admDel = await call('DELETE', '/api/admin');
  check('admin rejects DELETE with 405', admDel.status === 405, 'got ' + admDel.status);

  /* 4. Portfolio publishing */
  console.log('\n[/api/portfolio]');
  const pfBad = await call('POST', '/api/portfolio', {});
  check('portfolio rejects missing data with 400', pfBad.status === 400 && pfBad.data && pfBad.data.code === 'BAD_REQUEST', 'got ' + pfBad.status + ' ' + (pfBad.data && pfBad.data.code));
  const pfGetBad = await call('GET', '/api/portfolio');
  check('portfolio GET without id returns 400', pfGetBad.status === 400 && pfGetBad.data && pfGetBad.data.code === 'BAD_REQUEST', 'got ' + pfGetBad.status);
  const pf = await call('POST', '/api/portfolio', { data: { name: 'Smoke Test', headline: 'QA', skills: ['JavaScript'], projects: [] } });
  if (h.supabase && h.supabase.configured) {
    check('portfolio POST returns slug/url when DB configured', pf.status === 200 && pf.data && pf.data.ok === true && pf.data.slug && pf.data.url, 'got ' + pf.status + ' ' + (pf.data && (pf.data.code || '')));
    if (pf.status === 200 && pf.data && pf.data.slug) {
      const got = await call('GET', '/api/portfolio?id=' + encodeURIComponent(pf.data.slug));
      check('published portfolio can be read back', got.status === 200 && got.data && got.data.ok === true && got.data.data && got.data.data.name === 'Smoke Test', 'got ' + got.status);
    }
    const missing = await call('GET', '/api/portfolio?id=does-not-exist-' + Date.now());
    check('unknown portfolio id returns 404', missing.status === 404 && missing.data && missing.data.code === 'NOT_FOUND', 'got ' + missing.status);
  } else {
    check('portfolio POST returns 503 DB_NOT_CONFIGURED without Supabase', pf.status === 503 && pf.data && pf.data.code === 'DB_NOT_CONFIGURED', 'got ' + pf.status + ' ' + (pf.data && pf.data.code));
  }
  const pfBig = await call('POST', '/api/portfolio', { data: { blob: 'x'.repeat(220 * 1024) } });
  check('portfolio rejects oversized payload with 413', pfBig.status === 413 && pfBig.data && pfBig.data.code === 'PAYLOAD_TOO_LARGE', 'got ' + pfBig.status + ' ' + (pfBig.data && pfBig.data.code));

  /* 5. Checkout */
  console.log('\n[/api/checkout]');
  const coGet = await call('GET', '/api/checkout');
  check('checkout rejects GET with 405', coGet.status === 405, 'got ' + coGet.status);
  const coBad = await call('POST', '/api/checkout', {});
  check('checkout rejects missing templateId with 400', coBad.status === 400 && coBad.data && coBad.data.code === 'BAD_REQUEST', 'got ' + coBad.status + ' ' + (coBad.data && coBad.data.code));
  const coBadId = await call('POST', '/api/checkout', { templateId: '../evil' });
  check('checkout rejects invalid templateId with 400', coBadId.status === 400 && coBadId.data && coBadId.data.code === 'BAD_REQUEST', 'got ' + coBadId.status + ' ' + (coBadId.data && coBadId.data.code));
  const co = await call('POST', '/api/checkout', { templateId: 'premium-aurora' });
  if (h.payments && h.payments.configured) {
    check('checkout returns a URL when Stripe configured', (co.status === 200 && co.data && co.data.ok === true && typeof co.data.url === 'string' && /^https:\/\//.test(co.data.url)) || (co.status === 502 && co.data && co.data.code === 'PAYMENT_PROVIDER_ERROR'), 'got ' + co.status + ' ' + (co.data && (co.data.code || '')));
  } else {
    check('checkout returns 503 PAYMENTS_NOT_CONFIGURED without Stripe', co.status === 503 && co.data && co.data.code === 'PAYMENTS_NOT_CONFIGURED', 'got ' + co.status + ' ' + (co.data && co.data.code));
  }

  /* 6. Entitlement */
  console.log('\n[/api/entitlement]');
  const enGet = await call('GET', '/api/entitlement');
  check('entitlement GET returns 200', enGet.status === 200 && enGet.data && enGet.data.ok === true, 'got ' + enGet.status);
  const enBad = await call('POST', '/api/entitlement', {});
  check('entitlement POST validates input (400) or reports setup (503)', (enBad.status === 400 && enBad.data && enBad.data.code === 'BAD_REQUEST') || (enBad.status === 503 && enBad.data && enBad.data.code === 'PAYMENTS_NOT_CONFIGURED'), 'got ' + enBad.status + ' ' + (enBad.data && enBad.data.code));
  const enDelete = await call('DELETE', '/api/entitlement');
  check('entitlement rejects DELETE with 405', enDelete.status === 405, 'got ' + enDelete.status);
  const enForged = await call('GET', '/api/entitlement?token=forged-token&template=premium-aurora');
  check('entitlement rejects forged/unknown tokens', enForged.status === 200 && enForged.data && enForged.data.ok === true && enForged.data.valid === false, 'got ' + enForged.status + ' ' + (enForged.data && (enForged.data.code || '')));
  if (enGet.headers.get('cache-control')) {
    check('entitlement GET is not publicly cacheable', /no-store|private/i.test(enGet.headers.get('cache-control') || ''), enGet.headers.get('cache-control'));
  }

  console.log('\n' + (fail ? 'FAILED' : 'OK') + ': ' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.map(f => ' - ' + f).join('\n')); process.exitCode = 1; }
})().catch(e => { console.error('\nSmoke test error: ' + e.message); process.exitCode = 1; });
