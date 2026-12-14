// Asking across recordings (server/ai/across.js, askAcross via /api/across): a small extra model call widens the search words, but only when the
// chosen recordings hold more than 40 lines between them. A short selection goes straight to the answer. Each call writes one "[ai-usage]" line with its task,
// so the calls that were made (and so paid for) can be read from the log. In-memory store and mock AI provider; no network.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
delete process.env.AI_LIMITS_REQUIRED;
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const db = memoryStore();
db.plan = 'thunder';
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: '11111111-1111-4111-8111-111111111111' }, db }) };
const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const talk = (n, count) => ({ id: id(n), title: `Talk ${n}`, duration_seconds: 3000, transcript_text: 'x', created_at: `2026-0${n}-01T10:00:00Z`,
  segments: Array.from({ length: count }, (_, i) => ({ s: i * 10, e: i * 10 + 9, sp: 'Speaker 1', t: `Sentence number ${i} talks about glucose, energy and mitochondria in cell ${n}.` })) });
const quiet = console.log, quietErr = console.error;
const handler = (await import(new URL('../api/across.js', import.meta.url).href)).default;
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };

async function ask(ids, question) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader() {}, write(s) { this.body += s; }, flushHeaders() {}, end(s) { if (s) this.body += s; } };
  const lines = [];
  console.log = (...a) => lines.push(a.join(' ')); console.error = () => {};
  try { await handler({ method: 'POST', url: '/api/across', headers: { 'x-dev-harness': '1' }, body: { action: 'ask', ids, question } }, res); } finally { console.log = quiet; console.error = quietErr; }
  const usage = lines.filter((l) => l.startsWith('[ai-usage]')).map((l) => JSON.parse(l.slice('[ai-usage]'.length)));
  return { res, tasks: usage.map((u) => u.task), usage };
}
const done = (res) => JSON.parse(/event: done\ndata: (.*)\n/.exec(res.body)[1]);

// ---- 20 lines in all: straight to the answer
db.seed(talk(1, 10)); db.seed(talk(2, 10));
let r = await ask([id(1), id(2)], 'Where is energy released from glucose?');
ok(r.tasks.join() === 'across:ask', 'two short recordings (20 lines): one model call, the answer');
ok(done(r.res).item.kind === 'ask', 'and the answer is saved');

// ---- 60 lines: the search words are widened first
db.seed(talk(1, 30)); db.seed(talk(2, 30));
r = await ask([id(1), id(2)], 'Where is energy released from glucose?');
ok(r.tasks.join() === 'across:keywords,across:ask', 'two longer recordings (60 lines): a keywords call comes first, then the answer');
ok(r.usage.every((u) => u.model === 'mock' && u.userId === '11111111-1111-4111-8111-111111111111' && u.feature === 'across:ask'), 'both calls are metered under the same feature and the signed-in user');
const asked = r.usage.find((u) => u.task === 'across:ask');
ok(asked.inputTokens > 0 && asked.outputTokens > 0, 'the answer call records its tokens');

// ---- the boundary: more than 40 lines
db.seed(talk(1, 20)); db.seed(talk(2, 20));
r = await ask([id(1), id(2)], 'Where is energy released from glucose?');
ok(r.tasks.join() === 'across:ask', 'exactly 40 lines in all: no keywords call');
db.seed(talk(2, 21));
r = await ask([id(1), id(2)], 'Where is energy released from glucose?');
ok(r.tasks.join() === 'across:keywords,across:ask', 'one line more (41): the keywords call is made');

quiet(`\n${pass} checks passed`);
