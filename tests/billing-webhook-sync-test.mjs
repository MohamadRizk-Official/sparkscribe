// handleEvent() (server/billing/service.js), the paths that read Stripe and write the account: a subscription event stores the PAYING
// subscription with the plan its price maps to, a paid checkout records the introductory offer, two paid subscriptions for one
// customer are reduced to the oldest (the newer is canceled and refunded), and a subscription whose account is gone is stopped and
// its payment refunded. Stripe is a small local HTTP server (STRIPE_API_HOST); the database is a fetch stand-in recording each rpc.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL)/.test(k)) delete process.env[k];

const UID = '11111111-1111-4111-8111-111111111111';
const stripeCalls = [];
let stripe = () => ({ data: [] });
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const call = { method: req.method, path: url.pathname, q: Object.fromEntries(url.searchParams), form: Object.fromEntries(new URLSearchParams(raw)) };
    stripeCalls.push(call);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(stripe(call) ?? { data: [] }));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
process.env.STRIPE_API_HOST = `127.0.0.1:${server.address().port}`;
process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'a'.repeat(24);
process.env.BILLING_DB_SECRET = 'test-secret';
process.env.SUPABASE_URL = 'http://db.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
process.env.STRIPE_FLASH_PRICE_ID = 'price_flashmonth';
process.env.STRIPE_BOLT_PRICE_ID = 'price_boltmonth';

const plans = [
  { key: 'free', name: 'Free', tier: 0, price_cents: 0, monthly_seconds: 1800, billing_interval: null },
  { key: 'flash', name: 'Flash', tier: 1, price_cents: 599, monthly_seconds: 7200, billing_interval: 'month' },
  { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, monthly_seconds: 18000, billing_interval: 'month' },
];
let rpcCalls = [];
let rpcAnswer = (fn) => (fn === 'billing_event_begin' ? 'new' : fn === 'billing_apply_subscription' ? UID : null);
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  if (!u.pathname.includes('/rpc/')) return new Response(JSON.stringify(plans), { status: 200, headers: { 'content-type': 'application/json' } });
  const fn = u.pathname.split('/rpc/')[1];
  const args = JSON.parse(init.body || '{}');
  rpcCalls.push([fn, args]);
  const a = rpcAnswer(fn, args);
  if (a instanceof Error) return new Response(JSON.stringify({ message: a.message, code: 'P0001' }), { status: 400, headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify(a), { status: 200, headers: { 'content-type': 'application/json' } });
};
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const quiet = console.log, quietErr = console.error;
const handle = async (ev) => {
  rpcCalls = []; stripeCalls.length = 0;
  console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; console.error = () => {};
  try { return await S.handleEvent(ev); } finally { console.log = quiet; console.error = quietErr; }
};
const rpc = (fn) => rpcCalls.find((c) => c[0] === fn)?.[1];
const sub = (over = {}) => ({ id: 'sub_1', customer: 'cus_1', status: 'active', created: 1000, livemode: false, metadata: { supabase_user_id: UID },
  items: { data: [{ price: { id: 'price_boltmonth' }, current_period_start: 1_700_000_000, current_period_end: 1_702_592_000 }] }, ...over });
const ev = (type, object, extra = {}) => ({ id: 'evt_' + Math.random().toString(36).slice(2), type, livemode: false, data: { object }, ...extra });

// ---- a subscription event stores the subscription as Stripe reports it now
stripe = (c) => (c.path === '/v1/subscriptions/sub_1' ? sub() : { data: [sub()] });
let r = await handle(ev('customer.subscription.updated', { id: 'sub_1' }));
ok(r.status === 200 && r.body.received === true, 'a subscription update is acknowledged');
let a = rpc('billing_apply_subscription');
ok(a.p_plan === 'bolt' && a.p_price === 'price_boltmonth' && a.p_status === 'active' && a.p_customer === 'cus_1' && a.p_subscription === 'sub_1', 'the plan comes from the price Stripe reports, not from the event');
ok(a.p_meta_user === UID && a.p_livemode === false, 'the account named in the subscription\'s metadata is passed along, with the mode');
ok(a.p_period_start === new Date(1_700_000_000_000).toISOString() && a.p_period_end === new Date(1_702_592_000_000).toISOString(), 'the billing period is stored as timestamps');
ok(a.p_cancel_at_period_end === false && a.p_cancel_at === null && a.p_canceled_at === null, 'nothing scheduled to end');
ok(rpc('billing_event_finish').p_result === 'synced' && rpc('billing_event_finish').p_detail === 'bolt/active' && rpc('billing_event_finish').p_user === UID, 'the event is finished as synced, naming the plan and status');

// a cancellation scheduled in the portal
stripe = (c) => (c.path === '/v1/subscriptions/sub_1' ? sub({ cancel_at_period_end: true }) : { data: [sub({ cancel_at_period_end: true })] });
await handle(ev('customer.subscription.updated', { id: 'sub_1' }));
ok(rpc('billing_apply_subscription').p_cancel_at_period_end === true, 'a cancellation at the end of the period is recorded');

// a price this server does not know grants nothing
stripe = (c) => { const s = sub({ items: { data: [{ price: { id: 'price_mystery' } }] } }); return c.path === '/v1/subscriptions/sub_1' ? s : { data: [s] }; };
r = await handle(ev('customer.subscription.updated', { id: 'sub_1' }));
ok(rpc('billing_apply_subscription').p_plan === null && rpc('billing_event_finish').p_detail === 'unknown_price/active', 'an unknown price is stored as no plan and reported as unknown_price');

// the paying subscription wins over the one the event is about
const older = sub({ id: 'sub_old', created: 500, items: { data: [{ price: { id: 'price_flashmonth' } }] } });
const newer = sub({ id: 'sub_new', created: 2000 });
stripe = (c) => (c.path === '/v1/subscriptions/sub_new' ? newer : c.path === '/v1/subscriptions' ? { data: [newer, older] } : { data: [] });
await handle(ev('customer.subscription.deleted', { id: 'sub_new' }));
ok(rpc('billing_apply_subscription').p_subscription === 'sub_old' && rpc('billing_apply_subscription').p_plan === 'flash', 'an event about a second subscription still stores the oldest paying one');

// ---- invoices
stripe = (c) => (c.path === '/v1/subscriptions/sub_1' ? sub({ status: 'past_due' }) : { data: [sub({ status: 'past_due' })] });
r = await handle(ev('invoice.payment_failed', { id: 'in_1', parent: { subscription_details: { subscription: 'sub_1' } } }));
ok(rpc('billing_event_finish').p_result === 'payment_problem', 'a failed payment is recorded as a payment problem');
ok(rpc('billing_apply_subscription').p_status === 'past_due', '…and the subscription is stored with its past_due status');
r = await handle(ev('invoice.paid', { id: 'in_2', subscription: 'sub_1' }));
ok(rpc('billing_event_finish').p_result === 'synced', 'a paid invoice (older field layout) is synced');

// ---- a paid checkout with the introductory offer
stripe = (c) => (c.path === '/v1/subscriptions/sub_1' ? sub() : { data: [sub()] });
const checkout = { id: 'cs_1', mode: 'subscription', subscription: 'sub_1', customer: 'cus_1', client_reference_id: UID, payment_status: 'paid', metadata: { intro: '1', plan: 'flash' }, total_details: { amount_discount: 499 } };
rpcAnswer = (fn) => (fn === 'billing_event_begin' ? 'new' : fn === 'billing_link_customer' ? 'cus_1' : fn === 'billing_apply_subscription' ? UID : fn === 'billing_promo_redeem' ? 'redeemed' : null);
r = await handle(ev('checkout.session.completed', checkout));
ok(rpc('billing_link_customer').p_user === UID && rpc('billing_link_customer').p_customer === 'cus_1', 'the checkout links the customer to the account named on the session');
ok(rpc('billing_promo_redeem').p_promo === 'flash_intro' && rpc('billing_promo_redeem').p_session === 'cs_1', 'a paid, discounted checkout that carried the offer uses it up');
ok(/intro:redeemed/.test(rpc('billing_event_finish').p_detail), 'and says so in the event record');
r = await handle(ev('checkout.session.completed', { ...checkout, payment_status: 'unpaid' }));
ok(!rpc('billing_promo_redeem'), 'an unpaid (delayed payment) checkout does not use up the offer');
r = await handle(ev('checkout.session.completed', { ...checkout, total_details: { amount_discount: 0 } }));
ok(!rpc('billing_promo_redeem'), 'nor does a checkout where no discount was applied');
rpcAnswer = (fn) => (fn === 'billing_event_begin' ? 'new' : fn === 'billing_link_customer' ? 'cus_other' : null);
r = await handle(ev('checkout.session.completed', checkout));
ok(r.body.refused === 'customer_belongs_to_another_user' && !rpc('billing_apply_subscription'), 'a customer already linked to someone else is refused before anything is stored');

// ---- two paid subscriptions for one customer
rpcAnswer = (fn) => (fn === 'billing_event_begin' ? 'new' : fn === 'billing_link_customer' ? 'cus_1' : fn === 'billing_apply_subscription' ? UID : null);
const first = sub({ id: 'sub_a', created: 100 }), second = sub({ id: 'sub_b', created: 200 });
stripe = (c) => {
  if (c.path === '/v1/subscriptions/sub_b' && c.method === 'GET') return second;
  if (c.path === '/v1/subscriptions/sub_a' && c.method === 'GET') return first;
  if (c.path === '/v1/subscriptions') return { data: [second, first] };
  if (c.path === '/v1/invoices') return { data: [{ id: 'in_b', amount_paid: 999 }] };
  if (c.path === '/v1/invoice_payments') return { data: [{ status: 'paid', payment: { payment_intent: 'pi_b' } }] };
  return { id: 'ok', data: [] };
};
r = await handle(ev('checkout.session.completed', { ...checkout, subscription: 'sub_b', metadata: {} }));
ok(stripeCalls.some((c) => c.method === 'DELETE' && c.path === '/v1/subscriptions/sub_b'), 'the newer subscription is canceled');
ok(!stripeCalls.some((c) => c.method === 'DELETE' && c.path === '/v1/subscriptions/sub_a'), '…and the older one is kept');
const refund = stripeCalls.find((c) => c.path === '/v1/refunds');
ok(refund && refund.form.payment_intent === 'pi_b' && refund.form.reason === 'duplicate' && refund.form['metadata[sparkscribe_reason]'] === 'duplicate', 'what the duplicate was charged is refunded, marked as a duplicate');
ok(/dup:1/.test(rpc('billing_event_finish').p_detail), 'the event record says one duplicate was settled');

// ---- a subscription whose account no longer exists
stripe = (c) => {
  if (c.path === '/v1/subscriptions/sub_1' && c.method === 'GET') return sub({ status: 'active' });
  if (c.path === '/v1/invoices') return { data: [{ id: 'in_x', amount_paid: 599 }] };
  if (c.path === '/v1/invoice_payments') return { data: [{ status: 'paid', payment: { charge: 'ch_x' } }] };
  return { data: [] };
};
rpcAnswer = (fn) => (fn === 'billing_event_begin' ? 'new' : fn === 'billing_link_customer' ? new Error('unknown_user') : null);
r = await handle(ev('checkout.session.completed', checkout));
ok(r.status === 200 && r.body.refused === 'unknown_user:stopped', 'a checkout for a deleted account is refused with 200 and marked as stopped');
ok(stripeCalls.some((c) => c.method === 'DELETE' && c.path === '/v1/subscriptions/sub_1'), 'its subscription is canceled so nothing keeps charging');
ok(stripeCalls.find((c) => c.path === '/v1/refunds')?.form.charge === 'ch_x', 'a payment made after the account was gone is refunded');
ok(stripeCalls.find((c) => c.path === '/v1/refunds')?.form.reason === 'requested_by_customer', '…as a customer-requested refund');
stripe = (c) => (c.path === '/v1/subscriptions/sub_1' ? sub({ metadata: {} }) : { data: [] });
r = await handle(ev('checkout.session.completed', checkout));
ok(r.body.refused === 'unknown_user' && !stripeCalls.some((c) => c.method === 'DELETE'), 'a subscription this server did not create (no account in its metadata) is left alone');

// ---- a failure that is not a refusal is retried by Stripe
rpcAnswer = (fn) => (fn === 'billing_event_begin' ? 'new' : fn === 'billing_apply_subscription' ? new Error('connection reset') : null);
stripe = (c) => (c.path === '/v1/subscriptions/sub_1' ? sub() : { data: [sub()] });
r = await handle(ev('customer.subscription.updated', { id: 'sub_1' }));
ok(r.status === 500 && r.body.error === 'processing_failed', 'an unexpected failure answers 500 so Stripe sends the event again');
ok(rpc('billing_event_finish').p_result === 'error', '…and is recorded as an error');

server.close();
console.log(`\n${pass} checks passed`);
