#!/usr/bin/env node
'use strict';
/* ResumeHealth V2 - API smoke test.
   Usage: start the dev server (node scripts/dev-server.js) and run
          npm.cmd run test:api            (or) node scripts/smoke-api.js [baseUrl]
   Verifies the contract of every /api/* route with and without optional keys:
   missing AI / DB / payment providers must return honest 503 setup errors,
   never a crash or a fake success. */

const BASE = (process.argv[2] || process.env.SMOKE_BASE || 'http://127.0.0.1:5500').replace(/\/+$/, '');

let pass = 0, fail = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; failures.push(name + (detail ? ' -> ' + detail : '')); console.log('  FAIL  ' + name + (detail ? ' -> ' + detail : '')); }
}

async function call(method, path, body, rawBody) {
  const headers = {};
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
  check('health.timestamp is ISO', typeof h.timestamp === 'string' && !isNaN(Date.parse(h.timestamp)));
  check('health leaks no secrets', !/api[_-]?key|secret|sk_live|sk_test|service_role/i.test(health.text.replace(/"(anonKey|provider|model|configured|version|sources|timestamp|url|currency|priceCents|price|name)"\s*:/g, '').replace(/"(anonKey)":"[^"]*"/g, '"anonKey":""')), 'unexpected secret-like field');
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
