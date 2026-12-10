// authorize() (server/billing/service.js): may this user start transcribing a recording of N seconds? The database
// answer (billing_status) and the plan catalogue are stand-ins; Stripe is never reached.
import assert from 'node:assert/strict';
process.env.SUPABASE_URL = 'http://db.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_)/.test(k)) delete process.env[k];
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);
const B = await import(new URL('../server/billing/config.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const PLANS = [
  { key: 'free', tier: 0, billing_interval: null, monthly_seconds: 1800 },
  { key: 'flash', tier: 1, billing_interval: 'month', monthly_seconds: 7200 },
  { key: 'bolt', tier: 2, billing_interval: 'month', monthly_seconds: 36000 },
];
globalThis.fetch = async () => new Response(JSON.stringify(PLANS), { status: 200, headers: { 'content-type': 'application/json' } });
B.clearPlansCache();
const quiet = console.log; // the rejection is logged as one "[billing]" line; keep the test output clean
const rpc = (data) => ({ rpc: async () => ({ data, error: null }) });
const free = { plan: 'free', enforced: true, remainingSeconds: 100, monthlySeconds: 1800, periodEnd: null };
const authorize = async (status, secs) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await S.authorize(rpc(status), secs); } finally { console.log = quiet; } };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };

// ---- within the remaining time
let r = await authorize(free, 50);
ok(r.ok === true && r.enforced === true && r.plan === 'free' && r.remainingSeconds === 100, 'a recording shorter than the remaining time is allowed');
r = await authorize(free, 101);
ok(r.ok === true, 'one second over is still allowed: the same one-second tolerance as the database');
ok(r.upgradeTo === 'flash', 'the suggested upgrade is the next plan with more monthly seconds');
ok(r.upgradesAvailable === false, '…but upgrades are not offered while payments are not enabled');

// ---- over the remaining time
r = await authorize(free, 102);
ok(r.ok === false && r.reason === 'too_long' && r.requestedSeconds === 102, 'more than a second over is refused as too_long');
r = await authorize({ ...free, remainingSeconds: 0.4 }, 10);
ok(r.ok === false && r.reason === 'limit_reached', 'less than one second left means the limit is reached');
ok(r.remainingSeconds === 0.4 && r.monthlySeconds === 1800, 'a refusal still reports what is left and the plan size');

// ---- plans that are not enforced, and the top plan
r = await authorize({ ...free, enforced: false }, 5000);
ok(r.ok === true && r.enforced === false, 'an account that is not limited may transcribe any valid length');
r = await authorize({ ...free, plan: 'bolt', monthlySeconds: 36000 }, 5);
ok(r.upgradeTo === null && r.upgradesAvailable === false, 'on the biggest plan there is nothing to upgrade to');

// ---- the length itself is validated first
for (const bad of [0, -1, NaN, 'abc', Infinity, 360001]) {
  const e = await fail(S.authorize(rpc(free), bad));
  ok(e?.status === 400 && e.code === 'bad_request', `a length of ${String(bad)} is refused as bad_request`);
}
r = await authorize(free, '60');
ok(r.ok === true, 'a length given as a numeric string is accepted');
r = await authorize(free, 360000);
ok(r.ok === false && r.reason === 'too_long', 'the largest valid length (100 hours) is checked against the remaining time');
console.log(`\n${pass} checks passed`);
