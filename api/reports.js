'use strict';
const { fail, readFail, readJson, json, serviceConfig, supabaseRest, rateLimit, clientIp } = require('./_lib');

/* POST /api/reports — user reports about a listing (scam, fee request, expired, …).
   Never fetches any user-supplied URL server-side. Stores into `job_reports`
   with the service-role key (table has RLS enabled and no public policies).
   Without a configured database the endpoint honestly returns 503 — the UI
   then keeps the report locally and offers a mailto fallback. */

const REASONS = ['payment_request', 'fake_listing', 'misleading', 'expired', 'incorrect_details', 'other'];
const REASON_LABELS = {
  payment_request: 'Asks for a fee, deposit or payment',
  fake_listing: 'Fake or fraudulent listing',
  misleading: 'Misleading or impersonating employer',
  expired: 'Expired or already closed',
  incorrect_details: 'Incorrect job details',
  other: 'Other problem'
};
const MAX_DETAILS = 1200;

function sanitize(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function validUrl(u) {
  if (!u) return true;
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; } catch (e) { return false; }
}

module.exports = async function handler(req, res) {
  if (req.method && req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use POST to submit a report.');
  }
  let body;
  try { body = await readJson(req, 16 * 1024); }
  catch (e) { return readFail(res, e); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(res, 400, 'BAD_REQUEST', 'Send a JSON object.');

  const listingId = sanitize(body.listingId || body.id, 160);
  const listingUrl = sanitize(body.url, 1500);
  const reason = sanitize(body.reason, 40).toLowerCase();
  const details = sanitize(body.details || body.message, MAX_DETAILS);
  const title = sanitize(body.title || body.listingTitle, 200);
  const company = sanitize(body.company, 120);
  const source = sanitize(body.source, 60);
  const kind = body.kind === 'internship' ? 'internship' : 'job';
  const email = sanitize(body.email || body.reporterEmail, 200);

  if (!listingId && !listingUrl && !title) return fail(res, 400, 'BAD_REQUEST', 'Tell us which listing you are reporting (listing id, title or URL).');
  if (REASONS.indexOf(reason) < 0) return fail(res, 400, 'BAD_REQUEST', 'Choose a valid report reason.', { reasons: REASONS });
  if (reason === 'other' && details.length < 3) return fail(res, 400, 'BAD_REQUEST', 'Please describe the problem in a few words.');
  if (details.length > MAX_DETAILS) return fail(res, 400, 'BAD_REQUEST', 'Details are too long.');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return fail(res, 400, 'BAD_REQUEST', 'That email address looks invalid.');
  if (!validUrl(listingUrl)) return fail(res, 400, 'BAD_REQUEST', 'The listing URL is not a valid http(s) URL.');

  const rl = rateLimit('reports:' + clientIp(req), 6, 10 * 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return fail(res, 429, 'RATE_LIMITED', 'Too many reports from this connection. Please try again later.', { retryAfter: rl.retryAfter });
  }

  if (!serviceConfig()) {
    return fail(res, 503, 'DB_NOT_CONFIGURED', 'Report storage is not configured on this server. Your report was not sent. You can still save it locally or email the site owner.');
  }

  const row = {
    listing_kind: kind,
    listing_external_key: listingId,
    listing_title: title,
    company: company,
    listing_url: listingUrl,
    source: source,
    reason: reason,
    details: details,
    reporter_email: email || null,
    status: 'open'
  };
  try {
    await supabaseRest('job_reports', { method: 'POST', body: row, prefer: 'return=minimal', timeoutMs: 9000 });
  } catch (e) {
    return fail(res, 502, 'DB_ERROR', 'Could not save the report right now. Please try again later.');
  }
  return json(res, 200, {
    ok: true, recorded: true,
    message: 'Thank you. Your report was received and will be reviewed by an administrator.',
    reasonLabel: REASON_LABELS[reason]
  });
};

module.exports.REASONS = REASONS;
module.exports.REASON_LABELS = REASON_LABELS;
