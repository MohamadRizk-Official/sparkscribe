// POST /api/billing (api/billing.js): the checks that come before any billing work. Supabase Auth is a stand-in
// (global fetch answers /auth/v1/user and fails on anything else), so no Stripe or database call can happen.
import assert from 'node:assert/strict';
process.env.SUPABASE_URL = 'http://db.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'STRIPE_SECRET_KEY', 'VERCEL']) delete process.env[k];
const seen = [];
let userStatus = 200;
globalThis.fetch = async (url, init = {}) => {
  seen.push({ url: String(url), headers: new Headers(init.headers) });
  if (!String(url).includes('/auth/v1/user')) throw new Error('unexpected request: ' + url);
  return new Response(JSON.stringify(userStatus === 200 ? { id: 'u1', aud: 'authenticated', email: 'a@b.c' } : { message: 'bad jwt' }), { status: userStatus, headers: { 'content-type': 'application/json' } });
};
const logs = []; const origLog = console.log; console.log = (...a) => logs.push(a.join(' '));
const handler = (await import(new URL('../api/billing.js', import.meta.url).href)).default;

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); origLog('ok -', msg); pass++; };
async function call({ method = 'POST', auth = 'Bearer tok', body = {} } = {}) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(s) { this.body += s || ''; } };
  await handler({ method, headers: auth ? { authorization: auth, host: 'localhost:5173' } : { host: 'localhost:5173' }, body }, res);
  return { status: res.statusCode, json: JSON.parse(res.body) };
}

let r = await call({ method: 'GET' });
ok(r.status === 405 && r.json.error === 'method_not_allowed', 'only POST is served, and that is decided before sign-in');
ok(seen.length === 0, 'a refused method never asks Supabase anything');
r = await call({ auth: null, body: { action: 'status' } });
ok(r.status === 401 && r.json.error === 'unauthorized' && r.json.message === 'Sign in to continue.', 'no token: 401 "Sign in to continue."');
ok(seen.length === 0, 'and without a token Supabase is not asked');
r = await call({ auth: 'Basic abc', body: { action: 'status' } });
ok(r.status === 401, 'a non-Bearer header counts as no token');
userStatus = 401;
r = await call({ body: { action: 'status' } });
ok(r.status === 401 && /expired/.test(r.json.message), 'a token Supabase rejects reads "session has expired"');
userStatus = 200;
r = await call({ body: { action: 'explode' } });
ok(r.status === 400 && r.json.error === 'bad_request' && r.json.message === 'Unknown action.', 'an unknown action is 400');
r = await call({ body: {} });
ok(r.status === 400 && r.json.message === 'Unknown action.', 'a missing action is 400');
for (const confirm of [undefined, 'delete', 'yes', true]) {
  r = await call({ body: { action: 'delete_account', confirm } });
  ok(r.status === 400 && r.json.message === 'Type DELETE to confirm.', `deleting an account without the exact word DELETE is refused (${JSON.stringify(confirm)})`);
}
r = await call({ body: { action: 'checkout', plan: 'bolt' } });
ok(r.status >= 400 && r.json.error && !/sk_|price_/.test(JSON.stringify(r.json)), 'checkout with billing off fails with a plain error that exposes no key or price');
ok(seen.every((s) => s.url.includes('/auth/v1/user') && s.headers.get('authorization') === 'Bearer tok'), 'the only network use was verifying the caller\'s own token');
ok(!logs.join('\n').includes('tok'), 'the token never reaches the logs');
console.log = origLog;
console.log(`\n${pass} checks passed`);
