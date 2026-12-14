// POST /api/billing (api/billing.js) after sign-in, end to end with stand-ins: Supabase (auth, plans, status, customer link) is a fetch
// stand-in and Stripe is a small local HTTP server (STRIPE_API_HOST). Checks what the page is told (upgrades and yearly billing available, test
// mode), that the return address comes from the request's own host, that a Stripe outage reads as "nothing was charged", and that the
// browser can never choose a price: only a plan key and an interval go in, and the server's own price goes to Stripe.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL|NEXT_PUBLIC_)/.test(k)) delete process.env[k];

const stripeCalls = [];
let stripeStatus = 200;
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    stripeCalls.push({ method: req.method, path: url.pathname, form: Object.fromEntries(new URLSearchParams(raw)) });
    const out = req.method === 'POST' && url.pathname === '/v1/customers' ? { id: 'cus_new' }
      : req.method === 'POST' && url.pathname === '/v1/checkout/sessions' ? { id: 'cs_1', url: 'https://checkout.test/cs_1' } : { data: [] };
    res.writeHead(stripeStatus, { 'content-type': 'application/json' });
    res.end(JSON.stringify(stripeStatus === 200 ? out : { error: { message: 'down' } }));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
Object.assign(process.env, {
  STRIPE_API_HOST: `127.0.0.1:${server.address().port}`, STRIPE_SECRET_KEY: 'sk_test_' + 'a'.repeat(24), BILLING_PAYMENTS_ENABLED: '1', BILLING_DB_SECRET: 'test-secret',
  SUPABASE_URL: 'http://db.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  STRIPE_FLASH_PRICE_ID: 'price_flashmonth', STRIPE_BOLT_PRICE_ID: 'price_boltmonth', STRIPE_THUNDER_PRICE_ID: 'price_thundermonth',
});

const plans = [
  { key: 'free', name: 'Free', tier: 0, price_cents: 0, monthly_seconds: 1800, billing_interval: null, yearly_price_cents: null },
  { key: 'flash', name: 'Flash', tier: 1, price_cents: 599, monthly_seconds: 7200, billing_interval: 'month', yearly_price_cents: 5900 },
  { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, monthly_seconds: 18000, billing_interval: 'month', yearly_price_cents: 9900 },
  { key: 'thunder', name: 'Thunder', tier: 3, price_cents: 1499, monthly_seconds: 36000, billing_interval: 'month', yearly_price_cents: 14900 },
];
let billingStatus = { plan: 'free', remainingSeconds: 600, monthlySeconds: 1800, periodEnd: null, enforced: true, introEligible: false };
let subscriptionRow = [];
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url) => {
  const u = new URL(String(url));
  if (u.pathname === '/auth/v1/user') return json({ id: 'u1', aud: 'authenticated', email: 'a@b.c' });
  if (u.pathname === '/rest/v1/billing_plans') return json(plans);
  if (u.pathname === '/rest/v1/rpc/billing_status') return json(billingStatus);
  if (u.pathname === '/rest/v1/rpc/billing_link_customer') return json('cus_new');
  if (u.pathname === '/rest/v1/subscriptions') return json(subscriptionRow);
  throw new Error('unexpected request: ' + u.pathname);
};
const quiet = console.log;
const handler = (await import(new URL('../api/billing.js', import.meta.url).href)).default;
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
async function call(body, { host = 'localhost:5173', origin = undefined } = {}) {
  const res = { statusCode: 0, body: '', setHeader() {}, end(s) { this.body += s || ''; } };
  console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); };
  try { await handler({ method: 'POST', headers: { authorization: 'Bearer tok', host, ...(origin && { origin }) }, body }, res); } finally { console.log = quiet; }
  return { status: res.statusCode, json: JSON.parse(res.body) };
}

// ---- status
let r = await call({ action: 'status' });
ok(r.status === 200 && r.json.plan === 'free' && r.json.remainingSeconds === 600, 'status returns what the database reports about the plan and usage');
ok(r.json.upgradesAvailable === true && r.json.testMode === true, 'with payments on and every paid plan priced, upgrades are available, and a test key is flagged as test mode');
ok(r.json.yearlyAvailable === false, 'yearly billing is not offered while no yearly Stripe price is configured');
ok(!('scheduledChange' in r.json), 'the scheduled change is only read when the page asks for detail');
process.env.STRIPE_FLASH_YEARLY_PRICE_ID = 'price_fy'; process.env.STRIPE_BOLT_YEARLY_PRICE_ID = 'price_by';
r = await call({ action: 'status' });
ok(r.json.yearlyAvailable === false, 'yearly billing needs a yearly price for every paid plan, not just some');
process.env.STRIPE_THUNDER_YEARLY_PRICE_ID = 'price_ty';
r = await call({ action: 'status' });
ok(r.json.yearlyAvailable === true, 'once every paid plan has one it is offered');
r = await call({ action: 'status', detail: true });
ok(r.json.scheduledChange === null, 'asked for detail, an account with no subscription has no scheduled change');
delete process.env.STRIPE_BOLT_PRICE_ID;
r = await call({ action: 'status' });
ok(r.json.upgradesAvailable === false, 'a paid plan with no Stripe price switches upgrades off for everyone');
process.env.STRIPE_BOLT_PRICE_ID = 'price_boltmonth';
process.env.BILLING_CHECKOUT_ALLOWLIST = 'someone-else@example.com';
r = await call({ action: 'status' });
ok(r.json.upgradesAvailable === false && r.json.yearlyAvailable === false, 'during the pilot, an account that is not on the allowlist is told upgrades are not available');
delete process.env.BILLING_CHECKOUT_ALLOWLIST;

// ---- authorize
r = await call({ action: 'authorize', durationSeconds: 500 });
ok(r.status === 200 && r.json.ok === true && r.json.remainingSeconds === 600, 'a recording within the remaining time is allowed');
r = await call({ action: 'authorize', durationSeconds: 900 });
ok(r.json.ok === false && r.json.reason === 'too_long' && r.json.requestedSeconds === 900, 'a longer one is refused as too long, with the length that was asked for');
r = await call({ action: 'authorize', durationSeconds: -5 });
ok(r.status === 400 && r.json.error === 'bad_request', 'a negative length is a bad request');

// ---- checkout
r = await call({ action: 'checkout', plan: 'bolt' });
ok(r.status === 200 && r.json.kind === 'checkout' && r.json.url === 'https://checkout.test/cs_1', 'checkout returns the Stripe link');
let session = stripeCalls.filter((c) => c.path === '/v1/checkout/sessions' && c.method === 'POST').at(-1).form;
ok(session['line_items[0][price]'] === 'price_boltmonth', 'the price sent to Stripe is the server\'s own price for that plan');
ok(session.success_url === 'http://localhost:5173/account?checkout=success', 'the return address is built from the request\'s own host');
r = await call({ action: 'checkout', plan: 'bolt', price: 'price_cheap', priceId: 'price_cheap', amount: 1, customer: 'cus_other', interval: 'month' });
session = stripeCalls.filter((c) => c.path === '/v1/checkout/sessions' && c.method === 'POST').at(-1).form;
ok(session['line_items[0][price]'] === 'price_boltmonth' && session.customer === 'cus_new', 'a price, amount or customer sent by the browser is ignored');
r = await call({ action: 'checkout', plan: 'bolt', interval: 'year' });
ok(stripeCalls.filter((c) => c.path === '/v1/checkout/sessions').at(-1).form['line_items[0][price]'] === 'price_by', 'a yearly checkout uses the yearly price');
r = await call({ action: 'checkout', plan: 'platinum' });
ok(r.status === 400 && r.json.error === 'bad_plan', 'a plan the server does not sell is a 400');
r = await call({ action: 'checkout', plan: 'bolt', interval: 'weekly' });
ok(r.status === 400 && r.json.error === 'bad_interval', 'an interval other than month or year is a 400');
r = await call({ action: 'checkout', plan: 'bolt' }, { host: 'evil.example.com' });
ok(r.status === 400 && r.json.error === 'bad_origin', 'a request for another site\'s host is refused, so Stripe is never told to return there');
r = await call({ action: 'checkout', plan: 'bolt' }, { host: 'www.spark-scribe.com' });
ok(r.status === 200 && stripeCalls.filter((c) => c.path === '/v1/checkout/sessions').at(-1).form.success_url === 'https://www.spark-scribe.com/account?checkout=success', 'the production host is accepted, over https');

// ---- portal
r = await call({ action: 'portal' });
ok(r.status === 404 && r.json.error === 'no_billing_account', 'the portal is for people who already have billing: others get "no billing account"');

// ---- a Stripe outage
stripeStatus = 500;
const before = stripeCalls.length;
r = await call({ action: 'checkout', plan: 'flash' });
ok(r.status === 502 && r.json.error === 'billing_unavailable' && /Nothing was charged/.test(r.json.message), 'when Stripe is down the page is told, in plain words, that nothing was charged');
ok(!/down|sk_test|stripe/i.test(JSON.stringify(r.json).replace('billing_unavailable', '')), 'and none of Stripe\'s own error text or the key reaches the browser');
ok(stripeCalls.length > before, 'Stripe really was tried');
stripeStatus = 200;

server.close();
quiet(`\n${pass} checks passed`);
