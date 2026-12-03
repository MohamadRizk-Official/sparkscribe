// .env.example: only public values may sit behind a browser prefix (NEXT_PUBLIC_ / VITE_). Anything secret-shaped
// must be a server-only name, and the file may not contain a filled-in secret.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const text = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
const names = new Set([...text.matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));
// names mentioned after the first on a line ("A= B= C=")
for (const m of text.matchAll(/\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)=/g)) names.add(m[1]);

ok(names.size > 15, `the file documents many variables (${names.size})`);
const browser = [...names].filter((n) => /^(NEXT_PUBLIC|VITE)_/.test(n));
ok(browser.length >= 3, `some variables are public build values (${browser.join(', ')})`);
ok(browser.every((n) => !/(SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|TOKEN|API_KEY|WEBHOOK)/.test(n)), 'no browser-prefixed name looks secret');
ok(browser.includes('NEXT_PUBLIC_SUPABASE_URL') && browser.includes('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), 'the Supabase URL and publishable key are the public pair');
for (const secret of ['ANTHROPIC_API_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'BILLING_DB_SECRET', 'AI_DB_SECRET']) {
  ok(names.has(secret) && !/^(NEXT_PUBLIC|VITE)_/.test(secret), `${secret} is listed and is server-only`);
}
ok(/^ANTHROPIC_API_KEY=\s*$/m.test(text), 'the Anthropic key line is left empty');
ok(!/(sk|rk)_(live|test)_\w{10,}|whsec_\w{10,}|sb_secret_\w{10,}|sk-ant-\w{10,}/.test(text), 'no real key value is filled in');
ok(/Never give this a NEXT_PUBLIC_ or VITE_ prefix/.test(text), 'the server-only warning is present next to the AI key');
ok(/BILLING_LIVE_APPROVED=1/.test(text) && /BILLING_PAYMENTS_ENABLED=1/.test(text), 'both payment switches are documented');
ok(/^# (BILLING_PAYMENTS_ENABLED|BILLING_LIVE_APPROVED|STRIPE_SECRET_KEY)=/m.test(text), 'payment settings are commented out by default (payments stay off)');
ok(!/^(BILLING_PAYMENTS_ENABLED|BILLING_LIVE_APPROVED|STRIPE_SECRET_KEY)=/m.test(text), 'no payment setting is active in the example');

console.log(`\n${pass} checks passed`);
