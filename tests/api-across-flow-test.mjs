// POST /api/across (api/across.js) after sign-in, end to end with the in-memory store and the mock AI provider (no network, no key).
// Asking streams Server-Sent Events in a fixed order (status, names, status, delta…, done) and needs Thunder; a plan problem is a plain JSON 403
// before anything streams; the guide asks for per-recording study maps first (409 needs_maps with the recordings to prepare); saved work is listed
// by history and thread and can be deleted on any plan; ids that are not the user's are reported as missing.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
delete process.env.AI_LIMITS_REQUIRED;
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const USER = '11111111-1111-4111-8111-111111111111';
const db = memoryStore();
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: USER }, db }) };
const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const talk = (n, lines) => ({ id: id(n), title: `Talk ${n}`, duration_seconds: 300, transcript_text: 'x', created_at: `2026-0${n}-01T10:00:00Z`, segments: lines.map((t, i) => ({ s: i * 10, e: i * 10 + 9, sp: 'Speaker 1', t })) });
db.seed(talk(1, ['Photosynthesis converts light into chemical energy inside the chloroplast.', 'The light reactions happen in the thylakoid membranes.']));
db.seed(talk(2, ['Cellular respiration releases energy from glucose in the mitochondria.', 'The Krebs cycle produces carbon dioxide and electron carriers.']));
const ids = [id(1), id(2)];

const quiet = console.log, quietErr = console.error;
const handler = (await import(new URL('../api/across.js', import.meta.url).href)).default;
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
async function call(body, method = 'POST') {
  const res = { statusCode: 0, headers: {}, body: '', ended: false, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, write(s) { this.body += s; }, flushHeaders() {}, end(s) { if (s) this.body += s; this.ended = true; } };
  console.log = () => {}; console.error = () => {};
  try { await handler({ method, url: '/api/across', headers: { 'x-dev-harness': '1' }, body }, res); } finally { console.log = quiet; console.error = quietErr; }
  return res;
}
const json = (res) => JSON.parse(res.body);
const events = (res) => res.body.split('\n\n').filter(Boolean).map((b) => ({ event: /^event: (.*)$/m.exec(b)[1], data: JSON.parse(/^data: (.*)$/m.exec(b)[1]) }));
const ASK = { action: 'ask', ids, question: 'Where is energy released from glucose?', requestId: 'req-1' };

// ---- a plan that cannot ask: plain JSON, nothing streams
db.plan = 'free';
let res = await call(ASK);
ok(res.statusCode === 403 && json(res).error === 'plan_required' && !/event-stream/.test(res.headers['content-type']), 'on the free plan, asking is a plain 403 plan_required, decided before anything streams');
res = await call({ action: 'guide', ids });
ok(res.statusCode === 403 && json(res).error === 'plan_required', 'so is creating a guide');
res = await call({ action: 'status', ids });
ok(res.statusCode === 200 && json(res).recordings.map((r) => r.label).join() === 'R1,R2', 'the status of a selection is readable on every plan');

// ---- Thunder
db.plan = 'thunder';
res = await call(ASK);
ok(res.statusCode === 200 && /text\/event-stream/.test(res.headers['content-type']) && res.headers['x-accel-buffering'] === 'no', 'on Thunder the answer streams as Server-Sent Events');
const ev = events(res);
ok(ev.map((e) => e.event).filter((e, i, a) => a.indexOf(e) === i).join() === 'status,names,delta,done', 'the event kinds appear in the order status, names, delta, done');
ok(ev[0].event === 'status' && ev[0].data.status === 'searching' && ev[1].event === 'names', 'it starts by searching, then names the recordings and speakers');
ok(ev[1].data.titles.R1 === 'Talk 1' && ev[1].data.speakers['R2.S1'] === 'Speaker 1', 'the names event maps the labels the answer uses (R1, R2.S1) to titles and speaker names');
ok(ev.some((e) => e.event === 'status' && e.data.status === 'answering'), 'a second status says the answer is being written');
ok(ev.at(-1).event === 'done' && res.ended && ev.filter((e) => e.event === 'done').length === 1, 'one done event ends the stream');
const done = ev.at(-1).data;
const saved = done.item;
ok(saved.kind === 'ask' && saved.question === ASK.question && saved.content.answer.includes('[R1:0]'), 'done carries the saved item: the question and the answer with its citations');
ok(saved.content.refs.length > 0 && saved.content.refs.every((r) => /^R\d+$/.test(r.label) && r.title && ids.includes(r.transcriptionId)), 'each citation names its recording by label, title and id');
ok(ev.filter((e) => e.event === 'delta').map((e) => e.data.text).join('').startsWith('[Mock]'), 'the delta events are the answer text, written as it arrives');

// ---- saved work: history, thread, delete (readable on any plan)
db.plan = 'free';
res = await call({ action: 'history' });
const sets = json(res).sets;
ok(res.statusCode === 200 && sets.length === 1 && sets[0].asks === 1 && sets[0].guides === 0 && sets[0].lastQuestion === ASK.question, 'the answer was saved: one selection, one ask, no guides');
ok(sets[0].ids.join() === ids.join() && sets[0].recordings.every((r) => r.available === true), 'with its recordings, still available');
res = await call({ action: 'thread', ids });
const items = json(res).items;
ok(items.length === 1 && items[0].kind === 'ask' && items[0].question === ASK.question, 'the thread for that selection holds the saved answer');
res = await call({ action: 'delete', id: items[0].id });
ok(res.statusCode === 200 && json(res).deleted === true, 'a saved answer can be deleted, even on the free plan');
res = await call({ action: 'thread', ids });
ok(json(res).items.length === 0, 'and the thread is empty afterwards');

// ---- the guide and its prerequisites
db.plan = 'thunder';
res = await call({ action: 'guide', ids, focus: 'exam' });
ok(res.statusCode === 409 && json(res).error === 'needs_maps' && json(res).details.needs.join() === ids.join(), 'a guide needs each recording\'s own study map first: 409 lists the recordings to prepare');

// ---- selections that are not the user's, and bad requests
res = await call({ ...ASK, ids: [id(1), id(9)] });
ok(res.statusCode === 404 && json(res).details.missing.join() === id(9), 'an id that does not exist (or is not yours) is reported as missing, with a 404');
res = await call({ action: 'fly', ids });
ok(res.statusCode === 400 && json(res).error === 'bad_request' && json(res).message === 'Unknown action.', 'an unknown action is a 400');
res = await call({ action: 'ask', ids: [], question: 'Anything?' });
ok(res.statusCode >= 400 && res.statusCode < 500 && !res.body.startsWith('event:'), 'asking with nothing selected is refused before streaming');
res = await call({}, 'GET');
ok(res.statusCode === 405 && res.headers.allow === 'POST', 'GET is refused with Allow: POST');

quiet(`\n${pass} checks passed`);
