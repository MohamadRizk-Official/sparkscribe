// handleEvent() (server/billing/service.js) for a subscription whose Stripe customer the database does not know (unknown_customer):
// the account named in the subscription's own metadata (written by this server at Checkout) is looked up; if it exists the customer is
// linked and the subscription stored ("relinked"); if that account does not exist, or the customer belongs to someone else, or the metadata
// is missing, the subscription is treated as an orphan (stopped, and refunded when it was just paid). Stripe is a local HTTP server
// (STRIPE_API_HOST); the database is a fetch stand-in that decides what each rpc answers.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL)/.test(k)) delete process.env[k];

const UID = '11111111-1111-4111-8111-111111111111';
const stripeCalls = [];
let stripeSub = null;
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    stripeCalls.push({ method: req.method, path: url.pathname, form: Object.fromEntries(new URLSearchParams(raw)) });
    let out = { data: [] };
    if (req.method === 'GET' && /^\/v1\/subscriptions\/sub_1$/.test(url.pathname)) out = stripeSub;
    else if (req.method === 'GET' && url.pathname === '/v1/subscriptions') out = { data: [stripeSub] };
    else if (req.method === 'DELETE') out = { id: 'sub_1', status: 'canceled' };
    else if (url.pathname === '/v1/invoices/in_1') out = { id: 'in_1', amount_paid: 599 }; // the one invoice that was just paid
    else if (url.pathname === '/v1/invoice_payments') out = { data: [{ status: 'paid', payment: { payment_intent: 'pi_1' } }] };
    else if (url.pathname === '/v1/refunds') out = { id: 're_1' };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(out));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
Object.assign(process.env, {
  STRIPE_API_HOST: `127.0.0.1:${server.address().port}`, STRIPE_SECRET_KEY: 'sk_test_' + 'a'.repeat(24), BILLING_DB_SECRET: 'test-secret',
  SUPABASE_URL: 'http://db.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', STRIPE_BOLT_PRICE_ID: 'price_boltmonth',
});
const plans = [{ key: 'free', name: 'Free', tier: 0, price_cents: 0, monthly_seconds: 1800, billing_interval: null }, { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, monthly_seconds: 18000, billing_interval: 'month' }];
let rpcCalls = [];
let answers = {};
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
  if (!u.pathname.includes('/rpc/')) return json(plans);
  const fn = u.pathname.split('/rpc/')[1];
  const args = JSON.parse(init.body || '{}');
  rpcCalls.push([fn, args]);
  const a = answers[fn];
  const v = typeof a === 'function' ? a(args) : a;
  if (v instanceof Error) return json({ message: v.message, code: 'P0001' }, 400);
  return json(v ?? null);
};
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const quiet = console.log, quietErr = console.error;
const sub = (over = {}) => ({ id: 'sub_1', customer: 'cus_unknown', status: 'active', created: 100, livemode: false, metadata: { supabase_user_id: UID },
  items: { data: [{ price: { id: 'price_boltmonth' }, current_period_start: 1_700_000_000, current_period_end: 1_702_592_000 }] }, ...over });
const handle = async (type, object) => {
  rpcCalls = []; stripeCalls.length = 0;
  console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; console.error = () => {};
  try { return await S.handleEvent({ id: 'evt_' + Math.random().toString(36).slice(2), type, livemode: false, data: { object } }); } finally { console.log = quiet; console.error = quietErr; }
};
const rpc = (fn) => rpcCalls.find((c) => c[0] === fn)?.[1];
const deleted = () => stripeCalls.some((c) => c.method === 'DELETE' && c.path === '/v1/subscriptions/sub_1');
// the first sync fails because no account has this customer; after a successful link it works
const base = () => ({ billing_event_begin: 'new', billing_apply_subscription: (() => { let n = 0; return () => (n++ === 0 ? new Error('unknown_customer: no account') : UID); })() });

// ---- the account named in the metadata exists: relinked
stripeSub = sub();
answers = { ...base(), billing_link_customer: 'cus_unknown' };
let r = await handle('customer.subscription.updated', { id: 'sub_1' });
ok(r.status === 200 && r.body.received === true && !r.body.refused, 'a subscription for an unknown customer is acknowledged, not refused, when its metadata names a real account');
ok(rpc('billing_link_customer').p_user === UID && rpc('billing_link_customer').p_customer === 'cus_unknown' && rpc('billing_link_customer').p_livemode === false, 'the customer is linked to the account named in the subscription\'s metadata');
const applies = rpcCalls.filter((c) => c[0] === 'billing_apply_subscription');
ok(applies.length === 2 && applies[1][1].p_plan === 'bolt' && applies[1][1].p_subscription === 'sub_1', 'after the link the subscription is synced again, with its plan');
ok(rpc('billing_event_finish').p_result === 'synced' && /^relinked bolt\/active$/.test(rpc('billing_event_finish').p_detail) && rpc('billing_event_finish').p_user === UID, 'the event is recorded as synced and relinked');
ok(!deleted(), 'nothing is cancelled');

// ---- the account does not exist (unknown_user while linking): an orphan
stripeSub = sub();
answers = { ...base(), billing_link_customer: new Error('unknown_user') };
r = await handle('customer.subscription.updated', { id: 'sub_1' });
ok(r.status === 200 && r.body.refused === 'unknown_customer:stopped', 'if the named account is gone, the event is refused as stopped (200: Stripe does not retry)');
ok(deleted(), 'and the orphan subscription is cancelled');
ok(!stripeCalls.some((c) => c.path === '/v1/refunds'), 'a plain subscription update refunds nothing');

// ---- the customer is already linked to someone else
stripeSub = sub();
answers = { ...base(), billing_link_customer: 'cus_belongs_to_another' };
r = await handle('customer.subscription.updated', { id: 'sub_1' });
ok(r.body.refused === 'unknown_customer:stopped' && deleted(), 'a customer linked to a different account is not taken over: the subscription is stopped');

// ---- metadata that does not name an account (not made by this server)
stripeSub = sub({ metadata: {} });
answers = { ...base(), billing_link_customer: 'cus_unknown' };
r = await handle('customer.subscription.updated', { id: 'sub_1' });
ok(r.body.refused === 'unknown_customer' && !deleted() && !rpc('billing_link_customer'), 'a subscription with no account in its metadata is only refused: nothing is linked and nothing of someone else\'s is cancelled');

// ---- a paid invoice for an orphan is refunded
stripeSub = sub();
answers = { ...base(), billing_link_customer: new Error('unknown_user') };
r = await handle('invoice.paid', { id: 'in_1', subscription: 'sub_1', customer: 'cus_unknown' });
ok(r.body.refused === 'unknown_customer:stopped' && deleted(), 'an invoice for such a subscription also stops it');
const refund = stripeCalls.find((c) => c.path === '/v1/refunds');
ok(refund?.form.payment_intent === 'pi_1' && refund.form.reason === 'requested_by_customer' && refund.form['metadata[sparkscribe_reason]'] === 'account_deleted', 'and the invoice that was just paid is refunded, marked as paid for a deleted account');

// ---- the database failing while relinking is retried, not refused
stripeSub = sub();
answers = { ...base(), billing_link_customer: new Error('connection reset') };
r = await handle('customer.subscription.updated', { id: 'sub_1' });
ok(r.status === 500 && r.body.error === 'processing_failed' && !deleted(), 'a database failure while relinking answers 500 so Stripe retries, and nothing is cancelled');
ok(rpc('billing_event_finish').p_result === 'error', 'and the event is recorded as an error');

server.close();
console.log(`\n${pass} checks passed`);
