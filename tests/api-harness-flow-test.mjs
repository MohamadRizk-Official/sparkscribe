// The /api handlers after sign-in, end to end with the in-memory store and the mock AI provider (no network, no key): the signed-in user and the store
// come from the local development harness hook that server/http.js honours only off Vercel and with the explicit opt-in.
// /api/ask streams Server-Sent Events (status, delta…, done) and turns a failure after the stream began into an `error` event; /api/insights lists
// what exists and generates one result once (the second request is served from storage); /api/tools returns a Create result and the stored one.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
delete process.env.AI_LIMITS_REQUIRED;
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const USER = '11111111-1111-4111-8111-111111111111';
const T = '11111111-2222-4333-8444-555555555555';
const db = memoryStore();
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: USER }, db }) };
const lines = [
  ['Speaker 1', 'Okay, let us start. Today we need to settle the subscription price and the launch date.'],
  ['Speaker 2', 'I think we could charge nine ninety nine, but that might be too high for students.'],
  ['Speaker 1', 'After the survey results, we agreed the price will be seven ninety nine per month.'],
  ['Speaker 2', 'Great. Hadi, can you send the revised proposal by Friday?'],
  ['Speaker 3', 'Yes, I will send the revised proposal by Friday.'],
  ['Speaker 1', 'The launch is planned for next Monday, after the database migration.'],
  ['Speaker 3', 'What about the accuracy testing, who owns that?'],
  ['Speaker 1', 'We still need to decide who owns accuracy testing.'],
];
db.seed({ id: T, title: 'Pricing meeting', duration_seconds: 400, transcript_text: 'x', segments: lines.map(([sp, t], i) => ({ s: i * 50, e: i * 50 + 45, sp, t })) });

const quiet = console.log, quietErr = console.error;
const load = async (n) => (await import(new URL(`../api/${n}.js`, import.meta.url).href)).default;
const ask = await load('ask'), insights = await load('insights'), tools = await load('tools');
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };

async function call(handler, method, { body, url = '/x' } = {}) {
  const res = { statusCode: 0, headers: {}, body: '', ended: false, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, write(s) { this.body += s; }, end(s) { if (s) this.body += s; this.ended = true; } };
  console.log = () => {}; console.error = () => {};
  try { await handler({ method, url, headers: { 'x-dev-harness': '1' }, body }, res); } finally { console.log = quiet; console.error = quietErr; }
  return res;
}
const events = (res) => res.body.split('\n\n').filter(Boolean).map((b) => ({ event: /^event: (.*)$/m.exec(b)[1], data: JSON.parse(/^data: (.*)$/m.exec(b)[1]) }));
const json = (res) => JSON.parse(res.body);

// ---- /api/ask
let res = await call(ask, 'POST', { body: { transcriptionId: T, question: 'What subscription price per month did they agree on?' } });
ok(res.statusCode === 200 && /text\/event-stream/.test(res.headers['content-type']) && res.headers['cache-control'] === 'no-cache, no-transform' && res.headers['x-accel-buffering'] === 'no', 'ask answers as a Server-Sent Events stream that proxies do not buffer');
let ev = events(res);
ok(ev.at(-1).event === 'done' && ev.filter((e) => e.event === 'done').length === 1 && res.ended, 'the stream ends with exactly one done event');
ok(ev.some((e) => e.event === 'status') && ev.slice(0, ev.findIndex((e) => e.event === 'delta' || e.event === 'done')).every((e) => e.event === 'status'), 'status events come before the answer text');
const done = ev.at(-1).data;
ok(typeof done.answer === 'string' && done.answer.length > 0 && Array.isArray(done.refs) && done.found === true, 'done carries the answer, the lines it cites and whether it was found in the recording');
const streamed = ev.filter((e) => e.event === 'delta').map((e) => e.data.text).join('');
ok(streamed.length > 0 && done.answer.replace(/\s+/g, ' ').includes(streamed.replace(/\s+/g, ' ').trim().slice(0, 20)), 'the delta events add up to the start of the final answer');

res = await call(ask, 'POST', { body: { transcriptionId: T, question: 'What subscription price per month did they agree on?' } });
ev = events(res);
ok(ev.at(-1).event === 'done' && ev.at(-1).data.cached === true, 'asking the same question again is answered from storage');

res = await call(ask, 'POST', { body: { transcriptionId: '99999999-2222-4333-8444-555555555555', question: 'Anything at all?' } });
ev = events(res);
ok(res.statusCode === 200 && ev.length === 1 && ev[0].event === 'error' && ev[0].data.error === 'not_found', 'a recording that is not yours fails as an error event: the stream had already begun');
ok(typeof ev[0].data.message === 'string' && !('details' in ev[0].data), 'the error event carries a user-safe message');
res = await call(ask, 'POST', { body: { transcriptionId: T, question: '   ' } });
ev = events(res);
ok(ev.length === 1 && ev[0].event === 'error' && ev[0].data.error === 'bad_request', 'an empty question is an error event, nothing is generated');
res = await call(ask, 'PUT', { body: {} });
ok(res.statusCode === 405 && json(res).error === 'method_not_allowed' && !/event-stream/.test(res.headers['content-type'] || ''), 'another method is a plain 405, not a stream');

// ---- /api/insights
res = await call(insights, 'GET', { url: `/api/insights?transcriptionId=${T}` });
const before = json(res);
ok(res.statusCode === 200 && Array.isArray(before.insights) && before.insights.length === 0, 'before anything is generated, the list is empty');
res = await call(insights, 'POST', { body: { transcriptionId: T, kind: 'overview' } });
const first = json(res);
ok(res.statusCode === 200 && first.cached === false && first.insight.status === 'ready' && first.insight.kind === 'overview', 'an overview is generated once…');
res = await call(insights, 'POST', { body: { transcriptionId: T, kind: 'overview' } });
ok(json(res).cached === true && json(res).insight.id === first.insight.id, '…and the second request returns the stored one');
res = await call(insights, 'GET', { url: `/api/insights?transcriptionId=${T}` });
ok(json(res).insights.some((i) => i.kind === 'overview'), 'the list now includes it');
res = await call(insights, 'POST', { body: { transcriptionId: T, kind: 'astrology' } });
ok(res.statusCode === 400 && json(res).error === 'bad_request', 'an unknown kind is refused with 400');
res = await call(insights, 'DELETE');
ok(res.statusCode === 405 && res.headers.allow === 'GET, POST', 'DELETE is refused and the allowed methods are listed');

// ---- /api/tools
res = await call(tools, 'POST', { body: { transcriptionId: T, kind: 'not-a-tool' } });
ok(res.statusCode === 400 && json(res).error === 'bad_request', 'an unknown tool is a 400 bad_request');
res = await call(tools, 'POST', { body: { transcriptionId: T, kind: 'flashcards', settings: 'lots' } });
const stored = json(res);
ok(res.statusCode === 200 && stored.cached === false && stored.artifact.kind === 'flashcards' && stored.artifact.status === 'ready', 'settings that are not an object are treated as no settings, and the cards are generated');
ok(Array.isArray(stored.artifact.content.cards) && stored.artifact.content.cards.length > 0 && typeof stored.dropped === 'number', 'the result carries its cards, and how many drafts were dropped by the checks');
res = await call(tools, 'POST', { body: { transcriptionId: T, kind: 'flashcards' } });
ok(json(res).cached === true && json(res).artifact.id === stored.artifact.id, 'the same Create request is served from the stored result');

quiet(`\n${pass} checks passed`);
