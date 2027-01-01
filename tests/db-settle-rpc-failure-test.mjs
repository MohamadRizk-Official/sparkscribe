// settleAi (server/db.js) with a database secret: the ai_settle call carries the row, the outcome as a boolean and whole-number
// token and cost counts; when the database refuses it, the failure is logged by its code only (no row id, no secret) and never thrown,
// so a finished answer is not lost because the ledger could not be updated.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
for (const k of ['AI_DB_SECRET', 'BILLING_DB_SECRET', 'AI_LIMITS_REQUIRED']) delete process.env[k];
process.env.AI_DB_SECRET = 'test-secret-value';
const { supabaseStore } = await import(new URL('../server/db.js', import.meta.url).href);

const sent = [];
let reply = { status: 200, body: 'null' };
globalThis.fetch = async (url, init) => {
  sent.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null });
  return new Response(reply.body, { status: reply.status, headers: { 'content-type': 'application/json' } });
};
const sb = createClient('http://db.invalid', 'sb_publishable_test', { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const db = supabaseStore(sb);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const logged = [];
const realError = console.error;
console.error = (...a) => logged.push(a.join(' '));
try {
  await db.settleAi('row-1', 1, { input: 12.9, output: 7.2, costMicrousd: 1500.8 });
  const call = sent.at(-1);
  ok(call.url.endsWith('/rest/v1/rpc/ai_settle'), 'the settle goes to the ai_settle database function');
  ok(call.body.p_secret === 'test-secret-value' && call.body.p_id === 'row-1', 'it carries the secret and the row id');
  ok(call.body.p_ok === true && call.body.p_input_tokens === 12 && call.body.p_output_tokens === 7 && call.body.p_cost_microusd === 1500, 'the outcome is a boolean and the counts are cut to whole numbers');
  ok(logged.length === 0, 'a successful settle logs nothing');

  await db.settleAi('row-2', 0, { input: 1, output: 1, costMicrousd: 1 });
  ok(sent.at(-1).body.p_ok === false, 'a failed answer is settled with p_ok false');

  reply = { status: 400, body: JSON.stringify({ code: '22023', message: 'invalid secret for row-3', details: null, hint: null }) };
  await db.settleAi('row-3', true, { input: 1, output: 1, costMicrousd: 1 });
  ok(logged.length === 1 && logged[0] === '[ai-usage] settle failed: 22023', 'a refused settle is logged by its error code');
  ok(!logged[0].includes('row-3') && !logged[0].includes('test-secret-value') && !logged[0].includes('invalid secret'), 'the log line has no row id, secret or database message');
} finally {
  console.error = realError;
  delete process.env.AI_DB_SECRET;
}
console.log(`\n${pass} checks passed`);
