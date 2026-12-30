'use strict';
const { json, publicHealth } = require('./_lib');

/* GET /api/health — reports which optional integrations are configured.
   Only public values (Supabase URL + anon key, which are designed to be public
   and protected by Row Level Security) are returned. AI, Stripe and signing
   secrets never leave the server. */
module.exports = async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Use GET.' });
  }
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30');
  const h = publicHealth();
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(h));
};
