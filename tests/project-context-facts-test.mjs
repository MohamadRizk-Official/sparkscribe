// docs/PROJECT-CONTEXT.md states the model, the payment gates, the metering switches and the database project; they must match the code and config.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

for (const k of ['AI_MODEL', 'AI_MODEL_ASK', 'AI_MODEL_TOOLS', 'AI_MODEL_SUMMARY', 'AI_MODEL_INSIGHTS']) delete process.env[k];
const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const { taskConfig } = await import(new URL('server/ai/provider.js', root).href);
const { paymentsEnabled, portalAllowed } = await import(new URL('server/billing/config.js', root).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const doc = read('docs/PROJECT-CONTEXT.md');

// the model
ok(/Claude Haiku 5\.5 only\*\* \(`claude-haiku-5-5`\)/.test(doc), 'the guide says Haiku 5.5 only, by its id');
const tasks = ['overview', 'detailed_summary', 'notes', 'insights', 'ask', 'grade', 'expand', 'across:ask', 'across:guide', 'quiz:write', 'flashcards:write', 'studymap:section'];
ok(tasks.every((t) => taskConfig(t).model === 'claude-haiku-5-5'), `with no model variables set every task (${tasks.length} checked) runs on claude-haiku-5-5`);

// payment gates: key, BILLING_PAYMENTS_ENABLED, and for live also BILLING_LIVE_APPROVED
ok(/Stripe key, `BILLING_PAYMENTS_ENABLED=1`, and for a live key also\s+`BILLING_LIVE_APPROVED=1`/.test(doc), 'the guide lists the three payment steps');
const test = { STRIPE_SECRET_KEY: 'sk_test_x' }, live = { STRIPE_SECRET_KEY: 'sk_live_x' };
ok(!paymentsEnabled({}) && !paymentsEnabled(test) && paymentsEnabled({ ...test, BILLING_PAYMENTS_ENABLED: '1' }), 'a test key needs the enable switch and nothing else');
ok(!paymentsEnabled({ ...live, BILLING_PAYMENTS_ENABLED: '1' }) && paymentsEnabled({ ...live, BILLING_PAYMENTS_ENABLED: '1', BILLING_LIVE_APPROVED: '1' }), 'a live key also needs BILLING_LIVE_APPROVED=1');
ok(!paymentsEnabled({ ...live, BILLING_LIVE_APPROVED: '1' }), 'approving live alone does not switch payments on');
ok(portalAllowed(test) && !portalAllowed(live) && portalAllowed({ ...live, BILLING_LIVE_APPROVED: '1' }), 'the billing portal follows the live approval, not the payments switch');

// metering switches: off until launch
const billing = read('supabase/migrations/20261011000000_phase6_billing.sql');
const ai = read('supabase/migrations/20261012100000_ai_usage_limits.sql');
ok(/metering_starts_at\s+timestamptz,/.test(billing), 'metering_starts_at is a nullable timestamp (no start date = not started)');
ok(/enforce_quota\s+boolean not null default false/.test(billing), 'enforce_quota defaults to false');
ok(/enforce_ai_limits boolean not null default false/.test(ai), 'enforce_ai_limits defaults to false');
ok(/`billing_settings` row \(metering_starts_at, enforce_quota, enforce_ai_limits\)/.test(doc), 'the guide names those three settings');

// the database project and the files the guide points at
const ref = doc.match(/Supabase project `([a-z0-9]{20})`/)[1];
ok(JSON.stringify(JSON.parse(read('vercel.json')).headers).includes(`https://${ref}.supabase.co`), 'the Supabase project in the guide is the one the content-security policy allows');
for (const f of ['qa/harness/dev-mock.mjs', 'qa/sql/stripe-real.test.mjs', 'qa/e2e/host.html', 'docs/auth/EMAIL-SETUP.md', 'docs/auth/README.md', 'scripts/build-legal.mjs']) {
  ok(doc.includes(f) && existsSync(new URL(f, root)), `${f} is named in the guide and exists`);
}
ok(readdirSync(new URL('qa/e2e/', root)).some((f) => f.endsWith('.e2e.js')), 'suites live in qa/e2e/*.e2e.js');

console.log(`\n${pass} checks passed`);
