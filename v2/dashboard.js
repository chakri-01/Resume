/* ResumeHealth V2 — auth + workspace data layer + progress helpers.
   Uses Supabase (Auth + REST) when /api/health reports it is configured, and a
   clearly-labelled local browser workspace (localStorage) otherwise. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};

  const AUTH_USERS_KEY = 'auth:users';
  const AUTH_SESSION_KEY = 'auth:session';
  const AUTH_REMOTE_KEY = 'auth:remote';
  const DB_KEY = 'db:items';

  function b64(bytes) { let s = ''; const a = new Uint8Array(bytes); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function validEmail(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(e || '').trim()); }
  function cryptoAvailable() { return Boolean(window.crypto && window.crypto.subtle && window.crypto.getRandomValues); }
  function randomSalt() { const a = new Uint8Array(16); crypto.getRandomValues(a); return b64(a); }
  async function hashPassword(password, saltB64) {
    const enc = new TextEncoder();
    if (cryptoAvailable()) {
      try {
        const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
        const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
        const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: 120000, hash: 'SHA-256' }, key, 256);
        return 'pbkdf2$' + b64(bits);
      } catch (e) { /* fall through */ }
    }
    /* Fallback only for non-secure contexts where WebCrypto is unavailable */
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    const s = saltB64 + '|' + password;
    for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0; h2 = Math.imul(h2 + s.charCodeAt(i), 2246822519) >>> 0; }
    return 'weak$' + h1.toString(16) + h2.toString(16);
  }

  /* =====================================================================
     AUTH
     ===================================================================== */
  let health = null;
  let remote = null;       /* { url, anon } when Supabase is configured */
  let current = null;      /* public user { id, email, fullName } */
  let authMode = 'local';  /* 'supabase' | 'local' */
  let initPromise = null;

  function remoteHeaders(token) {
    return { 'apikey': remote.anon, 'Authorization': 'Bearer ' + (token || remote.anon), 'Content-Type': 'application/json' };
  }
  function readRemote() { return RH2.store.get(AUTH_REMOTE_KEY, null); }
  function publicUser(u, meta) {
    const m = meta || {};
    return { id: u.id, email: u.email || '', fullName: m.fullName || m.full_name || (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.fullName)) || '' };
  }
  function setRemoteSession(data) {
    if (!data || !data.access_token) return null;
    const sess = { access_token: data.access_token, refresh_token: data.refresh_token || '', expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (data.expires_in || 3600)), user: data.user || null };
    RH2.store.set(AUTH_REMOTE_KEY, sess);
    current = publicUser(sess.user || {}, sess.user && sess.user.user_metadata);
    return current;
  }
  async function refreshRemote() {
    const s = readRemote();
    if (!s || !s.refresh_token) return false;
    try {
      const r = await fetch(remote.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: remoteHeaders(), body: JSON.stringify({ refresh_token: s.refresh_token }) });
      const data = await r.json().catch(() => null);
      if (!r.ok || !data || !data.access_token) return false;
      setRemoteSession(data);
      return true;
    } catch (e) { return false; }
  }
  async function remoteFetch(path, opts) {
    const o = opts || {};
    let s = readRemote();
    if (!s) return { ok: false, status: 401, data: { error: 'Not signed in.' } };
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 20000) await refreshRemote();
    s = readRemote();
    async function call() {
      const headers = Object.assign(remoteHeaders(s.access_token), o.headers || {});
      return fetch(remote.url + path, { method: o.method || 'GET', headers: headers, body: o.body ? JSON.stringify(o.body) : undefined });
    }
    let r;
    try { r = await call(); } catch (e) { return { ok: false, status: 0, data: { error: 'Network error — could not reach the cloud workspace.' } }; }
    if (r.status === 401) {
      const refreshed = await refreshRemote();
      if (refreshed) { s = readRemote(); try { r = await call(); } catch (e) { /* handled below */ } }
    }
    let data = null;
    try { data = await r.json(); } catch (e) { data = null; }
    return { ok: r.ok, status: r.status, data: data };
  }

  async function initAuth() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try { health = await RH2.health(true); } catch (e) { health = null; }
      if (health && health.supabase && health.supabase.configured) {
        remote = { url: health.supabase.url, anon: health.supabase.anonKey };
        authMode = 'supabase';
        const s = readRemote();
        if (s && s.user) {
          if (s.expires_at && s.expires_at * 1000 < Date.now() + 20000) { const ok = await refreshRemote(); if (!ok) { RH2.store.remove(AUTH_REMOTE_KEY); current = null; } }
          else current = publicUser(s.user, s.user.user_metadata);
          if (current) {
            /* verify token quietly */
            const r = await remoteFetch('/auth/v1/user');
            if (r.ok && r.data) { current = publicUser(r.data, r.data.user_metadata); const cs = readRemote(); if (cs) { cs.user = r.data; RH2.store.set(AUTH_REMOTE_KEY, cs); } }
            else if (r.status === 401) { RH2.store.remove(AUTH_REMOTE_KEY); current = null; }
          }
        }
      } else {
        authMode = 'local';
        remote = null;
        const session = RH2.store.get(AUTH_SESSION_KEY, null);
        if (session && session.userId) {
          const user = RH2.store.get(AUTH_USERS_KEY, []).filter(u => u.id === session.userId)[0];
          if (user) current = { id: user.id, email: user.email, fullName: user.fullName || '' };
        }
      }
      return { mode: authMode, user: current };
    })();
    return initPromise;
  }

  const auth = {
    ready() { return initAuth(); },
    get mode() { return authMode; },
    isRemote() { return authMode === 'supabase' && Boolean(remote); },
    isCloud() { return auth.isRemote(); },
    currentUser() { return current; },
    providerLabel() { return authMode === 'supabase' ? 'Supabase cloud account' : 'Local browser account'; },

    async signUp(email, password, fullName) {
      await auth.ready();
      email = String(email || '').trim().toLowerCase();
      fullName = String(fullName || '').trim();
      if (!validEmail(email)) return { ok: false, error: 'Enter a valid email address.' };
      if (String(password || '').length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
      if (auth.isRemote()) {
        let r, data;
        try {
          r = await fetch(remote.url + '/auth/v1/signup', { method: 'POST', headers: remoteHeaders(), body: JSON.stringify({ email: email, password: password, options: { data: { full_name: fullName } } }) });
          data = await r.json().catch(() => null);
        } catch (e) { return { ok: false, error: 'Network error — could not reach the sign-up service.' }; }
        if (!r.ok) return { ok: false, error: (data && (data.msg || data.error_description || data.message || data.error)) || 'Could not create the account.' };
        if (data && data.access_token) {
          setRemoteSession(data);
          RH2.emit('auth', current);
          return { ok: true, user: current, needsConfirm: false };
        }
        return { ok: true, needsConfirm: true, message: 'Account created. Check your inbox to confirm your email, then sign in.' };
      }
      const users = RH2.store.get(AUTH_USERS_KEY, []);
      if (users.some(u => u.email === email)) return { ok: false, error: 'An account with this email already exists. Sign in instead.' };
      if (!cryptoAvailable()) return { ok: false, error: 'This browser cannot create a secure local account. Use HTTPS or enable another sign-in method.' };
      const salt = randomSalt();
      const hash = await hashPassword(password, salt);
      const user = { id: 'local-' + RH2.uid('u').slice(2), email: email, fullName: fullName, salt: salt, hash: hash, createdAt: Date.now() };
      users.push(user); RH2.store.set(AUTH_USERS_KEY, users);
      RH2.store.set(AUTH_SESSION_KEY, { userId: user.id, at: Date.now() });
      current = { id: user.id, email: user.email, fullName: user.fullName };
      RH2.emit('auth', current);
      return { ok: true, user: current };
    },

    async signIn(email, password) {
      await auth.ready();
      email = String(email || '').trim().toLowerCase();
      if (!validEmail(email) || !password) return { ok: false, error: 'Enter your email and password.' };
      if (auth.isRemote()) {
        let r, data;
        try {
          r = await fetch(remote.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: remoteHeaders(), body: JSON.stringify({ email: email, password: password }) });
          data = await r.json().catch(() => null);
        } catch (e) { return { ok: false, error: 'Network error — could not reach the sign-in service.' }; }
        if (!r.ok || !data || !data.access_token) return { ok: false, error: (data && (data.error_description || data.msg || data.error)) || 'Incorrect email or password.' };
        setRemoteSession(data);
        RH2.emit('auth', current);
        return { ok: true, user: current };
      }
      const user = RH2.store.get(AUTH_USERS_KEY, []).filter(u => u.email === email)[0];
      if (!user) return { ok: false, error: 'No local account found for that email. Create one first.' };
      if (String(user.hash || '').indexOf('weak$') === 0) return { ok: false, error: 'This account was created without secure hashing and cannot be used. Create a new local account over HTTPS.' };
      const hash = await hashPassword(password, user.salt);
      if (hash !== user.hash) return { ok: false, error: 'Incorrect email or password.' };
      RH2.store.set(AUTH_SESSION_KEY, { userId: user.id, at: Date.now() });
      current = { id: user.id, email: user.email, fullName: user.fullName || '' };
      RH2.emit('auth', current);
      return { ok: true, user: current };
    },

    async signOut() {
      if (auth.isRemote()) {
        const s = readRemote();
        if (s && s.access_token) { try { await fetch(remote.url + '/auth/v1/logout', { method: 'POST', headers: remoteHeaders(s.access_token) }); } catch (e) { /* ignore */ } }
        RH2.store.remove(AUTH_REMOTE_KEY);
      } else {
        RH2.store.remove(AUTH_SESSION_KEY);
      }
      current = null;
      RH2.emit('auth', null);
      return { ok: true };
    },

    async updateProfile(fields) {
      const u = current; if (!u) return { ok: false, error: 'Not signed in.' };
      if ((fields.fullName != null)) { u.fullName = String(fields.fullName).trim().slice(0, 80); }
      if (auth.isRemote()) {
        const cs = readRemote(); if (cs && cs.user) { cs.user.user_metadata = Object.assign({}, cs.user.user_metadata || {}, { full_name: u.fullName }); RH2.store.set(AUTH_REMOTE_KEY, cs); }
        RH2.emit('auth', current);
        return { ok: true, user: u };
      }
      const users = RH2.store.get(AUTH_USERS_KEY, []);
      const idx = users.findIndex(x => x.id === u.id);
      if (idx >= 0) { users[idx].fullName = u.fullName; RH2.store.set(AUTH_USERS_KEY, users); }
      RH2.emit('auth', current);
      return { ok: true, user: u };
    }
  };
  RH2.auth = auth;
  RH2.on('auth', () => { /* listeners can re-render */ });

  /* =====================================================================
     WORKSPACE DB (unified list/save/remove)
     ===================================================================== */
  async function dbList(kind) {
    await auth.ready();
    const u = current;
    if (!u) return { ok: false, error: 'Not signed in.', items: [] };
    if (auth.isRemote()) {
      const r = await remoteFetch('/rest/v1/workspace_items?user_id=eq.' + encodeURIComponent(u.id) + '&kind=eq.' + encodeURIComponent(kind) + '&select=*&order=updated_at.desc&limit=200');
      if (!r.ok) return { ok: false, error: (r.data && (r.data.message || r.data.error || r.data.hint)) || 'Could not load your cloud workspace.', items: [] };
      return { ok: true, items: (Array.isArray(r.data) ? r.data : []).map(x => ({ id: x.id, kind: x.kind, title: x.title, data: x.data || {}, created_at: x.created_at, updated_at: x.updated_at })) };
    }
    const all = RH2.store.get(DB_KEY, []);
    const items = all.filter(x => x.user_id === u.id && x.kind === kind).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    return { ok: true, items: items.map(x => ({ id: x.id, kind: x.kind, title: x.title, data: x.data || {}, created_at: x.created_at, updated_at: x.updated_at })) };
  }
  async function dbSave(kind, item) {
    await auth.ready();
    const u = current;
    if (!u) return { ok: false, error: 'Sign in to save to your workspace.' };
    const it = item || {};
    const title = String(it.title || '').slice(0, 140);
    const data = it.data && typeof it.data === 'object' ? it.data : {};
    if (auth.isRemote()) {
      if (it.id) {
        const r = await remoteFetch('/rest/v1/workspace_items?id=eq.' + encodeURIComponent(it.id) + '&user_id=eq.' + encodeURIComponent(u.id), { method: 'PATCH', body: { title: title, data: data }, headers: { 'Prefer': 'return=representation' } });
        if (!r.ok) return { ok: false, error: (r.data && (r.data.message || r.data.error)) || 'Could not save to the cloud workspace.' };
        const row = Array.isArray(r.data) ? r.data[0] : r.data;
        return { ok: true, item: row ? { id: row.id, kind: row.kind, title: row.title, data: row.data, created_at: row.created_at, updated_at: row.updated_at } : it };
      }
      const r = await remoteFetch('/rest/v1/workspace_items', { method: 'POST', body: { user_id: u.id, kind: kind, title: title, data: data }, headers: { 'Prefer': 'return=representation' } });
      if (!r.ok) return { ok: false, error: (r.data && (r.data.message || r.data.error)) || 'Could not save to the cloud workspace.' };
      const row = Array.isArray(r.data) ? r.data[0] : r.data;
      return { ok: true, item: row ? { id: row.id, kind: row.kind, title: row.title, data: row.data, created_at: row.created_at, updated_at: row.updated_at } : { kind: kind, title: title, data: data } };
    }
    const all = RH2.store.get(DB_KEY, []);
    const now = new Date().toISOString();
    if (it.id) {
      const idx = all.findIndex(x => x.id === it.id && x.user_id === u.id);
      if (idx < 0) return { ok: false, error: 'That item no longer exists.' };
      all[idx].title = title; all[idx].data = data; all[idx].updated_at = now;
      RH2.store.set(DB_KEY, all);
      return { ok: true, item: all[idx] };
    }
    const row = { id: RH2.uid('it'), user_id: u.id, kind: kind, title: title, data: data, created_at: now, updated_at: now };
    all.push(row);
    if (!RH2.store.set(DB_KEY, all)) return { ok: false, error: 'Browser storage is full or unavailable. Remove some saved items and try again.' };
    return { ok: true, item: row };
  }
  async function dbRemove(kind, id) {
    await auth.ready();
    const u = current;
    if (!u) return { ok: false, error: 'Not signed in.' };
    if (auth.isRemote()) {
      const r = await remoteFetch('/rest/v1/workspace_items?id=eq.' + encodeURIComponent(id) + '&user_id=eq.' + encodeURIComponent(u.id), { method: 'DELETE' });
      return r.ok ? { ok: true } : { ok: false, error: (r.data && (r.data.message || r.data.error)) || 'Could not delete that item.' };
    }
    const all = RH2.store.get(DB_KEY, []);
    const next = all.filter(x => !(x.id === id && x.user_id === u.id));
    if (next.length === all.length) return { ok: false, error: 'That item no longer exists.' };
    RH2.store.set(DB_KEY, next);
    return { ok: true };
  }
  async function dbGet(kind) {
    const res = await dbList(kind);
    return res.ok && res.items.length ? res.items[0] : null;
  }
  RH2.db = { list: dbList, save: dbSave, remove: dbRemove, get: dbGet };

  /* =====================================================================
     PROGRESS HELPERS (used by interview + skill-gap tools)
     ===================================================================== */
  async function upsertKind(kind, title, updater) {
    const u = auth.currentUser();
    if (!u) return { ok: false, error: 'auth' };
    const res = await dbList(kind);
    if (!res.ok) return res;
    const existing = res.items[0] || null;
    const next = updater(existing ? existing.data : null);
    return dbSave(kind, { id: existing ? existing.id : undefined, title: title, data: next });
  }
  const progress = {
    async recordInterview(entry) {
      const e = entry || {};
      return upsertKind('interview', e.roleName || 'Interview practice', data => {
        const d = Object.assign({ sessions: [] }, data || {});
        d.roleId = e.roleId || d.roleId || '';
        d.roleName = e.roleName || d.roleName || '';
        d.sessions = (d.sessions || []).concat([{ at: Date.now(), question: String(e.question || '').slice(0, 240), track: e.track || '', topic: e.topic || '', score: e.score || 0, level: e.level || '' }]).slice(-80);
        return d;
      });
    },
    async recordSkill(roleId, roleName, completed, matchPercent, adjustedPercent) {
      return upsertKind('skill_progress', roleName + ' roadmap', data => {
        const d = Object.assign({ completed: [] }, data || {});
        d.roleId = roleId; d.roleName = roleName; d.completed = completed || []; d.matchPercent = matchPercent || 0; d.adjustedPercent = adjustedPercent || 0;
        return d;
      });
    }
  };
  RH2.progress = progress;
})();
