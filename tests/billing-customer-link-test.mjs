// The Stripe customer behind a checkout (server/billing/service.js, createCheckout -> ensureCustomer) and what is tidied before a new one is
// opened. One customer per account: an existing link in the same mode is reused; a test-mode server never replaces a live customer link; a new
// customer is created with an idempotency key and the account in its metadata; if a concurrent request linked a different customer first, the
// extra one is deleted and the linked one is used. Older open Checkout pages are expired and a never-paid (incomplete) subscription is cancelled.
// Stripe is a small local HTTP server (STRIPE_API_HOST); the database is a stand-in.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL)/.test(k)) delete process.env[k];

const calls = [];
let subs = [], openSessions = [];
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    calls.push({ method: req.method, path: url.pathname, form: Object.fromEntries(new URLSearchParams(raw)), key: req.headers['idempotency-key'] });
    let out = { id: 'ok', deleted: true };
    if (req.method === 'POST' && url.pathname === '/v1/customers') out = { id: 'cus_created' };
    else if (req.method === 'GET' && url.pathname === '/v1/subscriptions') out = { data: subs };
    else if (req.method === 'GET' && url.pathname === '/v1/checkout/sessions') out = { data: openSessions };
    else if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') out = { id: 'cs_new', url: 'https://checkout.test/cs_new' };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(out));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
Object.assign(process.env, {
  STRIPE_API_HOST: `127.0.0.1:${server.address().port}`, STRIPE_SECRET_KEY: 'sk_test_' + 'a'.repeat(24), BILLING_PAYMENTS_ENABLED: '1', BILLING_DB_SECRET: 'test-secret',
  SUPABASE_URL: 'http://db.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', STRIPE_FLASH_PRICE_ID: 'price_flashmonth',
});
const plans = [{ key: 'flash', name: 'Flash', tier: 1, price_cents: 599, monthly_seconds: 7200, billing_interval: 'month', intro_price_cents: null }];
let linkAnswer = 'cus_created';
const rpcCalls = [];
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  const json = (b) => new Response(JSON.stringify(b), { status: 200, headers: { 'content-type': 'application/json' } });
  if (u.pathname.includes('/rpc/')) { rpcCalls.push([u.pathname.split('/rpc/')[1], JSON.parse(init.body || '{}')]); return json(linkAnswer); }
  return json(plans);
};
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const quiet = console.log;
const silent = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await fn(); } finally { console.log = quiet; } };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };
let row = null;
const sb = { rpc: async () => ({ data: { introEligible: false, enforced: true }, error: null }), from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: row }) }; return q; } };
const user = { id: '11111111-1111-4111-8111-111111111111', email: 'a@example.com' };
const reset = () => { calls.length = 0; rpcCalls.length = 0; subs = []; openSessions = []; };
const sessionForm = () => calls.filter((c) => c.method === 'POST' && c.path === '/v1/checkout/sessions').at(-1)?.form;

// ---- an existing link in this mode is reused
reset(); row = { stripe_customer_id: 'cus_existing', livemode: false };
await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test'));
ok(!calls.some((c) => c.path === '/v1/customers' && c.method === 'POST') && sessionForm().customer === 'cus_existing', 'an account that already has a customer in this mode gets no second one');
ok(!rpcCalls.some((c) => c[0] === 'billing_link_customer'), '…and nothing is linked again');

// ---- a live customer is never replaced by a test-mode server
reset(); row = { stripe_customer_id: 'cus_live', livemode: true };
let e = await fail(silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test')));
ok(e?.status === 409 && e.code === 'live_account', 'a test-mode server refuses an account that has real billing (409 live_account)');
ok(calls.length === 0 && rpcCalls.length === 0, '…before Stripe or the database is touched');

// ---- a new customer
reset(); row = null; linkAnswer = 'cus_created';
await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test'));
const made = calls.find((c) => c.path === '/v1/customers' && c.method === 'POST');
ok(made.form.email === 'a@example.com' && made.form['metadata[supabase_user_id]'] === user.id && made.form['metadata[sparkscribe_scope]'] === 'app', 'a new customer carries the account\'s email and the account id and scope in its metadata');
ok(made.key === `sparkscribe-customer-${user.id}-test`, 'it is created with an idempotency key per account and mode, so a double click makes one customer');
const link = rpcCalls.find((c) => c[0] === 'billing_link_customer')[1];
ok(link.p_user === user.id && link.p_customer === 'cus_created' && link.p_livemode === false && link.p_secret === 'test-secret', 'it is linked to the account through the database, in test mode');
ok(!calls.some((c) => c.method === 'DELETE' && c.path.startsWith('/v1/customers')) && sessionForm().customer === 'cus_created', 'the Checkout session is for the new customer');
reset();
await silent(() => S.createCheckout(sb, { id: user.id, email: null }, 'flash', 'https://app.test'));
ok(!('email' in calls.find((c) => c.path === '/v1/customers' && c.method === 'POST').form), 'an account with no email creates the customer without one');

// ---- a concurrent request linked a different customer first
reset(); linkAnswer = 'cus_other_request';
await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test'));
ok(calls.some((c) => c.method === 'DELETE' && c.path === '/v1/customers/cus_created'), 'the extra customer this request made is deleted');
ok(sessionForm().customer === 'cus_other_request', 'and Checkout goes on with the customer that was linked first');
linkAnswer = 'cus_created';

// ---- tidying before a new checkout
reset(); row = { stripe_customer_id: 'cus_existing', livemode: false };
openSessions = [{ id: 'cs_old1' }, { id: 'cs_old2' }];
subs = [{ id: 'sub_inc', status: 'incomplete', items: { data: [{ id: 'si', price: { id: 'price_flashmonth' } }] } }];
await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test'));
ok(['cs_old1', 'cs_old2'].every((id) => calls.some((c) => c.method === 'POST' && c.path === `/v1/checkout/sessions/${id}/expire`)), 'Checkout pages the customer left open are expired first');
ok(calls.some((c) => c.method === 'DELETE' && c.path === '/v1/subscriptions/sub_inc'), 'a subscription that never completed payment is cancelled rather than stacked');
const order = calls.map((c) => `${c.method} ${c.path}`);
ok(order.indexOf('POST /v1/checkout/sessions/cs_old1/expire') < order.indexOf('POST /v1/checkout/sessions'), 'all of that happens before the new session is created');
ok(sessionForm().customer === 'cus_existing', 'the new session is for the same customer');

server.close();
console.log(`\n${pass} checks passed`);
