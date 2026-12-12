// Keeping display preferences on the account (src/lib/prefs.js setMascotPref / setThemePref with accounts switched on):
// a signed-in change is saved to the account's metadata, a value the account already has is not sent again, a signed-out
// visitor or sync:false stays local, and a failing account update never loses the local choice.
// Supabase is "configured" with a made-up address; fetch is the auth-server stand-in that records every request.
import assert from 'node:assert/strict';
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    const env = '({NEXT_PUBLIC_SUPABASE_URL:"http://db.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"})';
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, env) };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));
globalThis.indexedDB = undefined;
const stored = new Map();
globalThis.localStorage = new Proxy({}, {
  get(_, k) { if (k === 'getItem') return (key) => stored.get(key) ?? null; if (k === 'setItem') return (key, v) => stored.set(key, String(v)); if (k === 'removeItem') return (key) => stored.delete(key); return undefined; },
  ownKeys() { return [...stored.keys()]; },
  getOwnPropertyDescriptor(_, k) { return stored.has(k) ? { enumerable: true, configurable: true, value: stored.get(k) } : undefined; },
});
globalThis.window = new EventTarget();
globalThis.document = { documentElement: { dataset: {} } };

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
const jwt = () => `${b64({ alg: 'HS256' })}.${b64({ sub: 'u1', aud: 'authenticated', exp: now() + 3600, amr: [{ method: 'password' }] })}.sig`;
let meta = {};
let failUpdates = false;
const updates = [];
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  if (u.pathname === '/auth/v1/user' && init.method === 'PUT') {
    if (failUpdates) return new Response(JSON.stringify({ message: 'down' }), { status: 500, headers: { 'content-type': 'application/json' } });
    const body = JSON.parse(init.body);
    updates.push(body.data);
    meta = { ...meta, ...body.data };
  }
  if (u.pathname === '/auth/v1/user') return new Response(JSON.stringify({ id: 'u1', aud: 'authenticated', email: 'a@example.com', app_metadata: {}, user_metadata: meta, created_at: '2026-01-01T00:00:00Z' }), { status: 200, headers: { 'content-type': 'application/json' } });
  return new Response(null, { status: 204 });
};
const P = await import(new URL('../src/lib/prefs.js', import.meta.url).href);
const { supabase } = await import(new URL('../src/lib/supabase.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// ---- signed out: local only
await P.setMascotPref('quiet');
ok(P.getMascotPref() === 'quiet' && updates.length === 0, 'signed out, a mascot choice is kept in this browser and nothing is sent');

// ---- signed in
const { error } = await supabase.auth.setSession({ access_token: jwt(), refresh_token: 'r' });
ok(!error, 'a stand-in signed-in session is in place');
await P.setMascotPref('off');
ok(updates.length === 1 && updates[0].sparkscribe_mascot === 'off', 'signed in, a mascot choice is also saved to the account');
await P.setMascotPref('off');
ok(updates.length === 1, 'choosing the value the account already has sends nothing');
await P.setThemePref('light');
ok(updates.length === 2 && updates[1].sparkscribe_theme === 'light', 'signed in, an appearance choice is saved to the account under its own key');
ok(P.getThemePref() === 'light' && document.documentElement.dataset.theme === 'light', 'and it is applied on this page');

// ---- the choices that stay local
await P.setMascotPref('on', { sync: false });
ok(P.getMascotPref() === 'on' && updates.length === 2, 'sync: false saves locally and leaves the account alone');
await P.setMascotPref('loud');
ok(P.getMascotPref() === 'on' && updates.length === 2, 'an unknown mode is never sent to the account');

// ---- the account update fails: the local choice still stands
failUpdates = true;
let threw = false;
try { await P.setMascotPref('quiet'); } catch { threw = true; }
ok(!threw && P.getMascotPref() === 'quiet', 'a failing account update does not throw and the local choice is kept');
console.log(`${pass} checks passed`);
process.exit(0);
