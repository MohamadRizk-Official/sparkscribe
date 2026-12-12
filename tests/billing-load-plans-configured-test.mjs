// The plan list the browser shows (src/lib/billing.js loadPlans) with accounts switched on: one request for the four-tier
// lineup (retired plans left out, tier order), rows turned into plans with their introductory price, the answer kept for the
// page, and a failed request not kept so the next call tries again.
// Supabase is "configured" with a made-up address; fetch answers the database request, so nothing leaves this machine.
import assert from 'node:assert/strict';
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    const env = '({NEXT_PUBLIC_SUPABASE_URL:"http://db.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"})';
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, env) };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));
globalThis.indexedDB = undefined;

const sent = [];
let reply = () => ({ status: 200, body: [] });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  sent.push({ path: u.pathname, q: u.searchParams, method: init.method || 'GET' });
  const r = reply();
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
};
const { loadPlans } = await import(new URL('../src/lib/billing.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// the first call fails: the error comes through and is not remembered
reply = () => ({ status: 500, body: { message: 'down', code: 'XX000' } });
let err = null;
try { await loadPlans(); } catch (e) { err = e; }
ok(err !== null, 'a failed plan request rejects instead of returning an empty list');
const failedRequests = sent.length;

reply = () => ({ status: 200, body: [
  { key: 'free', name: 'Free', tier: 0, price_cents: 0, monthly_seconds: 1800, features: null, intro_price_cents: null, intro_months: null },
  { key: 'flash', name: 'Flash', tier: 1, price_cents: 599, monthly_seconds: 7200, features: ['study'], intro_price_cents: 100, intro_months: null },
  { key: 'bolt', name: 'Bolt', tier: 2, price_cents: 999, monthly_seconds: 18000, features: ['study', 'across'], intro_price_cents: 0, intro_months: 3 },
] });
const plans = await loadPlans();
ok(sent.length === failedRequests + 1, 'after a failure the next call asks again');
ok(sent.at(-1).path === '/rest/v1/billing_plans' && sent.at(-1).method === 'GET', 'the plans are read from the billing_plans table');
ok(sent.at(-1).q.get('order') === 'tier.asc' && /not\.is\.null/.test(sent.at(-1).q.get('tier') || ''), 'retired plans (no tier) are left out and the rest are in tier order');
ok(/key/.test(sent.at(-1).q.get('select')) && /intro_price_cents/.test(sent.at(-1).q.get('select')) && /yearly_price_cents/.test(sent.at(-1).q.get('select')), 'the columns asked for include the key, the introductory price and the yearly price');
ok(plans.length === 3 && plans.map((p) => p.key).join() === 'free,flash,bolt', 'each row becomes a plan, in the order received');
ok(Array.isArray(plans[0].features) && plans[0].features.length === 0, 'a plan with no feature list gets an empty one');
ok(plans[0].intro === null, 'a plan without an introductory price has no intro');
ok(plans[1].intro.price_cents === 100 && plans[1].intro.months === 1, 'an introductory price with no length defaults to one month');
ok(plans[2].intro.price_cents === 0 && plans[2].intro.months === 3, 'an introductory price of 0 is still an introductory price');

const again = await loadPlans();
ok(again === plans || JSON.stringify(again) === JSON.stringify(plans), 'the same list is returned again');
ok(sent.length === failedRequests + 1, 'and without another request: the list is kept for the page');
console.log(`${pass} checks passed`);
process.exit(0);
