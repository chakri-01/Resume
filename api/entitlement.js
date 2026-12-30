'use strict';
const crypto = require('crypto');
const { json, fail, readFail, getQuery, readJson, stripeConfig, entitlementSecret } = require('./_lib');

/* /api/entitlement — verifies a paid Stripe Checkout session and issues a signed
   unlock token for one premium template.
   POST { sessionId, templateId } -> { ok, token, templateId, expiresAt }
   GET  ?token=...&template=...    -> { ok, valid, templateId?, expiresAt? }
   Tokens are HMAC-SHA256 signed with ENTITLEMENT_SECRET and valid for 365 days. */

const TTL_MS = 365 * 24 * 60 * 60 * 1000;
const TEMPLATE_ID = /^[a-z0-9-]{3,40}$/;

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(str) {
  const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : '';
  return Buffer.from(String(str).replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

function sign(payload, secret) {
  return b64url(crypto.createHmac('sha256', secret).update(payload).digest());
}

function issueToken(templateId, sessionId, secret) {
  const payload = b64url(JSON.stringify({ t: templateId, s: String(sessionId).slice(0, 120), exp: Date.now() + TTL_MS }));
  return payload + '.' + sign(payload, secret);
}

function verifyToken(token, secret) {
  if (typeof token !== 'string' || token.length > 1024 || !token.includes('.')) return null;
  const idx = token.lastIndexOf('.');
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expect = sign(payload, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const obj = JSON.parse(fromB64url(payload).toString('utf8'));
    if (!obj || typeof obj.t !== 'string' || typeof obj.exp !== 'number' || obj.exp < Date.now()) return null;
    return obj;
  } catch (e) { return null; }
}

async function verifyStripeSession(sessionId, stripe) {
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(sessionId), {
    headers: { 'Authorization': 'Bearer ' + stripe.key },
    signal: AbortSignal.timeout(12000)
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) throw Object.assign(new Error((data && data.error && data.error.message) || 'Could not verify the payment session.'), { status: 502 });
  return data;
}

module.exports = async function handler(req, res) {
  const secret = entitlementSecret();

  if (req.method === 'GET') {
    const q = getQuery(req);
    /* Without a signing secret no token can be valid: answer honestly with 200 valid:false. */
    if (!secret) return json(res, 200, { ok: true, valid: false, reason: 'not_configured' });
    const info = verifyToken(String(q.token || q.t || ''), secret);
    if (!info) return json(res, 200, { ok: true, valid: false });
    if (q.template && String(q.template) !== info.t) return json(res, 200, { ok: true, valid: false, reason: 'template_mismatch' });
    return json(res, 200, { ok: true, valid: true, templateId: info.t, expiresAt: info.exp });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use GET or POST.');
  }

  const stripe = stripeConfig();
  if (!stripe || !secret) {
    return fail(res, 503, 'PAYMENTS_NOT_CONFIGURED', 'Payments are not configured on this server (STRIPE_SECRET_KEY and ENTITLEMENT_SECRET are required).');
  }
  let body;
  try { body = await readJson(req, 8 * 1024); }
  catch (e) { return readFail(res, e); }
  const sessionId = String(body.sessionId || '').trim();
  const templateId = String(body.templateId || '').trim();
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId) || !TEMPLATE_ID.test(templateId)) {
    return fail(res, 400, 'BAD_REQUEST', 'sessionId and templateId are required.');
  }
  try {
    const session = await verifyStripeSession(sessionId, stripe);
    const paid = session.payment_status === 'paid' || session.status === 'complete';
    const metaTemplate = (session.metadata && session.metadata.template) || session.client_reference_id || '';
    if (!paid || metaTemplate !== templateId) {
      return fail(res, 402, 'PAYMENT_NOT_COMPLETED', 'This payment is not completed for this template.');
    }
    const token = issueToken(templateId, sessionId, secret);
    return json(res, 200, { ok: true, token: token, templateId: templateId, expiresAt: Date.now() + TTL_MS });
  } catch (e) {
    return fail(res, e.status || 502, 'PAYMENT_VERIFY_FAILED', e.message || 'Could not verify this payment right now.');
  }
};
