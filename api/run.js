'use strict';
const { fail, readFail, readJson, json, rateLimit, clientIp } = require('./_lib');

/* POST /api/run — secure code execution proxy.
   Untrusted code is NEVER executed on this server. It is forwarded to an
   isolated Judge0-compatible execution engine (self-hosted Judge0 CE or a
   hosted API) with CPU/memory/time limits enforced by that engine.
   Configuration:
     JUDGE0_URL          e.g. https://judge0-ce.p.rapidapi.com or http://judge0:2358
     JUDGE0_API_KEY      optional key/token
     JUDGE0_API_HOST     optional RapidAPI host header value
   Without JUDGE0_URL the endpoint returns 503 RUNNER_NOT_CONFIGURED; the
   browser still runs JavaScript locally in a sandboxed Web Worker. */

const LANG_IDS = {
  c: 50, cpp: 54, csharp: 52, java: 62, python: 71, javascript: 63, typescript: 74,
  php: 68, go: 60, kotlin: 78, dart: 91, rust: 73, sql: 82
};
const MAX_CODE = 20000;
const MAX_STDIN = 4000;
const UPSTREAM_TIMEOUT = 20000;

function runnerConfig() {
  const url = String(process.env.JUDGE0_URL || '').replace(/\/+$/, '');
  if (!url) return null;
  return {
    url: url,
    key: String(process.env.JUDGE0_API_KEY || ''),
    host: String(process.env.JUDGE0_API_HOST || '')
  };
}

module.exports = async function handler(req, res) {
  if (req.method && req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }
  const rl = rateLimit('run:' + clientIp(req), 20, 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return fail(res, 429, 'RATE_LIMITED', 'Too many executions. Slow down and try again shortly.');
  }

  const cfg = runnerConfig();
  if (!cfg) {
    return fail(res, 503, 'RUNNER_NOT_CONFIGURED', 'The secure code execution engine is not configured. JavaScript runs locally in your browser; an administrator can set JUDGE0_URL (and JUDGE0_API_KEY) to enable all languages.');
  }

  let body;
  try { body = await readJson(req, 32 * 1024); }
  catch (e) { return readFail(res, e); }

  const lang = String((body && body.language) || '').toLowerCase();
  const code = String((body && body.code) || '');
  const stdin = String((body && body.stdin) || '');
  const languageId = LANG_IDS[lang] || Number(body && body.languageId) || 0;

  if (!languageId) return fail(res, 400, 'BAD_LANGUAGE', 'Unsupported language.');
  if (!code.trim()) return fail(res, 400, 'EMPTY_CODE', 'Write some code first.');
  if (code.length > MAX_CODE) return fail(res, 413, 'CODE_TOO_LARGE', 'Code is too long (max 20,000 characters).');
  if (stdin.length > MAX_STDIN) return fail(res, 413, 'INPUT_TOO_LARGE', 'Standard input is too long (max 4,000 characters).');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT);
  try {
    const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
    if (cfg.key) {
      headers['X-Auth-Token'] = cfg.key;
      if (cfg.host) { headers['X-RapidAPI-Key'] = cfg.key; headers['X-RapidAPI-Host'] = cfg.host; }
    }
    const upstream = await fetch(cfg.url + '/submissions?wait=true&base64_encoded=false&fields=*', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        language_id: languageId,
        source_code: code,
        stdin: stdin,
        cpu_time_limit: 3,
        memory_limit: 256000,
        wall_time_limit: 8
      }),
      signal: controller.signal
    });
    const text = await upstream.text();
    let data = {};
    try { data = JSON.parse(text); } catch (e) { data = { raw: text.slice(0, 500) }; }
    if (!upstream.ok) {
      return fail(res, 502, 'RUNNER_ERROR', 'Execution engine rejected the request (' + upstream.status + ').', { detail: String(data.message || data.error || '').slice(0, 200) });
    }
    const status = (data.status && (data.status.description || data.status.id)) || 'Finished';
    return json(res, 200, {
      ok: true,
      language: lang,
      status: status,
      stdout: data.stdout || '',
      stderr: data.stderr || '',
      compile_output: data.compile_output || '',
      time: data.time || null,
      memory: data.memory || null,
      token: data.token || null
    });
  } catch (e) {
    const aborted = e && e.name === 'AbortError';
    return fail(res, 504, 'RUNNER_TIMEOUT', aborted ? 'The execution engine timed out.' : 'Could not reach the execution engine.', { detail: String((e && e.message) || e).slice(0, 160) });
  } finally {
    clearTimeout(timer);
  }
};

module.exports.LANG_IDS = LANG_IDS;
