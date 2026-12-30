'use strict';

/* ResumeHealth V2 — listing verification engine (server-side, no dependencies).
   Every listing gets a transparent verification object:
     { status: 'VERIFIED' | 'PENDING' | 'REJECTED', checks: [{id,label,passed,detail}], reasons, checkedAt }
   VERIFIED = every configured check passed.
   PENDING  = not enough information / a non-fraud check could not be confirmed.
   REJECTED = a fraud indicator or a hard rule failed (fees, deposits, guaranteed
              placement, suspicious salary promises, unofficial recruiter contact,
              dangerous or impersonating links).
   Verification is a best-effort automated signal — it can never guarantee that a
   listing is fraud-free, and the UI says so. */

const { hostMatches } = require('./_sources');

const SHORTENER_HOSTS = [
  'bit.ly', 'tinyurl.com', 'goo.gl', 't.co', 'ow.ly', 'is.gd', 'buff.ly', 'rb.gy', 'cutt.ly',
  'shorturl.at', 'tiny.cc', 'rebrand.ly', 's.id', 'lnkd.in', 'bit.do', 'adf.ly', 'shorte.st',
  't.me', 'telegram.me', 'wa.me', 'chat.whatsapp.com', 'whatsapp.com', 'telegram.org',
  'linktr.ee', 'linkin.bio', 'rb.gy', 'clck.ru', 'v.gd', 'soo.gd', 'bl.ink'
];

const SUSPICIOUS_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.top', '.click', '.work', '.loan', '.buzz', '.rest', '.cam'];

/* Phrases like "no fees", "without any charges", "free of cost" are common in
   legitimate postings and must not trigger the fee detector. */
const SAFE_NEGATIONS = /\b(?:no|not|never|without|zero|free\s+of|free\s+from)\s+(?:any\s+)?(?:registration\s+|joining\s+|application\s+|security\s+|training\s+|placement\s+|hidden\s+|extra\s+)?(?:fees?|charges?|payments?|deposits?|costs?|money)\b/gi;

const FRAUD_RULES = [
  {
    id: 'no_fee_request', label: 'No payment, fee or deposit requested', fraud: true,
    patterns: [
      /\b(?:registration|joining|security|refundable|processing|training|placement|onboarding|verification|document|interview|offer|slot)\s+(?:fee|fees|charge|charges|deposit|amount|money)\b/i,
      /\b(?:registration|joining|security)\s+(?:fee|fees|charge|charges|deposit)\b/i,
      /\b(?:pay|payment|deposit|transfer|remit|send)\b[^.\n]{0,45}\b(?:in\s+advance|upfront|up\s+front|to\s+confirm|for\s+(?:registration|joining|training|placement|interview|offer|kit|slot|id\s+card|document))\b/i,
      /\b(?:security|refundable)\s+deposit\b/i,
      /\bfee\s+(?:is\s+)?(?:required|mandatory|applicable)\b/i
    ]
  },
  {
    id: 'no_guaranteed_placement', label: 'No guaranteed-placement claims', fraud: true,
    patterns: [
      /\b(?:guaranteed|assured|100%)\s+(?:job|placement|salary|income|hiring|selection|interview)\b/i,
      /\bguaranteed\s+(?:job\s+)?placement\b/i,
      /\bjob\s+guarantee\b/i
    ]
  },
  {
    id: 'plausible_salary', label: 'No suspicious salary promises', fraud: true,
    patterns: [
      /\b(?:earn|income|salary|payout|payouts|make)\b[^.\n]{0,35}\b(?:per\s+day|daily|\/\s*day|a\s+day|per\s+week|weekly|\/\s*week)\b/i,
      /\b(?:daily|weekly)\s+(?:payout|payouts|income|earnings|payment|payments)\b/i,
      /(?:₹|rs\.?\s*|inr\s*|\$\s*)\s?\d[\d,]{2,}\s*(?:\/|per\s+)(?:day|week)\b/i,
      /\b(?:no\s+experience|no\s+interview|no\s+skills?)\s+(?:needed|required|necessary)?[^.\n]{0,45}\b(?:earn|income|salary|₹|\$|rs\.?)\b/i,
      /\b(?:invest|investment)\s+(?:a\s+small|just|only|₹|rs\.?|inr|\$)[^.\n]{0,35}\b(?:earn|return|profit|income)\b/i
    ]
  },
  {
    id: 'recruiter_identity', label: 'No unofficial messenger-only recruiter contact', fraud: true,
    patterns: [
      /\b(?:contact|message|dm|reach|chat|join|send|ping|reply|apply|call|whatsapp)\b[^.\n]{0,45}\b(?:on\s+|via\s+|at\s+|to\s+)?(?:whatsapp|telegram)\b/i,
      /\b(?:whatsapp|telegram)\b[^.\n]{0,40}(?:\+?\d[\d\s\-()]{7,}|wa\.me|t\.me|chat\.whatsapp)/i,
      /(?:wa\.me\/|t\.me\/|chat\.whatsapp\.com\/)/i
    ]
  }
];

/* Credit-card / OTP harvesting is never part of a job application. */
const EXTRA_FRAUD_RULES = [
  {
    id: 'no_financial_data_request', label: 'No bank, card or OTP details requested', fraud: true,
    patterns: [
      /\b(?:otp|one[- ]time password|upi\s+pin|atm\s+pin|cvv|net\s+banking|bank\s+account\s+(?:number|details)|credit\s+card\s+(?:number|details)|debit\s+card\s+number)\b/i
    ]
  }
];

function stripNegations(text) {
  return String(text || '').replace(SAFE_NEGATIONS, ' [ok] ');
}

function cleanText(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }

function isIpLiteral(host) {
  const h = String(host || '').replace(/^\[|\]$/g, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return true;
  if (h.indexOf(':') >= 0 && /^[0-9a-f:]+$/i.test(h)) return true;
  return false;
}

function isPrivateOrLocalHost(host) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.lan') || h.endsWith('.home')) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return true; /* any raw IP is not an acceptable employer domain */
  }
  if (isIpLiteral(h)) return true;
  return false;
}

/* Inspect an apply/official URL. Never fetches anything. */
function inspectUrl(raw) {
  const value = String(raw == null ? '' : raw).trim();
  if (!value) return { ok: false, dangerous: false, host: '', url: '', reason: 'Apply link is missing' };
  if (value.length > 1500) return { ok: false, dangerous: false, host: '', url: '', reason: 'Apply link is too long' };
  let u;
  try { u = new URL(value); }
  catch (e) { return { ok: false, dangerous: false, host: '', url: '', reason: 'Apply link is not a valid URL' }; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, dangerous: true, host: '', url: '', reason: 'Apply link uses an unsupported protocol' };
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (u.username || u.password) return { ok: false, dangerous: true, host: host, url: '', reason: 'Apply link embeds login credentials' };
  if (isPrivateOrLocalHost(host)) return { ok: false, dangerous: true, host: host, url: '', reason: 'Apply link points to a private or numeric host' };
  const short = SHORTENER_HOSTS.some(s => host === s || host.endsWith('.' + s));
  if (short) return { ok: false, dangerous: true, host: host, url: '', reason: 'Apply link goes through a redirect shortener or messenger' };
  if (SUSPICIOUS_TLDS.some(t => host.endsWith(t))) return { ok: false, dangerous: true, host: host, url: '', reason: 'Apply link uses a domain associated with scams (' + host + ')' };
  if (!host.includes('.')) return { ok: false, dangerous: true, host: host, url: '', reason: 'Apply link host is not a public domain' };
  if (u.protocol !== 'https:') return { ok: false, dangerous: false, host: host, url: u.toString(), reason: 'Apply link is not HTTPS' };
  return { ok: true, dangerous: false, host: host, url: u.toString(), reason: 'HTTPS link on ' + host };
}

function parseDeadline(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  let t = Date.parse(s);
  if (isNaN(t)) return null;
  /* A date-only deadline is valid through the end of that day (UTC). */
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) t += 24 * 60 * 60 * 1000 - 1;
  return t;
}

function isExpired(job, now) {
  const t = parseDeadline(job && job.deadline);
  return t != null && t < (now || Date.now());
}

function shortDetail(rule, match) {
  const m = String(match || '').replace(/\s+/g, ' ').trim();
  return m.length > 90 ? m.slice(0, 87) + '…' : m;
}

/* Verify one normalized listing.
   ctx = {
     now: number,
     allowedDomains: string[] | null,   // when set, apply URL host MUST match (official-source listings)
     linkStatus: { ok, status, error } | null,
     sourceKey, sourceName
   } */
function verifyListing(job, ctx) {
  const c = ctx || {};
  const now = c.now || Date.now();
  const checks = [];
  const add = (id, label, passed, detail, extra) => {
    checks.push(Object.assign({ id: id, label: label, passed: Boolean(passed), detail: String(detail || '') }, extra || {}));
  };

  const title = cleanText(job.title);
  const company = cleanText(job.company);
  const url = String(job.url || '').trim();
  const text = [job.title, job.company, job.description, job.salary, job.location, job.eligibility].map(v => String(v == null ? '' : v)).join('\n');
  const scan = stripNegations(text);

  /* 1. Employer identity */
  const suspiciousCompany = /\b(?:whatsapp|telegram|unknown|n\/?a|none|test)\b/i.test(company);
  add('employer_identity', 'Employer is named', Boolean(company) && company.length >= 2 && !suspiciousCompany && Boolean(title),
    company ? ('Listing names ' + company) : 'No employer name was provided', { required: true });

  /* 2. Apply URL present */
  const link = inspectUrl(url);
  add('original_apply_url', 'Original apply link present', Boolean(url) && Boolean(link.host), link.host ? ('Apply link points to ' + link.host) : link.reason, { required: true });

  /* 3. Apply URL safety */
  add('safe_url', 'Apply link is safe', link.ok && link.dangerous === false && link.reason.indexOf('not HTTPS') < 0, link.reason,
    { required: true, fraud: link.dangerous });

  /* 4. Source domain allowlist (official listings) or recognised feed */
  if (Array.isArray(c.allowedDomains) && c.allowedDomains.length) {
    const match = Boolean(link.host) && hostMatches(link.host, c.allowedDomains);
    add('source_domain', 'Listed on the employer’s official domain', match,
      match ? (link.host + ' matches the official source') : ('Apply domain ' + (link.host || '(none)') + ' does not match the official source domains'),
      { required: true, fraud: true });
  } else {
    const s = String(job.source || c.sourceKey || '').toLowerCase();
    add('source_domain', 'Listed by a recognised job feed', ['remotive', 'arbeitnow', 'jobicy'].indexOf(s) >= 0,
      s ? ('Feed: ' + (job.sourceName || s)) : 'Unknown source', { required: true, fraud: false });
  }

  /* 5. Link reachability when a probe was made (portal/sync) */
  if (c.linkStatus) {
    add('link_status', 'Apply link responds', c.linkStatus.ok === true,
      c.linkStatus.ok ? ('Link responded with HTTP ' + (c.linkStatus.status || 200)) : ('Link check failed' + (c.linkStatus.error ? ': ' + c.linkStatus.error : c.linkStatus.status ? ' (HTTP ' + c.linkStatus.status + ')' : '')),
      { required: true, fraud: false });
  }

  /* 6. Fraud rules */
  FRAUD_RULES.concat(EXTRA_FRAUD_RULES).forEach(rule => {
    let hit = '';
    for (const re of rule.patterns) {
      const m = scan.match(re);
      if (m) { hit = m[0]; break; }
    }
    add(rule.id, rule.label, !hit,
      hit ? ('Found “' + shortDetail(rule.label, hit) + '” in the listing text') : 'No such request or claim found in the listing text',
      { required: true, fraud: rule.fraud });
  });

  /* 7. Deadline */
  const dl = parseDeadline(job.deadline);
  const expired = dl != null && dl < now;
  add('deadline', 'Application deadline has not passed', !expired,
    dl == null ? 'No deadline published' : (expired ? 'Deadline passed on ' + new Date(dl).toISOString().slice(0, 10) : 'Deadline ' + new Date(dl).toISOString().slice(0, 10)),
    { required: true, fraud: false });

  /* 8. Informational */
  const descLen = cleanText(job.description).length;
  add('description', 'Role details available', descLen >= 40, descLen >= 40 ? 'Description provided' : 'Limited role details in the source feed', { fraud: false });

  const fraudFails = checks.filter(x => !x.passed && x.fraud);
  const requiredFails = checks.filter(x => x.required && !x.passed);
  let status = 'VERIFIED';
  if (fraudFails.length) status = 'REJECTED';
  else if (requiredFails.length) status = 'PENDING';

  const reasons = (fraudFails.length ? fraudFails : requiredFails).map(x => x.detail).slice(0, 6);
  return {
    status: status,
    checks: checks,
    reasons: reasons,
    checkedAt: new Date(now).toISOString(),
    expired: expired,
    disclaimer: 'Automated checks only — verification is a signal, not a guarantee that a listing is fraud-free. Always apply on the official employer or government website and never pay a fee.'
  };
}

module.exports = {
  verifyListing, inspectUrl, isExpired, parseDeadline, stripNegations,
  FRAUD_RULES, EXTRA_FRAUD_RULES, SHORTENER_HOSTS, SUSPICIOUS_TLDS
};
