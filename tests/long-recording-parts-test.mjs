// Very long recordings (server/ai/service.js analyze): a transcript too big for one prompt is analysed part by part and the
// partial results are merged in one more call, while a short one needs a single call. The calls are read from the usage log.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const real = console.log;
const usage = [];
const capture = async (fn) => {
  usage.length = 0;
  console.log = (...a) => { const s = a.join(' '); if (s.startsWith('[ai-usage] ')) usage.push(JSON.parse(s.slice(11))); else real(...a); };
  try { return await fn(); } finally { console.log = real; }
};

const db = memoryStore();
const sentence = 'The committee reviewed the budget for the new building and agreed to revisit the timeline after the survey results arrive. ';
// ~300 characters per line x 1,000 lines is ~94k tokens, more than one 80k-token part holds
const big = Array.from({ length: 1000 }, (_, i) => ({ s: i * 10, e: i * 10 + 9, sp: `Speaker ${(i % 2) + 1}`, t: `Point ${i}. ${sentence}${sentence}`.slice(0, 300) }));
const small = big.slice(0, 8);
const LONG = '33333333-4444-4555-8666-777777777777';
const SHORT = '44444444-5555-4666-8777-888888888888';
db.seed({ id: LONG, title: 'All-day hearing', duration_seconds: 10000, transcript_text: 'x', segments: big });
db.seed({ id: SHORT, title: 'Quick chat', duration_seconds: 80, transcript_text: 'x', segments: small });

await capture(() => svc.generate(db, { transcriptionId: SHORT, kind: 'notes', recordingType: 'meeting' }));
ok(usage.length === 1 && usage[0].task === 'notes', 'a short recording is analysed in a single call');

const r = await capture(() => svc.generate(db, { transcriptionId: LONG, kind: 'notes', recordingType: 'meeting' }));
const tasks = usage.map((u) => u.task);
ok(r.insight.status === 'ready', 'a long recording still produces a ready result');
ok(tasks.length === 3, `a long recording takes one call per part plus one merge call (saw ${tasks.join(', ')})`);
ok(tasks.slice(0, 2).every((t) => t === 'notes') && tasks[2] === 'notes:merge', 'the two parts are analysed first, then the merge call runs last');
ok(usage.every((u) => u.feature === 'notes:meeting' && u.transcriptionId === LONG), 'all the calls are metered under the one notes action for that recording');
console.log(`${pass} checks passed`);
