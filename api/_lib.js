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

function publicHealth() {
  const ai = aiConfig();
  const sb = supabaseConfig();
  const stripe = stripeConfig();
  return {
    ok: true,
    version: '2.0.0',
    ai: { configured: Boolean(ai), provider: ai ? ai.provider : null, model: ai ? ai.model : null },
    supabase: sb ? { configured: true, url: sb.url, anonKey: sb.anon } : { configured: false },
    payments: { configured: Boolean(stripe), provider: stripe ? 'stripe' : null, currency: stripe ? stripe.currency : null, priceCents: stripe ? stripe.priceCents : null },
    jobs: { sources: ['Remotive', 'Arbeitnow', 'Jobicy'] },
    timestamp: new Date().toISOString()
  };
}

module.exports = {
  env, json, fail, readFail, readJson, getQuery, originOf,
  aiConfig, isAiConfigured, aiComplete,
  supabaseConfig, stripeConfig, entitlementSecret, publicHealth
};
