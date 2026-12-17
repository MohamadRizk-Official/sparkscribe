// Checkout options and wording (billing/service.js createCheckout): Terms tick-box, automatic tax, expiring open pages and renewal text.
// Stripe is a small local HTTP server (STRIPE_API_HOST, honoured only off Vercel); the database is a fetch stand-in.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL)/.test(k)) delete process.env[k];

const stripeCalls = [];
let openSessions = [];
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    stripeCalls.push({ method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), form: Object.fromEntries(new URLSearchParams(raw)) });
    let out = { data: [] };
    if (req.method === 'POST' && url.pathname === '/v1/customers') out = { id: 'cus_new' };
    if (req.method === 'GET' && url.pathname === '/v1/checkout/sessions') out = { data: openSessions };
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') out = { id: 'cs_new', url: 'https://checkout.test/cs_new' };
    if (req.method === 'POST' && /\/expire$/.test(url.pathname)) out = { id: url.pathname.split('/')[3], status: 'expired' };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(out));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
process.env.STRIPE_API_HOST = `127.0.0.1:${server.address().port}`;
process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'a'.repeat(24);
process.env.BILLING_PAYMENTS_ENABLED = '1';
process.env.BILLING_DB_SECRET = 'test-secret';
process.env.SUPABASE_URL = 'http://db.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
for (const k of ['FLASH', 'BOLT', 'THUNDER']) { process.env[`STRIPE_${k}_PRICE_ID`] = `price_${k.toLowerCase()}month`; process.env[`STRIPE_${k}_YEARLY_PRICE_ID`] = `price_${k.toLowerCase()}year`; }

const plans = [
  { key: 'flash', name: 'Flash', tier: 1, price_cents: 599, yearly_price_cents: 5990, monthly_seconds: 5400, billing_interval: 'month', intro_price_cents: null },
  { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, yearly_price_cents: 9900, monthly_seconds: 18000, billing_interval: 'month', intro_price_cents: null },
  { key: 'thunder', name: 'Thunder', tier: 3, price_cents: 1499, yearly_price_cents: 14999, monthly_seconds: 36500, billing_interval: 'month', intro_price_cents: null },
];
globalThis.fetch = async (url) => {
  const u = new URL(String(url));
  if (u.pathname.includes('/rpc/')) return new Response(JSON.stringify('cus_new'), { status: 200, headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify(plans), { status: 200, headers: { 'content-type': 'application/json' } });
};
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const quiet = console.log;
const silent = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await fn(); } finally { console.log = quiet; } };
const sb = {
  rpc: async () => ({ data: { plan: 'free', introEligible: false, enforced: true }, error: null }),
  from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null }) }; return q; },
};
const user = { id: '11111111-1111-4111-8111-111111111111', email: 'a@example.com' };
const checkout = async (plan = 'flash', interval = 'month') => { await silent(() => S.createCheckout(sb, user, plan, 'https://app.test', interval)); return stripeCalls.filter((c) => c.method === 'POST' && c.path === '/v1/checkout/sessions').at(-1).form; };
const message = (f) => f['custom_text[submit][message]'];

// ---- off by default
let f = await checkout();
ok(!('consent_collection[terms_of_service]' in f), 'the Terms tick-box is not sent unless STRIPE_REQUIRE_TOS is 1');
ok(!Object.keys(f).some((k) => k.startsWith('automatic_tax') || k === 'billing_address_collection' || k.startsWith('customer_update')), 'tax and address collection are not sent unless STRIPE_AUTOMATIC_TAX is 1');

// ---- switched on
process.env.STRIPE_REQUIRE_TOS = '1';
f = await checkout();
ok(f['consent_collection[terms_of_service]'] === 'required', 'STRIPE_REQUIRE_TOS=1 makes the customer tick the Terms');
process.env.STRIPE_REQUIRE_TOS = 'true';
ok(!('consent_collection[terms_of_service]' in await checkout()), 'only the exact value 1 switches it on');
process.env.STRIPE_AUTOMATIC_TAX = '1';
f = await checkout();
ok(f['automatic_tax[enabled]'] === 'true' && f.billing_address_collection === 'required', 'STRIPE_AUTOMATIC_TAX=1 turns on Stripe Tax and requires the billing address');
ok(f['customer_update[address]'] === 'auto' && f['customer_update[name]'] === 'auto', 'and lets Checkout save the address and name on the customer');
delete process.env.STRIPE_AUTOMATIC_TAX;
ok(!('automatic_tax[enabled]' in await checkout()), 'removing the setting removes tax from the next session');

// ---- earlier open Checkout pages
openSessions = [{ id: 'cs_old1' }, { id: 'cs_old2' }];
stripeCalls.length = 0;
await checkout();
const order = stripeCalls.map((c) => `${c.method} ${c.path}`);
const listed = stripeCalls.find((c) => c.method === 'GET' && c.path === '/v1/checkout/sessions');
ok(listed.query.customer === 'cus_new' && listed.query.status === 'open', 'the customer\'s open Checkout pages are looked up');
ok(order.includes('POST /v1/checkout/sessions/cs_old1/expire') && order.includes('POST /v1/checkout/sessions/cs_old2/expire'), 'each one is expired');
ok(Math.max(order.indexOf('POST /v1/checkout/sessions/cs_old1/expire'), order.indexOf('POST /v1/checkout/sessions/cs_old2/expire')) < order.lastIndexOf('POST /v1/checkout/sessions'), 'and all of that happens before the new session is created');
openSessions = [];

// ---- wording
ok(/^\$5\.99 today, then \$5\.99 every month until you cancel\./.test(message(await checkout('flash'))), 'a price with cents is written with two decimals ($5.99)');
f = await checkout('flash', 'year');
ok(/^\$59\.90 today, then \$59\.90 every year until you cancel\. 1\.5 hours of transcription renew every month\./.test(message(f)), '5,990 cents is $59.90 and 5,400 seconds is "1.5 hours" a month');
f = await checkout('bolt', 'year');
ok(/^\$99 today, then \$99 every year/.test(message(f)) && /5 hours of transcription renew every month/.test(message(f)), 'a whole number of dollars has no decimals ($99) and a whole number of hours has no ".0" (5 hours)');
f = await checkout('thunder', 'year');
ok(/^\$149\.99 today/.test(message(f)) && /10\.1 hours of transcription/.test(message(f)), '36,500 seconds is rounded to one decimal: 10.1 hours');
ok(/We email you before each yearly renewal\./.test(message(f)) && /Cancel anytime in Plan & billing/.test(message(f)), 'yearly terms promise a reminder email; every session says how to cancel');
f = await checkout('thunder');
ok(!/hours of transcription|yearly/.test(message(f)), 'monthly terms do not talk about hours or yearly renewals');

server.close();
console.log(`\n${pass} checks passed`);
