// What /api/across does when an answer fails after the stream began, and when the optional keyword step fails.
// The mock AI provider is wrapped so its calls can be made to fail; the store is in memory; the account is on Thunder.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'AI_LIMITS_REQUIRED']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const U = '11111111-1111-4111-8111-111111111111';
const id = (n) => `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, '0')}`;
const db = memoryStore({ userId: U });
db.plan = 'thunder';
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: U }, db }) };
const seg = (n) => Array.from({ length: 25 }, (_, i) => ({ s: i * 10, e: i * 10 + 9, sp: 'Speaker 1', t: `Lecture ${n} line ${i} talks about osmosis and membranes.` }));
for (const n of [1, 2]) db.seed({ id: id(n), user_id: U, title: `Lecture ${n}`, created_at: `2026-02-0${n}T00:00:00Z`, duration_seconds: 250, transcript_text: 'x', segments: seg(n) });
const ids = [id(1), id(2)];

const { getProvider, AIError } = await import(new URL('../server/ai/provider.js', import.meta.url).href);
const provider = getProvider();
const real = { complete: provider.complete.bind(provider), stream: provider.stream.bind(provider) };
const seen = { complete: [], stream: 0 };
provider.complete = (o) => { seen.complete.push(o.task); return override.complete ? override.complete(o) : real.complete(o); };
provider.stream = (o, d) => { seen.stream++; return override.stream ? override.stream(o, d) : real.stream(o, d); };
let override = {};
const handler = (await import(new URL('../api/across.js', import.meta.url).href)).default;

let pass = 0;
const quiet = console.log, quietErr = console.error;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
async function call(body) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, write(s) { this.body += s; }, flushHeaders() {}, end(s) { if (s) this.body += s; } };
  console.log = () => {}; console.error = () => {};
  try { await handler({ method: 'POST', url: '/api/across', headers: { 'x-dev-harness': '1' }, body }, res); } finally { console.log = quiet; console.error = quietErr; }
  return res;
}
const events = (res) => res.body.split('\n\n').filter(Boolean).map((b) => ({ event: /^event: (.*)$/m.exec(b)[1], data: JSON.parse(/^data: (.*)$/m.exec(b)[1]) }));
const rid = (n) => `cccccccc-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ---- the answer step fails after the stream began: an error event, with the error's own details when it has them
override = { stream: async () => { throw Object.assign(new AIError('The analysis service is busy.', { status: 503, code: 'ai_busy' }), { details: { retryAfter: 30 } }); } };
let res = await call({ action: 'ask', ids, question: 'What is osmosis?', requestId: rid(1) });
let ev = events(res);
ok(res.statusCode === 200 && /text\/event-stream/.test(res.headers['content-type']), 'the stream had begun, so the response is still a 200 event stream');
ok(ev.at(-1).event === 'error' && ev.at(-1).data.error === 'ai_busy' && ev.at(-1).data.message === 'The analysis service is busy.', 'the failure arrives as a last "error" event with the error code and its message');
ok(ev.at(-1).data.details?.retryAfter === 30, 'details the error carries are passed on to the page');
ok(!ev.some((e) => e.event === 'done') && db._x.length === 0, 'no "done" event, and nothing is saved to the history');
ok(ev[0].event === 'status' && ev.some((e) => e.event === 'names'), 'the page was already told it is searching and was given the names before the failure');

// ---- an unexpected failure is worded for the user, never forwarded
override = { stream: async () => { throw new Error('secret internal detail sk-ant-123'); } };
res = await call({ action: 'ask', ids, question: 'What is osmosis?', requestId: rid(2) });
ev = events(res);
ok(ev.at(-1).event === 'error' && ev.at(-1).data.error === 'ai_error' && ev.at(-1).data.message === "The answer couldn't be generated. Try again.", 'any other failure becomes the generic "couldn\'t be generated" message');
ok(!res.body.includes('secret internal detail') && !('details' in ev.at(-1).data), 'the internal message is never sent, and there are no details to send');

// ---- a failed question uses nothing up
const settled = db._ai.filter((r) => r.feature === 'across:ask');
ok(settled.length === 2 && settled.every((r) => r.status === 'failed' && r.cost === 0), 'both failed questions were reserved in the usage ledger and settled as failed at no cost');

// ---- the keyword step is optional
override = { complete: async () => { throw new Error('keywords unavailable'); } };
seen.complete.length = 0; seen.stream = 0;
res = await call({ action: 'ask', ids, question: 'What is osmosis?', requestId: rid(3) });
ev = events(res);
ok(seen.complete.includes('expand'), 'with more than 40 lines in all, the question\'s keywords are expanded first');
ok(ev.at(-1).event === 'done' && seen.stream === 1, 'when that step fails, the question is still answered from its own words');
ok(ev.at(-1).data.saved === true && ev.at(-1).data.item.content.answer.length > 0 && db._x.length === 1, 'and the answer is saved');

// ---- checks that happen before any stream
override = {};
seen.stream = 0;
res = await call({ action: 'ask', ids, question: '   ', requestId: rid(4) });
ok(res.statusCode === 400 && JSON.parse(res.body).error === 'bad_request' && !/event-stream/.test(res.headers['content-type'] || '') && seen.stream === 0, 'a blank question is a plain 400, not a stream, and the model is never called');
res = await call({ action: 'ask', ids: Array.from({ length: 13 }, (_, i) => id(i + 1)), question: 'Anything?', requestId: rid(5) });
ok(res.statusCode === 400 && JSON.parse(res.body).error === 'too_many' && /at most 12/.test(JSON.parse(res.body).message), 'more than 12 recordings is a plain 400 too_many');
res = await call({ action: 'ask', ids: Array.from({ length: 80 }, (_, i) => id(i + 1)), question: 'Anything?', requestId: rid(6) });
ok(res.statusCode === 400 && JSON.parse(res.body).error === 'too_many', 'a very long list of ids is cut to 50 first, and is still refused as too many');
res = await call({ action: 'ask', ids: 'not a list', question: 'Anything?' });
ok(res.statusCode === 400 && JSON.parse(res.body).error === 'bad_request' && /at least 2/.test(JSON.parse(res.body).message), 'ids that are not a list count as none selected');
db._ai.push({ id: 90, feature: 'across:ask', status: 'reserved', at: Date.now(), estimate: 1, cost: null }, { id: 91, feature: 'across:guide', status: 'reserved', at: Date.now(), estimate: 1, cost: null });
res = await call({ action: 'ask', ids, question: 'What is osmosis?', requestId: rid(7) });
ok(res.statusCode === 429 && JSON.parse(res.body).error === 'busy' && seen.stream === 0, 'two cross-recording requests already running: the next is a plain 429 busy');
console.log = quiet;
console.log(`\n${pass} checks passed`);
