// settleAi (server/db.js) when AI_LIMITS_REQUIRED=1 but no database secret is set: it says so once, never records a cost, and does not call the database.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
for (const k of ['AI_DB_SECRET', 'BILLING_DB_SECRET', 'AI_LIMITS_REQUIRED']) delete process.env[k];
delete globalThis.__aiSecretWarned;
const { supabaseStore } = await import(new URL('../server/db.js', import.meta.url).href);

let calls = 0;
globalThis.fetch = async () => { calls++; return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }); };
const sb = createClient('http://db.invalid', 'sb_publishable_test', { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const db = supabaseStore(sb);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const logged = [];
const realError = console.error;
console.error = (...a) => logged.push(a.join(' '));
try {
  await db.settleAi('row1', true, { input: 1, output: 2, costMicrousd: 3 });
  ok(logged.length === 0 && calls === 0, 'limits not required: no warning, and without a secret nothing is sent');

  process.env.AI_LIMITS_REQUIRED = '1';
  await db.settleAi(null, true, { input: 1, output: 2, costMicrousd: 3 });
  ok(logged.length === 0, 'with no row id there is nothing to settle and nothing to warn about');

  await db.settleAi('row1', true, { input: 1, output: 2, costMicrousd: 3 });
  ok(logged.length === 1 && /AI_LIMITS_REQUIRED=1/.test(logged[0]) && /AI_DB_SECRET/.test(logged[0]), 'the missing secret is reported, naming both variables');
  ok(!/row1/.test(logged[0]), 'the warning does not include the row id');
  ok(calls === 0, 'the database is not called without a secret');

  await db.settleAi('row2', false, { input: 0, output: 0, costMicrousd: 0 });
  await db.settleAi('row3', true, { input: 5, output: 5, costMicrousd: 5 });
  ok(logged.length === 1, 'the warning is logged only once per process');
  ok(globalThis.__aiSecretWarned === true, 'the once-only flag is remembered on globalThis');

  process.env.AI_DB_SECRET = 'a-secret';
  await db.settleAi('row4', true, { input: 1, output: 2, costMicrousd: 3 });
  ok(calls === 1, 'with a secret the settle call goes to the database');
} finally {
  console.error = realError;
  for (const k of ['AI_DB_SECRET', 'AI_LIMITS_REQUIRED']) delete process.env[k];
  delete globalThis.__aiSecretWarned;
}
console.log(`\n${pass} checks passed`);
