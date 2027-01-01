// The question sent to the model in "Ask across recordings" (server/ai/across.js promptOf): a recording with a current stored
// overview gets an <orientation> block (summary, then key points cited [R1:line]); a recording without one gets none.
// The prompt is read by wrapping the mock provider's stream call.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const root = new URL('../', import.meta.url).href;
const svc = await import(root + 'server/ai/service.js');
const { getProvider } = await import(root + 'server/ai/provider.js');

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const quiet = console.log; console.log = (...a) => { if (!String(a[0]).startsWith('[ai-usage]')) quiet(...a); };

const U = '11111111-1111-4111-8111-111111111111';
const id = (n) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const seg = (lines) => lines.map(([sp, t], i) => ({ s: i * 20, e: i * 20 + 18, sp, t }));
const db = memoryStore({ userId: U });
db.plan = 'thunder';
db.seed({ id: id(1), user_id: U, created_at: '2026-10-01T10:00:00Z', title: 'Biology Lecture 2', duration_seconds: 60, transcript_text: 'x', recording_type: 'lecture', segments: seg([
  ['Speaker 1', 'Osmosis is the movement of water across a membrane.'],
  ['Speaker 1', 'Mitochondria produce most of the cell energy.'],
]) });
db.seed({ id: id(2), user_id: U, created_at: '2026-10-08T10:00:00Z', title: 'Biology Lecture 5', duration_seconds: 60, transcript_text: 'x', recording_type: 'lecture', segments: seg([
  ['Speaker 1', 'Today we revisit osmosis across a membrane.'],
  ['Speaker 1', 'The exam will compare osmosis and active transport.'],
]) });
// a current overview for the first recording only (source_version 1 matches the seeded transcript version)
db._i.push({ id: 'i-1', transcription_id: id(1), kind: 'overview', recording_type: 'lecture', status: 'ready', error: null, source_version: 1, updated_at: new Date().toISOString(),
  content: { short_summary: 'Water moves across membranes.', key_points: [{ text: 'Osmosis moves water', refs: [0] }] } });

const provider = getProvider();
const prompts = [];
const original = provider.stream.bind(provider);
provider.stream = (req, onDelta) => { prompts.push(req.messages.at(-1).content); return original(req, onDelta); };

await svc.askAcrossRecordings(db, { ids: [id(1), id(2)], question: 'What is osmosis?', userId: U });
const prompt = prompts.at(-1);
ok(typeof prompt === 'string' && prompt.startsWith('2 recordings, oldest first:'), 'the prompt opens with the number of recordings');
const [r1, r2] = prompt.split('<recording label=').slice(1);
ok(r1.startsWith('"R1"') && r2.startsWith('"R2"'), 'the recordings come oldest first, labelled R1 and R2');
ok(r1.includes('<orientation>\nWater moves across membranes.\n[R1:0] Osmosis moves water\n</orientation>'), 'R1 has its summary and its cited key point in an <orientation> block');
ok(!r2.includes('<orientation>'), 'R2, with no stored overview, has no orientation block');
ok(r1.indexOf('<orientation>') < r1.indexOf('<transcript'), 'the orientation comes before the transcript passages');
ok(prompt.trimEnd().endsWith('<question>\nWhat is osmosis?\n</question>'), 'the question closes the prompt');

provider.stream = original;
console.log = quiet;
console.log(`\n${pass} checks passed`);
