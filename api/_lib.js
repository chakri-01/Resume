'use strict';

/* Shared helpers for ResumeHealth V2 serverless functions.
   No npm dependencies — uses Node 18+ built-in fetch and crypto. */

const AI_PROVIDER_ORDER = ['openai', 'groq', 'gemini', 'openrouter'];

const AI_PROVIDERS = {
  openai: {
    env: 'OPENAI_API_KEY',
    modelEnv: 'OPENAI_MODEL',
    defaultModel: 'gpt-4o-mini',
    url: 'https://api.openai.com/v1/chat/completions'
  },
  groq: {
    env: 'GROQ_API_KEY',
    modelEnv: 'GROQ_MODEL',
    defaultModel: 'llama-3.3-70b-versatile',
    url: 'https://api.groq.com/openai/v1/chat/completions'
  },
  openrouter: {
    env: 'OPENROUTER_API_KEY',
    modelEnv: 'OPENROUTER_MODEL',
    defaultModel: 'openai/gpt-4o-mini',
    url: 'https://openrouter.ai/api/v1/chat/completions'
  },
  gemini: {
    env: 'GEMINI_API_KEY',
    modelEnv: 'GEMINI_MODEL',
    defaultModel: 'gemini-2.0-flash',
    url: 'https://generativelanguage.googleapis.com/v1beta/models'
  }
};

function env(name) {
  const v = process.env[name];
  return typeof v === 'string' && v.trim() ? v.trim() : '';
}

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

function fail(res, status, code, message, extra) {
  json(res, status, Object.assign({ ok: false, code: code, error: message }, extra || {}));
}

/* Turn a readJson() rejection into the right 400 / 413 response. */
function readFail(res, e) {
  const status = (e && e.status) || 400;
  const code = status === 413 ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST';
  return fail(res, status, code, (e && e.message) || 'Invalid request body');
}

/* Read and parse a JSON request body with a hard size limit (bytes). */
function readJson(req, limit) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') { resolve(req.body); return; }
    if (typeof req.body === 'string') {
      try { resolve(JSON.parse(req.body)); } catch (e) { reject(Object.assign(new Error('Invalid JSON body'), { status: 400 })); }
      return;
    }
    const max = limit || 300 * 1024;
    let size = 0;
    let settled = false;
    const chunks = [];
    const failWith = (status, message) => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      reject(Object.assign(new Error(message), { status: status }));
    };
    req.on('data', chunk => {
      /* Keep draining oversized bodies so the socket stays healthy and the
         handler's 413 response can actually be delivered (never destroy req). */
      if (settled) return;
      size += chunk.length;
      if (size > max) { failWith(413, 'Request body is too large'); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (!chunks.length) { resolve({}); return; }
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (e) { reject(Object.assign(new Error('Invalid JSON body'), { status: 400 })); }
    });
    req.on('error', () => failWith(400, 'Could not read request body'));
    req.on('aborted', () => failWith(400, 'Request was aborted'));
  });
}

function getQuery(req) {
  if (req.query && typeof req.query === 'object') return req.query;
  try {
    const u = new URL(req.url, 'http://localhost');
    const out = {};
    u.searchParams.forEach((v, k) => { out[k] = v; });
    return out;
  } catch (e) { return {}; }
}

function originOf(req) {
  const proto = (req.headers && (req.headers['x-forwarded-proto'] || '').split(',')[0]) || 'https';
  const host = (req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || 'localhost:3000';
  return proto + '://' + host;
}

/* ---------- AI provider resolution (server-side only) ---------- */

function aiConfig() {
  const forced = env('AI_PROVIDER').toLowerCase();
  const order = forced && AI_PROVIDERS[forced] ? [forced] : AI_PROVIDER_ORDER;
  for (const name of order) {
    const spec = AI_PROVIDERS[name];
    const key = env(spec.env);
    if (key) {
      return { provider: name, key: key, model: env(spec.modelEnv) || env('AI_MODEL') || spec.defaultModel };
    }
  }
  return null;
}

function isAiConfigured() { return Boolean(aiConfig()); }

async function aiComplete(messages, opts) {
  const cfg = aiConfig();
  if (!cfg) throw Object.assign(new Error('AI provider is not configured'), { code: 'AI_NOT_CONFIGURED', status: 503 });
  const options = opts || {};
  const system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
  const rest = messages.filter(m => m.role !== 'system');
  const maxTokens = Math.min(Math.max(options.maxTokens || 900, 64), 3000);
  const temperature = typeof options.temperature === 'number' ? options.temperature : 0.4;
  const signal = AbortSignal.timeout(28000);

  if (cfg.provider === 'gemini') {
    const url = AI_PROVIDERS.gemini.url + '/' + encodeURIComponent(cfg.model) + ':generateContent?key=' + encodeURIComponent(cfg.key);
    const body = {
      contents: rest.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content) }] })),
      generationConfig: { maxOutputTokens: maxTokens, temperature: temperature }
    };
    if (system) body.system_instruction = { parts: [{ text: system }] };
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: signal });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      const msg = (data && data.error && data.error.message) || ('AI provider returned HTTP ' + r.status);
      throw Object.assign(new Error(msg), { status: 502, code: 'AI_PROVIDER_ERROR' });
    }
    const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const text = parts.map(p => p.text || '').join('').trim();
    if (!text) throw Object.assign(new Error('AI provider returned an empty response'), { status: 502, code: 'AI_PROVIDER_ERROR' });
    return { text: text, provider: cfg.provider, model: cfg.model };
  }

  const spec = AI_PROVIDERS[cfg.provider];
  const body = {
    model: cfg.model,
    messages: messages.map(m => ({ role: m.role, content: String(m.content) })),
    max_tokens: maxTokens,
    temperature: temperature
  };
  const headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.key };
  if (cfg.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://resumehealth.vercel.app';
    headers['X-Title'] = 'ResumeHealth V2';
  }
  const r = await fetch(spec.url, { method: 'POST', headers: headers, body: JSON.stringify(body), signal: signal });
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = (data && data.error && (data.error.message || data.error)) || ('AI provider returned HTTP ' + r.status);
    throw Object.assign(new Error(typeof msg === 'string' ? msg : 'AI provider error'), { status: 502, code: 'AI_PROVIDER_ERROR' });
  }
  const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text || !String(text).trim()) throw Object.assign(new Error('AI provider returned an empty response'), { status: 502, code: 'AI_PROVIDER_ERROR' });
  return { text: String(text).trim(), provider: cfg.provider, model: cfg.model };
}

/* ---------- External service status (never exposes secrets) ---------- */

function supabaseConfig() {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const anon = env('SUPABASE_ANON_KEY') || env('VITE_SUPABASE_ANON_KEY');
  if (url && anon) return { url: url.replace(/\/+$/, ''), anon: anon };
  return null;
}

function stripeConfig() {
  const key = env('STRIPE_SECRET_KEY');
  if (!key) return null;
  return {
    key: key,
    currency: (env('PREMIUM_CURRENCY') || 'usd').toLowerCase(),
    priceCents: Math.max(50, parseInt(env('PREMIUM_PRICE_CENTS') || '499', 10) || 499),
    productName: env('PREMIUM_PRODUCT_NAME') || 'ResumeHealth Premium Template'
  };
}

function entitlementSecret() {
  return env('ENTITLEMENT_SECRET') || '';
}

/* ---------- Service-role database access (server-side only) ---------- */

/* The service-role key bypasses Row Level Security — it is ONLY ever read from
   server environment variables and never returned in any response. */
function serviceConfig() {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (url && key) return { url: url.replace(/\/+$/, ''), key: key };
  return null;
}

function isDbConfigured() { return Boolean(serviceConfig()); }

/* Minimal PostgREST client. `path` is relative to /rest/v1/ (e.g. "job_reports?select=*").
   Options: { method, body, prefer, headers, timeoutMs }. Throws { code:'DB_NOT_CONFIGURED' } or { code:'DB_ERROR' }. */
async function supabaseRest(path, opts) {
  const cfg = serviceConfig();
  if (!cfg) throw Object.assign(new Error('Database is not configured on this server'), { code: 'DB_NOT_CONFIGURED', status: 503 });
  const o = opts || {};
  const headers = Object.assign({
    'apikey': cfg.key,
    'Authorization': 'Bearer ' + cfg.key,
    'Accept': 'application/json'
  }, o.headers || {});
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  if (o.prefer) headers['Prefer'] = o.prefer;
  let r;
  try {
    r = await fetch(cfg.url + '/rest/v1/' + path, {
      method: o.method || 'GET',
      headers: headers,
      body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
      signal: AbortSignal.timeout(o.timeoutMs || 12000)
    });
  } catch (e) {
    throw Object.assign(new Error('Database request failed: ' + ((e && e.message) || 'network error')), { code: 'DB_ERROR', status: 502 });
  }
  const text = await r.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch (e) { data = text; } }
  if (!r.ok) {
    const raw = (data && (data.message || data.error_description || data.error)) || (typeof data === 'string' ? data : '') || ('Database returned HTTP ' + r.status);
    throw Object.assign(new Error(String(raw).slice(0, 300)), { code: 'DB_ERROR', status: 502, dbStatus: r.status });
  }
  return data;
}

/* ---------- Auth helpers (timing-safe comparisons) ---------- */

function timingSafeEqual(a, b) {
  const crypto = require('crypto');
  const ha = crypto.createHash('sha256').update(String(a == null ? '' : a)).digest();
  const hb = crypto.createHash('sha256').update(String(b == null ? '' : b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function adminToken() { return env('ADMIN_TOKEN'); }
function adminConfigured() { return Boolean(adminToken()); }

function bearerToken(req) {
  const h = (req && req.headers && req.headers['authorization']) || '';
  const m = /^Bearer\s+(.+)$/i.exec(String(h).trim());
  return m ? m[1].trim() : '';
}

/* Admin auth: `x-admin-token: <token>` or `Authorization: Bearer <token>`. */
function checkAdmin(req) {
  const expected = adminToken();
  if (!expected) return false;
  const h = (req && req.headers) || {};
  const given = String(h['x-admin-token'] || '').trim() || bearerToken(req);
  if (!given) return false;
  return timingSafeEqual(given, expected);
}

function cronSecret() { return env('CRON_SECRET'); }
function cronConfigured() { return cronSecret().length >= 8; }

/* Cron auth (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`).
   Also accepts `x-cron-secret` or `?secret=` for manual/external schedulers. */
function checkCron(req, query) {
  const expected = cronSecret();
  if (!cronConfigured()) return false;
  const h = (req && req.headers) || {};
  const given = bearerToken(req) || String(h['x-cron-secret'] || '').trim() || String((query && query.secret) || '').trim();
  if (!given) return false;
  return timingSafeEqual(given, expected);
}

/* ---------- Simple in-memory rate limiting (per warm serverless instance) ---------- */

const rateBuckets = new Map();
function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const win = Math.max(1000, windowMs || 60000);
  if (rateBuckets.size > 4000) {
    rateBuckets.forEach((v, k) => { if (v.reset <= now) rateBuckets.delete(k); });
    if (rateBuckets.size > 4000) rateBuckets.clear();
  }
  let b = rateBuckets.get(key);
  if (!b || b.reset <= now) { b = { count: 0, reset: now + win }; rateBuckets.set(key, b); }
  b.count += 1;
  if (b.count > limit) {
    return { ok: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((b.reset - now) / 1000)) };
  }
  return { ok: true, remaining: Math.max(0, limit - b.count), retryAfter: 0 };
}

function clientIp(req) {
  const h = (req && req.headers) || {};
  const xf = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  const real = String(h['x-real-ip'] || '').trim();
  const sock = (req && req.socket && req.socket.remoteAddress) || '';
  return String(xf || real || sock || 'unknown').slice(0, 80);
}

/* ---------- Public health (never includes secrets) ---------- */

function publicHealth() {
  const ai = aiConfig();
  const sb = supabaseConfig();
  const stripe = stripeConfig();
  const sources = require('./_sources');
  return {
    ok: true,
    version: '3.0.0',
    ai: { configured: Boolean(ai), provider: ai ? ai.provider : null, model: ai ? ai.model : null },
    supabase: sb ? { configured: true, url: sb.url, anonKey: sb.anon } : { configured: false },
    payments: { configured: Boolean(stripe), provider: stripe ? 'stripe' : null, currency: stripe ? stripe.currency : null, priceCents: stripe ? stripe.priceCents : null },
    admin: { configured: adminConfigured() },
    cron: { configured: cronConfigured(), schedule: '30 2 * * *' },
    reporting: { configured: isDbConfigured() },
    jobs: {
      sources: ['Remotive', 'Arbeitnow', 'Jobicy'],
      officialPortals: sources.OFFICIAL_SOURCES.length,
      verification: ['VERIFIED', 'PENDING', 'REJECTED']
    },
    timestamp: new Date().toISOString()
  };
}

module.exports = {
  env, json, fail, readFail, readJson, getQuery, originOf,
  aiConfig, isAiConfigured, aiComplete,
  supabaseConfig, stripeConfig, entitlementSecret, publicHealth,
  serviceConfig, isDbConfigured, supabaseRest,
  timingSafeEqual, adminToken, adminConfigured, checkAdmin,
  cronSecret, cronConfigured, checkCron,
  rateLimit, clientIp
};
