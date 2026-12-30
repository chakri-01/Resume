#!/usr/bin/env node
'use strict';

/* ResumeHealth V2 local dev server (zero dependencies).
   - Serves the static site from the repository root.
   - Routes /api/<name> to api/<name>.js using the same (req, res) contract as Vercel.
   - Loads variables from .env (if present) into process.env without overriding existing values.
   Usage: node scripts/dev-server.js   (PORT defaults to 5500) */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = parseInt(process.env.PORT || '5500', 10);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pdf': 'application/pdf'
};

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eq = trimmed.indexOf('=');
    if (eq < 1) return;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!(key in process.env)) process.env[key] = val;
  });
}

loadEnv();

function safeJoin(base, target) {
  const p = path.resolve(base, target.replace(/^\/+/, ''));
  return p.startsWith(base) ? p : null;
}

const server = http.createServer((req, res) => {
  let parsed;
  let pathname;
  try {
    parsed = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(parsed.pathname || '/');
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }

  /* ---- API routes ---- */
  if (pathname.startsWith('/api/')) {
    const name = pathname.slice(5).replace(/\/+$/, '');
    if (!/^[a-z0-9-]+$/i.test(name)) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, code: 'NOT_FOUND', error: 'Unknown API route' }));
      return;
    }
    const file = path.join(ROOT, 'api', name + '.js');
    if (!fs.existsSync(file)) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, code: 'NOT_FOUND', error: 'Unknown API route' }));
      return;
    }
    const query = {};
    parsed.searchParams.forEach((value, key) => { query[key] = value; });
    req.query = query;
    try {
      /* Reload every api module (including _lib helpers) so edits need no restart. */
      const apiDir = path.join(ROOT, 'api');
      fs.readdirSync(apiDir).forEach(f => {
        if (f.endsWith('.js')) { try { delete require.cache[require.resolve(path.join(apiDir, f))]; } catch (e) { /* ignore */ } }
      });
      const handler = require(file);
      Promise.resolve(handler(req, res)).catch(err => {
        console.error('[api:' + name + ']', err);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, code: 'SERVER_ERROR', error: 'Unexpected server error' }));
        } else if (!res.writableEnded) {
          res.end();
        }
      });
    } catch (err) {
      console.error('[api:' + name + ']', err);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, code: 'SERVER_ERROR', error: 'Unexpected server error' }));
    }
    return;
  }

  /* ---- Static files ---- */
  if (pathname === '/') pathname = '/index.html';
  if (pathname.split('/').some(seg => seg.startsWith('.') || seg === 'node_modules' || seg === 'api' || seg === 'scripts' || seg === 'supabase')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  let file = safeJoin(ROOT, pathname);
  if (file && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><meta charset="utf-8"><title>Not found</title><p>404 — Not found. <a href="/">Go home</a></p>');
    return;
  }
  const ext = path.extname(file).toLowerCase();
  const stat = fs.statSync(file);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, () => {
  console.log('ResumeHealth V2 dev server → http://localhost:' + PORT);
  console.log('API routes: /api/' + ['health', 'ai', 'jobs', 'reports', 'sync', 'admin', 'portfolio', 'checkout', 'entitlement'].join(', /api/'));
});
