// POST /api/tools (api/tools.js), the parts tests/api-input-validation-test.mjs leaves out: an unknown or missing kind of result is
// refused, "prepare" answers on its own without building anything for a meeting, and a settings value that is not an object is ignored.
// In-memory store and the mock AI provider; nothing leaves the process.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
delete process.env.AI_LIMITS_REQUIRED;
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const T = '11111111-2222-4333-8444-555555555555';
const db = memoryStore();
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: '11111111-1111-4111-8111-111111111111' }, db }) };
db.seed({ id: T, title: 'Meeting', duration_seconds: 120, recording_type: 'meeting', transcript_text: 'x', segments: [
  { s: 0, e: 9, sp: 'Speaker 1', t: 'We agreed the launch date is the first of March.' },
  { s: 10, e: 19, sp: 'Speaker 2', t: 'I will send the plan to the whole team by Friday.' },
] });

const quiet = console.log, quietErr = console.error;
const handler = (await import(new URL('../api/tools.js', import.meta.url).href)).default;
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
async function post(body) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader() {}, end(s) { this.body += s || ''; } };
  console.log = () => {}; console.error = () => {};
  try { await handler({ method: 'POST', url: '/api/tools', headers: { 'x-dev-harness': '1' }, body }, res); } finally { console.log = quiet; console.error = quietErr; }
  return { status: res.statusCode, json: res.body ? JSON.parse(res.body) : null };
}

let r;
r = await post({ transcriptionId: T, kind: 'not_a_tool', settings: {} });
ok(r.status === 400 && r.json.error === 'bad_request', 'an unknown kind of result is refused with 400');
r = await post({ transcriptionId: T });
ok(r.status === 400 && r.json.error === 'bad_request', 'no kind at all is refused with 400');

r = await post({ action: 'prepare', transcriptionId: T });
ok(r.status === 200 && r.json.ready === false && r.json.skipped === true, 'prepare for a meeting does nothing: the study map is only built where study tools come first');

r = await post({ transcriptionId: T, kind: 'meeting_recap', settings: ['not', 'an', 'object'] });
const r2 = await post({ transcriptionId: T, kind: 'meeting_recap', settings: {} });
ok(r.status === 200 && r2.status === 200 && r.json.artifact?.settingsKey === r2.json.artifact?.settingsKey, 'a settings list instead of an object is treated as no settings: the same stored result is used');

console.log(`${pass} checks passed`);
