// Billing database helpers (server/billing/config.js): billingDb refuses to run without its secret, sends the
// secret with every call and turns database errors into Errors with dbCode; userClient forwards the user's
// token and origin; billingLog writes one JSON line. Global fetch is a stand-in: nothing leaves the process.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
for (const k of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'BILLING_DB_SECRET']) delete process.env[k];

const seen = [];
let reply = { status: 200, body: 'null' };
globalThis.fetch = async (url, init = {}) => {
  seen.push({ url: String(url), init, headers: new Headers(init.headers), body: init.body ? JSON.parse(init.body) : null });
  return new Response(reply.body, { status: reply.status, headers: { 'content-type': 'application/json' } });
};
const C = await import('../server/billing/config.js');

// ---- billingDb: not configured
const refused = (fn) => { try { fn(); return null; } catch (e) { return e; } };
let e = refused(() => C.billingDb());
ok(e instanceof C.BillingError && e.status === 503 && e.code === 'billing_not_configured', 'no secret and no database: 503 billing_not_configured');
process.env.BILLING_DB_SECRET = 's3cret';
e = refused(() => C.billingDb());
ok(e?.code === 'billing_not_configured', 'a secret without a database URL is still not configured');
process.env.SUPABASE_URL = 'https://example-project.supabase.co';
e = refused(() => C.billingDb());
ok(e?.code === 'billing_not_configured', 'a database URL without a key is still not configured');
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';

// ---- billingDb: configured
reply = { status: 200, body: JSON.stringify({ applied: true }) };
const db = C.billingDb();
const out = await db.call('billing_link_customer', { p_user: 'u1' });
ok(JSON.stringify(out) === '{"applied":true}', 'call returns the function result');
const req = seen.at(-1);
ok(req.url === 'https://example-project.supabase.co/rest/v1/rpc/billing_link_customer', 'it calls the named database function over RPC');
ok(req.body.p_secret === 's3cret' && req.body.p_user === 'u1', 'the secret is added to the arguments');
ok(req.headers.get('apikey') === 'sb_publishable_test', 'the publishable key identifies the project');

reply = { status: 400, body: JSON.stringify({ code: 'P0001', message: 'bad secret', details: null, hint: null }) };
let err = null;
try { await db.call('billing_event_start', {}); } catch (x) { err = x; }
ok(err instanceof Error && err.message === 'bad secret' && err.dbCode === 'P0001', 'a database error becomes an Error with its message and dbCode');

// the NEXT_PUBLIC_ names win over the plain ones
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://public-name.supabase.co';
reply = { status: 200, body: '1' };
await C.billingDb().call('x', {});
ok(seen.at(-1).url.startsWith('https://public-name.supabase.co/'), 'NEXT_PUBLIC_SUPABASE_URL takes priority over SUPABASE_URL');

// ---- userClient
const uc = C.userClient('tok123', 'https://preview.example.com');
reply = { status: 200, body: '[]' };
await uc.from('billing_plans').select('key');
const r = seen.at(-1);
ok(r.headers.get('authorization') === 'Bearer tok123', "queries carry the user's own token");
ok(r.headers.get('origin') === 'https://preview.example.com', 'the origin is forwarded when given');
await C.userClient('tok456').from('billing_plans').select('key');
ok(!seen.at(-1).headers.has('origin'), 'no origin header when none is given');
ok(seen.at(-1).headers.get('authorization') === 'Bearer tok456', 'each client has its own token');

// ---- billingLog
const logged = [];
const orig = console.log;
console.log = (s) => logged.push(s);
C.billingLog('checkout_started', { plan: 'flash' });
C.billingLog('bare');
console.log = orig;
ok(logged[0] === '[billing] {"event":"checkout_started","plan":"flash"}', 'billingLog writes one tagged JSON line');
ok(logged[1] === '[billing] {"event":"bare"}', 'fields are optional');

console.log(`\n${pass} checks passed`);
