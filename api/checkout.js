'use strict';
const { fail, readFail, readJson, originOf, stripeConfig } = require('./_lib');

/* POST /api/checkout — creates a Stripe Checkout session for a premium template.
   Only active when STRIPE_SECRET_KEY is configured. The price is defined on the
   server (PREMIUM_PRICE_CENTS / PREMIUM_CURRENCY); the client cannot set it. */

const TEMPLATE_ID = /^[a-z0-9-]{3,40}$/;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }
  /* Validate input first so malformed requests are always 400, then check setup. */
  let body;
  try { body = await readJson(req, 8 * 1024); }
  catch (e) { return readFail(res, e); }
  const templateId = String(body.templateId || '').trim();
  if (!TEMPLATE_ID.test(templateId)) return fail(res, 400, 'BAD_REQUEST', 'A valid templateId is required.');

  const stripe = stripeConfig();
  if (!stripe) {
    return fail(res, 503, 'PAYMENTS_NOT_CONFIGURED', 'Payments are not configured on this server. Premium templates can be previewed, but unlocking requires STRIPE_SECRET_KEY (and ENTITLEMENT_SECRET) to be set.', {
      setup: 'See .env.example → Stripe setup in README.'
    });
  }
  const title = String(body.title || 'Premium Template').replace(/[<>]/g, '').slice(0, 80);
  const origin = originOf(req);
  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('success_url', origin + '/?checkout=success&session_id={CHECKOUT_SESSION_ID}&template=' + encodeURIComponent(templateId) + '#/templates');
  params.set('cancel_url', origin + '/?checkout=cancelled&template=' + encodeURIComponent(templateId) + '#/templates');
  params.set('line_items[0][quantity]', '1');
  params.set('line_items[0][price_data][currency]', stripe.currency);
  params.set('line_items[0][price_data][unit_amount]', String(stripe.priceCents));
  params.set('line_items[0][price_data][product_data][name]', stripe.productName + ': ' + title);
  params.set('metadata[template]', templateId);
  params.set('client_reference_id', templateId);
  if (body.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(body.email))) params.set('customer_email', String(body.email));

  try {
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + stripe.key,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': 'rh-' + templateId + '-' + Date.now().toString(36)
      },
      body: params.toString(),
      signal: AbortSignal.timeout(12000)
    });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data || !data.url) {
      const msg = (data && data.error && data.error.message) || ('Stripe returned HTTP ' + r.status);
      return fail(res, 502, 'PAYMENT_PROVIDER_ERROR', msg);
    }
    return (require('./_lib').json)(res, 200, { ok: true, url: data.url, id: data.id, priceCents: stripe.priceCents, currency: stripe.currency });
  } catch (e) {
    return fail(res, 502, 'PAYMENT_PROVIDER_ERROR', 'Could not reach the payment provider right now.');
  }
};
