// createCheckout() (server/billing/service.js), the success path for a user with no subscription yet. Stripe is a small
// local HTTP server (STRIPE_API_HOST, honoured only off Vercel); the database is a fetch stand-in plus a tiny client object.
// Checks what is sent to Stripe: the price comes from the server's own configuration, the renewal terms are written next to the
// pay button, the introductory coupon only applies to an eligible account on monthly billing, and no promotion codes are allowed.
import assert from 'node:assert/strict';
import http from 'node:http';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL)/.test(k)) delete process.env[k];

const stripeCalls = [];
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const form = Object.fromEntries(new URLSearchParams(raw));
    stripeCalls.push({ method: req.method, path: url.pathname, form });
    let out = { data: [] };
    if (req.method === 'POST' && url.pathname === '/v1/customers') out = { id: 'cus_new' };
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') out = { id: 'cs_1', url: 'https://checkout.test/cs_1' };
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
process.env.STRIPE_FLASH_PRICE_ID = 'price_flashmonth';
process.env.STRIPE_FLASH_YEARLY_PRICE_ID = 'price_flashyear';
process.env.STRIPE_BOLT_PRICE_ID = 'price_boltmonth';
process.env.STRIPE_FLASH_INTRO_COUPON = 'flash_intro';

const plans = [
  { key: 'free', name: 'Free', tier: 0, price_cents: 0, monthly_seconds: 1800, billing_interval: null, intro_price_cents: null, yearly_price_cents: null },
  { key: 'flash', name: 'Flash', tier: 1, price_cents: 599, yearly_price_cents: 5900, monthly_seconds: 7200, billing_interval: 'month', intro_price_cents: 100 },
  { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, yearly_price_cents: null, monthly_seconds: 18000, billing_interval: 'month', intro_price_cents: null },
];
const dbCalls = [];
globalThis.fetch = async (url) => {
  const u = new URL(String(url));
  if (u.pathname.includes('/rpc/')) { dbCalls.push(u.pathname.split('/rpc/')[1]); return new Response(JSON.stringify('cus_new'), { status: 200, headers: { 'content-type': 'application/json' } }); }
  return new Response(JSON.stringify(plans), { status: 200, headers: { 'content-type': 'application/json' } });
};
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const quiet = console.log;
const silent = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await fn(); } finally { console.log = quiet; } };
let introEligible = false;
const sb = {
  rpc: async () => ({ data: { plan: 'free', introEligible, enforced: true }, error: null }),
  from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null }) }; return q; },
};
const user = { id: '11111111-1111-4111-8111-111111111111', email: 'a@example.com' };
const sessionCall = () => stripeCalls.filter((c) => c.method === 'POST' && c.path === '/v1/checkout/sessions').at(-1).form;

let r = await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test'));
ok(r.kind === 'checkout' && r.url === 'https://checkout.test/cs_1', 'a new subscriber gets a Checkout link');
let f = sessionCall();
ok(f.mode === 'subscription' && f.customer === 'cus_new' && f.client_reference_id === user.id, 'a subscription Checkout for the new customer, tied to the account');
ok(f['line_items[0][price]'] === 'price_flashmonth' && f['line_items[0][quantity]'] === '1', 'the price is the one the server configured for that plan');
ok(f['metadata[plan]'] === 'flash' && f['metadata[interval]'] === 'month' && f['metadata[intro]'] === '0' && f['metadata[supabase_user_id]'] === user.id, 'the plan, interval and account are recorded on the session');
ok(f['subscription_data[metadata][plan]'] === 'flash' && f['subscription_data[metadata][sparkscribe_scope]'] === 'app', 'and on the subscription, tagged with this deployment');
ok(f.success_url === 'https://app.test/account?checkout=success' && f.cancel_url === 'https://app.test/pricing?checkout=canceled', 'Stripe sends people back to this site\'s account and pricing pages');
ok(f.allow_promotion_codes === 'false' && !('discounts[0][coupon]' in f), 'without the offer there is no discount and customers cannot enter codes');
ok(/\$5\.99 today, then \$5\.99 every month until you cancel/.test(f['custom_text[submit][message]']), 'the renewal terms are shown beside the pay button');
ok(dbCalls.includes('billing_link_customer'), 'the new customer is linked to the account in the database');

// the introductory price: only for an eligible account, only monthly
introEligible = true;
await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test'));
f = sessionCall();
ok(f['discounts[0][coupon]'] === 'flash_intro' && f['metadata[intro]'] === '1' && !('allow_promotion_codes' in f), 'an eligible account gets the server\'s intro coupon, and it is recorded');
ok(/\$1 today for your first month, then \$5\.99 every month/.test(f['custom_text[submit][message]']), 'the first-month price is written out');
await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test', 'year'));
f = sessionCall();
ok(f['line_items[0][price]'] === 'price_flashyear' && f['metadata[interval]'] === 'year' && !('discounts[0][coupon]' in f), 'yearly billing uses the yearly price and never gets the intro coupon');
ok(/\$59 today, then \$59 every year until you cancel\. 2 hours of transcription renew every month/.test(f['custom_text[submit][message]']), 'the yearly terms say what renews each month');
await silent(() => S.createCheckout(sb, user, 'bolt', 'https://app.test'));
ok(sessionCall()['metadata[intro]'] === '0', 'a plan with no introductory price never gets one, even for an eligible account');

// refusals that need the plan list
let err = null;
try { await S.createCheckout(sb, user, 'bolt', 'https://app.test', 'year'); } catch (e) { err = e; }
ok(err?.code === 'billing_not_configured' && /Yearly billing/.test(err.message), 'a plan with no yearly price is not sold yearly');
err = null;
try { await S.createCheckout(sb, user, 'free', 'https://app.test'); } catch (e) { err = e; }
ok(err?.code === 'bad_plan', 'the free plan cannot be bought');
delete process.env.STRIPE_FLASH_INTRO_COUPON;
err = null;
try { await silent(() => S.createCheckout(sb, user, 'flash', 'https://app.test')); } catch (e) { err = e; }
ok(err?.code === 'intro_unavailable', 'an eligible account is refused, not charged full price, when the coupon is not configured');

server.close();
console.log(`\n${pass} checks passed`);
