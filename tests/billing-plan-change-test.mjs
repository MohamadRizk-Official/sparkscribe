// Existing subscribers in server/billing/service.js: createCheckout never starts a second subscription (same plan is refused, a different
// plan goes through the Customer Portal's confirm screen), createPortal opens the portal for the customer linked to this mode, and
// scheduledChange reads a downgrade the customer scheduled. Stripe is a small local HTTP server (STRIPE_API_HOST); the database is a stand-in.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL)/.test(k)) delete process.env[k];

const calls = [];
let routes = {};
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    calls.push({ method: req.method, path: url.pathname, form: Object.fromEntries(new URLSearchParams(raw)) });
    const out = routes[`${req.method} ${url.pathname}`] ?? { data: [] };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(typeof out === 'function' ? out() : out));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
process.env.STRIPE_API_HOST = `127.0.0.1:${server.address().port}`;
process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'a'.repeat(24);
process.env.BILLING_PAYMENTS_ENABLED = '1';
process.env.SUPABASE_URL = 'http://db.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
process.env.STRIPE_FLASH_PRICE_ID = 'price_flashmonth';
process.env.STRIPE_BOLT_PRICE_ID = 'price_boltmonth';

const plans = [
  { key: 'free', name: 'Free', tier: 0, price_cents: 0, monthly_seconds: 1800, billing_interval: null },
  { key: 'flash', name: 'Flash', tier: 1, price_cents: 599, monthly_seconds: 7200, billing_interval: 'month' },
  { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, monthly_seconds: 18000, billing_interval: 'month' },
];
globalThis.fetch = async () => new Response(JSON.stringify(plans), { status: 200, headers: { 'content-type': 'application/json' } });
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const quiet = console.log;
const silent = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await fn(); } finally { console.log = quiet; } };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };
let row = { stripe_customer_id: 'cus_1', livemode: false, stripe_subscription_id: 'sub_1' };
const sb = { from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: row }) }; return q; } };
const user = { id: '11111111-1111-4111-8111-111111111111', email: 'a@example.com' };
const paid = (price) => ({ data: [{ id: 'sub_1', status: 'active', items: { data: [{ id: 'si_1', price: { id: price } }] } }] });

// ---- createCheckout while already paying
routes = { 'GET /v1/subscriptions': paid('price_flashmonth') };
let e = await fail(silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test')));
ok(e?.status === 409 && e.code === 'already_on_plan' && /already on Flash/.test(e.message), 'choosing the plan you already pay for is refused');
ok(!calls.some((c) => c.path === '/v1/checkout/sessions'), 'no Checkout session is created for an existing subscriber');

e = await fail(silent(() => S.createCheckout(sb, user, 'bolt', 'https://app.test')));
ok(e?.status === 503 && e.code === 'billing_not_configured', 'a plan change needs SparkScribe\'s own portal configuration; without it nothing is created');
ok(!calls.some((c) => c.method === 'POST'), 'and nothing at all was written to Stripe');

process.env.STRIPE_PORTAL_CONFIGURATION_ID = 'bpc_123';
routes['POST /v1/billing_portal/sessions'] = { url: 'https://portal.test/s1' };
calls.length = 0;
const r = await silent(() => S.createCheckout(sb, user, 'bolt', 'https://app.test'));
ok(r.kind === 'change' && r.url === 'https://portal.test/s1', 'a different plan opens the portal\'s confirm screen instead of a second subscription');
const f = calls.find((c) => c.path === '/v1/billing_portal/sessions').form;
ok(f.customer === 'cus_1' && f.configuration === 'bpc_123' && f.return_url === 'https://app.test/account', 'for this customer, with the configured portal, returning to the account page');
ok(f['flow_data[type]'] === 'subscription_update_confirm' && f['flow_data[subscription_update_confirm][subscription]'] === 'sub_1', 'the flow is a subscription update for the current subscription');
ok(f['flow_data[subscription_update_confirm][items][0][price]'] === 'price_boltmonth' && f['flow_data[subscription_update_confirm][items][0][id]'] === 'si_1', 'the new price is the server\'s Bolt price, replacing the existing item');
ok(f['flow_data[after_completion][redirect][return_url]'] === 'https://app.test/account?changed=1', 'after the change the customer lands on the account page with changed=1');
ok(!calls.some((c) => c.path === '/v1/subscriptions' && c.method === 'POST'), 'no subscription is created');

// ---- createPortal
calls.length = 0;
const p = await silent(() => S.createPortal(sb, user, 'https://app.test'));
ok(p.url === 'https://portal.test/s1' && calls.at(-1).form.customer === 'cus_1' && calls.at(-1).form.return_url === 'https://app.test/account', 'the portal opens for the customer linked to the account');
ok(!('flow_data[type]' in calls.at(-1).form), 'a plain portal visit has no preset flow');
row = { stripe_customer_id: 'cus_live', livemode: true };
e = await fail(S.createPortal(sb, user, 'https://app.test'));
ok(e?.status === 404 && e.code === 'no_billing_account', 'a customer from the other mode (live, on a test server) is not shown: no billing account');
row = null;
e = await fail(S.createPortal(sb, user, 'https://app.test'));
ok(e?.status === 404 && e.code === 'no_billing_account', 'an account with no customer yet has nothing to manage');

// ---- scheduledChange
row = { stripe_subscription_id: 'sub_1', livemode: false, stripe_price_id: 'price_boltmonth' };
const later = Math.floor(Date.now() / 1000) + 86400 * 10;
routes['GET /v1/subscriptions/sub_1'] = { id: 'sub_1', status: 'active', schedule: 'sched_1', items: { data: [{ price: { id: 'price_boltmonth' } }] } };
routes['GET /v1/subscription_schedules/sched_1'] = { phases: [
  { start_date: 100, items: [{ price: 'price_boltmonth' }] },
  { start_date: later, items: [{ price: 'price_flashmonth' }] },
] };
let c = await S.scheduledChange(sb, user);
ok(c?.plan === 'flash' && c.planName === 'Flash' && c.at === new Date(later * 1000).toISOString(), 'a downgrade scheduled for the next renewal is reported with its plan name and start time');
routes['GET /v1/subscription_schedules/sched_1'] = { phases: [{ start_date: 100, items: [{ price: 'price_boltmonth' }] }, { start_date: later, items: [{ price: 'price_boltmonth' }] }] };
ok((await S.scheduledChange(sb, user)) === null, 'a later phase on the same price is not a change');
routes['GET /v1/subscription_schedules/sched_1'] = { phases: [{ start_date: later, items: [{ price: 'price_unknown' }] }] };
ok((await S.scheduledChange(sb, user)) === null, 'a later phase on a price the server does not know is not reported');
routes['GET /v1/subscriptions/sub_1'] = { id: 'sub_1', status: 'active', items: { data: [{ price: { id: 'price_boltmonth' } }] } };
ok((await S.scheduledChange(sb, user)) === null, 'a subscription with no schedule has no scheduled change');
routes['GET /v1/subscriptions/sub_1'] = { id: 'sub_1', status: 'canceled', schedule: 'sched_1', items: { data: [{ price: { id: 'price_boltmonth' } }] } };
ok((await S.scheduledChange(sb, user)) === null, 'a canceled subscription has none either');
row = { stripe_subscription_id: 'sub_1', livemode: true };
ok((await S.scheduledChange(sb, user)) === null, 'a subscription from the other mode is ignored');

server.close();
console.log(`\n${pass} checks passed`);
