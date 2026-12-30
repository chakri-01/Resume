'use strict';
const { json, fail, readFail, readJson, aiConfig, aiComplete } = require('./_lib');

/* POST /api/ai — secure server-side AI proxy.
   Body: { messages: [{role, content}], maxTokens?, temperature? }
   The frontend always keeps a local deterministic engine as a fallback, so a
   503 AI_NOT_CONFIGURED response is a normal, honest state (not an error page). */

const MAX_MESSAGES = 8;
const MAX_TOTAL_CHARS = 24000;

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }
  let body;
  try { body = await readJson(req, 64 * 1024); }
  catch (e) { return readFail(res, e); }

  const raw = Array.isArray(body.messages) ? body.messages : null;
  if (!raw || !raw.length) return fail(res, 400, 'BAD_REQUEST', 'messages[] is required.');
  if (raw.length > MAX_MESSAGES) return fail(res, 400, 'BAD_REQUEST', 'Too many messages.');
  const allowedRoles = ['system', 'user', 'assistant'];
  const messages = [];
  let total = 0;
  for (const m of raw) {
    if (!m || typeof m.content !== 'string' || !allowedRoles.includes(m.role)) {
      return fail(res, 400, 'BAD_REQUEST', 'Each message needs a role (system|user|assistant) and text content.');
    }
    total += m.content.length;
    if (total > MAX_TOTAL_CHARS) return fail(res, 413, 'PAYLOAD_TOO_LARGE', 'Conversation is too long.');
    messages.push({ role: m.role, content: m.content });
  }
  if (!messages.some(m => m.role === 'user')) return fail(res, 400, 'BAD_REQUEST', 'At least one user message is required.');

  if (!aiConfig()) {
    return fail(res, 503, 'AI_NOT_CONFIGURED', 'No AI provider is configured on the server. The local engine still works. To enable AI features, set OPENAI_API_KEY, GROQ_API_KEY, GEMINI_API_KEY or OPENROUTER_API_KEY in your environment.', {
      hint: 'See .env.example and README (V2 setup) for instructions.'
    });
  }

  try {
    const out = await aiComplete(messages, { maxTokens: body.maxTokens, temperature: body.temperature });
    return json(res, 200, { ok: true, text: out.text, provider: out.provider, model: out.model });
  } catch (e) {
    if (e.code === 'AI_NOT_CONFIGURED') return fail(res, 503, e.code, e.message);
    const status = e.status && e.status >= 500 ? 502 : (e.status || 502);
    return fail(res, status, e.code || 'AI_PROVIDER_ERROR', e.message || 'The AI provider request failed.');
  }
};
