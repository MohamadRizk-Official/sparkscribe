// The combined study guide across recordings (POST /api/across action "guide", server/ai/across.js) end to end with the in-memory store and the mock AI provider.
// It needs each recording's own study map first (prepared through /api/tools "prepare"), builds themes, definitions and sources that name their recording
// and line, keeps the chosen focus (anything but "exam" is "balanced"), is saved so history counts it, and when the model call fails the answer is a plain
// 502 with a safe message and nothing is saved.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'AI_MOCK_FAIL']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
delete process.env.AI_LIMITS_REQUIRED;
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const db = memoryStore();
db.plan = 'thunder';
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: '11111111-1111-4111-8111-111111111111' }, db }) };
const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const lines = ['Mitosis is the process where one cell divides into two identical cells.', 'Before it divides the cell copies all of its chromosomes first.',
  'Meiosis is different because it makes cells with half the chromosomes.', 'Those cells are called gametes and they are used in reproduction.'];
const talk = (n) => ({ id: id(n), title: `Talk ${n}`, duration_seconds: 300, transcript_text: 'x', created_at: `2026-0${n}-01T10:00:00Z`, recording_type: 'lecture',
  segments: lines.map((t, i) => ({ s: i * 10, e: i * 10 + 9, sp: 'Speaker 1', t: `${t} (${n})` })) });
db.seed(talk(1)); db.seed(talk(2));
const ids = [id(1), id(2)];

const quiet = console.log, quietErr = console.error;
const tools = (await import(new URL('../api/tools.js', import.meta.url).href)).default;
const across = (await import(new URL('../api/across.js', import.meta.url).href)).default;
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
async function call(handler, body) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader() {}, write(s) { this.body += s; }, flushHeaders() {}, end(s) { if (s) this.body += s; } };
  console.log = () => {}; console.error = () => {};
  try { await handler({ method: 'POST', url: '/x', headers: { 'x-dev-harness': '1' }, body }, res); } finally { console.log = quiet; console.error = quietErr; }
  return { status: res.statusCode, json: JSON.parse(res.body) };
}
const guides = async () => (await call(across, { action: 'history' })).json.sets.reduce((n, s) => n + s.guides, 0);

// ---- before the maps exist
let r = await call(across, { action: 'guide', ids });
ok(r.status === 409 && r.json.error === 'needs_maps' && r.json.details.needs.join() === ids.join(), 'with no study maps, the guide asks for them first and names the recordings');
for (const i of ids) await call(tools, { transcriptionId: i, action: 'prepare' });
r = await call(across, { action: 'status', ids });
ok(r.json.recordings.every((x) => x.hasMap === true), 'after "prepare" each recording reports its study map');

// ---- the guide
r = await call(across, { action: 'guide', ids, focus: 'exam', requestId: 'g1' });
ok(r.status === 200 && r.json.saved === true && r.json.dropped >= 0, 'with the maps in place the guide is written and saved');
const g = r.json.item;
ok(g.kind === 'guide' && g.question === null && g.content.focus === 'exam', 'it is a guide (no question) with the focus that was asked for');
ok(typeof g.content.overview === 'string' && g.content.themes.length >= 1 && g.content.definitions.length >= 1, 'it has an overview, themes and definitions');
const sources = g.content.themes.flatMap((t) => t.sources);
ok(sources.length > 0 && sources.every((s) => /^R\d+$/.test(s.label) && ids.includes(s.transcriptionId) && s.title.startsWith('Talk') && Number.isInteger(s.line) && s.available === true), 'every source names its recording (label, id, title), the line and whether it can still be opened');
ok(g.content.themes.some((t) => t.recordings.length === 2 && t.comparison), 'a theme taught in both recordings carries a comparison, and says which recordings');
ok(g.content.themes.filter((t) => t.recordings.length === 1).every((t) => t.comparison === null), 'a theme from one recording has nothing to compare');
ok(g.content.recurring === g.content.themes.filter((t) => t.recordings.length >= 2).length && g.content.recurring >= 1, 'the guide counts the themes that recur in more than one recording');

r = await call(across, { action: 'guide', ids, focus: 'anything else' });
ok(r.json.item.content.focus === 'balanced', 'any focus other than "exam" is balanced');
ok(await guides() === 2, 'history counts both saved guides ("g1" is not a UUID, so it is not used as the request id)');

// ---- a request id that is a UUID saves once; anything else is replaced by a fresh id
const rid = '33333333-3333-4333-8333-333333333333';
const beforeDup = await guides();
const d1 = (await call(across, { action: 'guide', ids, requestId: rid })).json.item;
const d2 = (await call(across, { action: 'guide', ids, requestId: rid })).json.item;
ok(d1.id === d2.id && await guides() === beforeDup + 1, 'the same UUID request id sent twice saves one guide and returns the same item id');
const n1 = (await call(across, { action: 'guide', ids, requestId: 'not-a-uuid' })).json.item;
const n2 = (await call(across, { action: 'guide', ids, requestId: 'not-a-uuid' })).json.item;
ok(n1.id !== n2.id, 'a request id that is not a UUID is ignored: each call saves its own guide');

// ---- the model fails: a plain, safe error, nothing saved
const before = await guides();
process.env.AI_MOCK_FAIL = '1';
r = await call(across, { action: 'guide', ids, focus: 'exam', requestId: 'g-fail' });
delete process.env.AI_MOCK_FAIL;
ok(r.status === 502 && r.json.error === 'ai_error' && /combined study guide couldn't be written/.test(r.json.message), 'a failed model call is a 502 with a plain message');
ok(!/Mock provider failure/.test(JSON.stringify(r.json)), 'and the provider\'s own error text is not passed on');
ok(await guides() === before, 'nothing was saved for the failed guide');
r = await call(across, { action: 'guide', ids });
ok(r.status === 200, 'the next try works');

quiet(`\n${pass} checks passed`);
