// deleteAccount() (server/billing/service.js) for an account that has a Stripe customer, against a local Stripe stand-in (STRIPE_API_HOST):
// every unfinished subscription is cancelled at once (no proration, idempotent) and synced before anything is deleted; finished ones are left alone;
// if the cancel or the sync fails nothing is deleted; if the account cannot be deleted afterwards the message says the subscription WAS cancelled;
// after a successful deletion the Stripe customer is removed too (a failure of that last step does not undo the deletion); a customer from the
// other mode is not touched. The database is a fetch stand-in plus a small client object.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL)/.test(k)) delete process.env[k];

const calls = [];
let subs = [], failCancel = false, failCustomerDelete = false;
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    calls.push({ method: req.method, path: url.pathname, form: { ...Object.fromEntries(url.searchParams), ...Object.fromEntries(new URLSearchParams(raw)) }, key: req.headers['idempotency-key'] });
    const m = /^\/v1\/subscriptions\/(sub_\w+)$/.exec(url.pathname);
    let status = 200, out = { id: 'ok', deleted: true };
    if (req.method === 'GET' && url.pathname === '/v1/subscriptions') out = { data: subs };
    else if (m && req.method === 'GET') out = subs.find((s) => s.id === m[1]);
    else if (m && req.method === 'DELETE') { if (failCancel) { status = 400; out = { error: { message: 'no' } }; } else out = { ...subs.find((s) => s.id === m[1]), status: 'canceled' }; }
    else if (/^\/v1\/customers\//.test(url.pathname) && req.method === 'DELETE' && failCustomerDelete) { status = 400; out = { error: { message: 'no' } }; }
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(out));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
Object.assign(process.env, { STRIPE_API_HOST: `127.0.0.1:${server.address().port}`, STRIPE_SECRET_KEY: 'sk_test_' + 'a'.repeat(24), BILLING_DB_SECRET: 'test-secret', SUPABASE_URL: 'http://db.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', STRIPE_BOLT_PRICE_ID: 'price_boltmonth' });
const plans = [{ key: 'free', name: 'Free', tier: 0, price_cents: 0, monthly_seconds: 1800, billing_interval: null }, { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, monthly_seconds: 18000, billing_interval: 'month' }];
const rpcCalls = [];
let applyFails = false;
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
  if (!u.pathname.includes('/rpc/')) return json(plans);
  const fn = u.pathname.split('/rpc/')[1];
  rpcCalls.push(fn);
  if (fn === 'billing_apply_subscription' && applyFails) return json({ message: 'db down', code: 'XX000' }, 500);
  return json(fn === 'billing_apply_subscription' ? 'u1' : null);
};
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const quiet = console.log;
const silent = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await fn(); } finally { console.log = quiet; } };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };
const sub = (id, status, created = 1) => ({ id, customer: 'cus_1', status, created, livemode: false, metadata: {}, items: { data: [{ price: { id: 'price_boltmonth' }, current_period_start: 1, current_period_end: 2 }] } });
const user = { id: '11111111-1111-4111-8111-111111111111' };
let row = { stripe_customer_id: 'cus_1', livemode: false };
let deleteResult = { data: { deleted: true }, error: null };
const sb = {
  rpc: async (name) => (name === 'account_deletion_check' ? { data: { reason: null }, error: null } : (rpcCalls.push(name), deleteResult)),
  from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: row }) }; return q; },
};
const reset = () => { calls.length = 0; rpcCalls.length = 0; failCancel = false; failCustomerDelete = false; applyFails = false; deleteResult = { data: { deleted: true }, error: null }; };
const cancelled = () => calls.filter((c) => c.method === 'DELETE' && c.path.startsWith('/v1/subscriptions/')).map((c) => c.path.split('/').pop());

// ---- the normal case: one active, one already ended
reset(); subs = [sub('sub_a', 'active'), sub('sub_b', 'canceled')];
let r = await silent(() => S.deleteAccount(sb, user));
ok(r.deleted === true, 'the account is deleted');
ok(cancelled().join() === 'sub_a', 'only the unfinished subscription is cancelled; one that already ended is left alone');
const cancel = calls.find((c) => c.method === 'DELETE' && c.path === '/v1/subscriptions/sub_a');
ok(cancel.form.prorate === 'false' && cancel.key === 'sparkscribe-delete-cancel-sub_a', 'it is cancelled at once, without proration, with an idempotency key');
ok(rpcCalls.includes('billing_apply_subscription'), 'the cancelled subscription is synced to the account');
ok(rpcCalls.indexOf('billing_apply_subscription') < rpcCalls.indexOf('delete_my_account'), 'all of that happens before the account is deleted');
ok(calls.some((c) => c.method === 'DELETE' && c.path === '/v1/customers/cus_1') && calls.findIndex((c) => c.path === '/v1/customers/cus_1') > calls.findIndex((c) => c.path === '/v1/subscriptions/sub_a'), 'then the Stripe customer is deleted, last');

// ---- incomplete and past_due count as unfinished too
reset(); subs = [sub('sub_c', 'incomplete'), sub('sub_d', 'past_due'), sub('sub_e', 'incomplete_expired')];
await silent(() => S.deleteAccount(sb, user));
ok(cancelled().sort().join() === 'sub_c,sub_d', 'incomplete and past_due subscriptions are cancelled; incomplete_expired is already over');

// ---- Stripe cannot cancel: nothing is deleted
reset(); subs = [sub('sub_a', 'active')]; failCancel = true;
let e = await fail(silent(() => S.deleteAccount(sb, user)));
ok(e && !rpcCalls.includes('delete_my_account'), 'if the subscription cannot be cancelled, the account is not deleted');
ok(!calls.some((c) => c.path === '/v1/customers/cus_1'), '…and the customer is kept');

// ---- the sync fails after the cancel
reset(); subs = [sub('sub_a', 'active')]; applyFails = true;
e = await fail(silent(() => S.deleteAccount(sb, user)));
ok(e?.status === 503 && e.code === 'deletion_failed' && /subscription was canceled, but the account couldn’t be deleted/.test(e.message), 'if syncing fails after the cancel, the message says the subscription WAS cancelled');
ok(!rpcCalls.includes('delete_my_account'), '…and the account is still there');

// ---- the account cannot be deleted afterwards
reset(); subs = [sub('sub_a', 'active')]; deleteResult = { data: null, error: { message: 'fk violation' } };
e = await fail(silent(() => S.deleteAccount(sb, user)));
ok(e?.code === 'deletion_failed' && /was canceled/.test(e.message) && !/fk violation/.test(e.message), 'a deletion that fails after a cancel says so, without the database\'s message');
ok(!calls.some((c) => c.path === '/v1/customers/cus_1'), 'and the customer is not deleted from Stripe');
reset(); subs = [sub('sub_b', 'canceled')]; deleteResult = { data: null, error: { message: 'x' } };
e = await fail(silent(() => S.deleteAccount(sb, user)));
ok(/nothing was removed/.test(e.message), 'with nothing cancelled, the failure says nothing was removed');

// ---- a failed customer delete does not undo the deletion
reset(); subs = []; failCustomerDelete = true;
r = await silent(() => S.deleteAccount(sb, user));
ok(r.deleted === true, 'if only the last step (deleting the Stripe customer) fails, the account is still reported deleted');

// ---- an account the database refused to delete (not deleted: true) keeps its customer
reset(); subs = []; deleteResult = { data: { deleted: false, reason: 'subscription' }, error: null };
r = await silent(() => S.deleteAccount(sb, user));
ok(r.deleted === false && r.reason === 'subscription' && !calls.some((c) => c.path === '/v1/customers/cus_1'), 'when the database answers "not deleted" the Stripe customer is kept');

// ---- a customer from the other mode is not touched
reset(); row = { stripe_customer_id: 'cus_live', livemode: true }; subs = [sub('sub_a', 'active')];
r = await silent(() => S.deleteAccount(sb, user));
ok(r.deleted === true && calls.length === 0, 'a live customer on a test-mode server is never read, cancelled or deleted');

server.close();
console.log(`\n${pass} checks passed`);
