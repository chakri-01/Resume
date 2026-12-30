'use strict';
const crypto = require('crypto');
const { json, fail, readFail, readJson, getQuery, supabaseConfig, env } = require('./_lib');

/* /api/portfolio — stores and serves public portfolio pages when Supabase is configured.
   POST { data }            -> { ok, slug, url }
   GET  ?s=slug             -> { ok, data }
   Without Supabase the frontend falls back to self-contained links that carry
   the portfolio data in the URL (portfolio.html#d=...), which need no server. */

const MAX_BYTES = 200 * 1024;

function makeSlug() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(9);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function validSlug(s) { return typeof s === 'string' && /^[a-z0-9]{6,24}$/.test(s); }

function sbHeaders(sb, extra) {
  return Object.assign({
    'apikey': sb.anon,
    'Authorization': 'Bearer ' + sb.anon,
    'Content-Type': 'application/json'
  }, extra || {});
}

module.exports = async function handler(req, res) {
  const sb = supabaseConfig();

  if (req.method === 'GET') {
    const q = getQuery(req);
    const slug = String(q.s || '').trim();
    if (!validSlug(slug)) return fail(res, 400, 'BAD_REQUEST', 'A valid portfolio id is required.');
    if (!sb) return fail(res, 503, 'DB_NOT_CONFIGURED', 'Cloud portfolios are not configured on this server. Use the self-contained share link instead.');
    try {
      const r = await fetch(sb.url + '/rest/v1/portfolios?slug=eq.' + encodeURIComponent(slug) + '&select=slug,data,updated_at', {
        headers: sbHeaders(sb), signal: AbortSignal.timeout(8000)
      });
      if (!r.ok) return fail(res, 502, 'DB_ERROR', 'Could not load this portfolio right now.');
      const rows = await r.json();
      if (!Array.isArray(rows) || !rows.length) return fail(res, 404, 'NOT_FOUND', 'This portfolio does not exist (or was removed).');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
      return json(res, 200, { ok: true, slug: rows[0].slug, data: rows[0].data, updatedAt: rows[0].updated_at });
    } catch (e) {
      return fail(res, 502, 'DB_ERROR', 'Could not load this portfolio right now.');
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use GET or POST.');
  }

  let body;
  try { body = await readJson(req, MAX_BYTES + 4096); }
  catch (e) { return readFail(res, e); }
  const data = body && body.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail(res, 400, 'BAD_REQUEST', 'Portfolio data is required.');
  let serialized;
  try { serialized = JSON.stringify(data); } catch (e) { return fail(res, 400, 'BAD_REQUEST', 'Portfolio data is not valid JSON.'); }
  if (serialized.length > MAX_BYTES) return fail(res, 413, 'PAYLOAD_TOO_LARGE', 'Portfolio data is too large to publish.');

  if (!sb) return fail(res, 503, 'DB_NOT_CONFIGURED', 'Cloud portfolios are not configured on this server. Use the self-contained share link instead.');

  const slug = makeSlug();
  try {
    const r = await fetch(sb.url + '/rest/v1/portfolios', {
      method: 'POST',
      headers: sbHeaders(sb, { 'Prefer': 'return=minimal' }),
      body: JSON.stringify({ slug: slug, user_id: body.userId && /^[0-9a-f-]{36}$/i.test(body.userId) ? body.userId : null, data: data }),
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) {
      const text = await r.text().catch(() => '');
      const missingTable = /relation .*portfolios.* does not exist|42P01/i.test(text);
      return fail(res, 502, missingTable ? 'DB_SCHEMA_MISSING' : 'DB_ERROR', missingTable ? 'The portfolios table is missing. Run supabase/schema.sql in your Supabase project.' : 'Could not publish the portfolio right now.');
    }
    return json(res, 200, { ok: true, slug: slug, url: '/portfolio.html?s=' + slug, publicBase: env('PUBLIC_SITE_URL') || '' });
  } catch (e) {
    return fail(res, 502, 'DB_ERROR', 'Could not publish the portfolio right now.');
  }
};
