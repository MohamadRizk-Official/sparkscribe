// Lecture insights (server/ai/service.js generateInsights): an "exam point" whose own line does not mention an assessment is
// moved to "worth reviewing" instead of being shown as exam information, and the move is counted as a dropped item.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const lines = [
  'Today we cover how cells make energy from sugar.',
  'This part is important because everything later builds on it.',
  'Remember that the mitochondria sit inside the cell.',
  'For the exam you need to be able to draw the whole cycle.',
  'The cycle starts with a two carbon molecule joining a four carbon one.',
  'We will stop here for today.',
];
const seg = lines.map((t, i) => ({ s: i * 40, e: i * 40 + 35, sp: 'Speaker 1', t }));
const db = memoryStore();
const T = '22222222-3333-4444-8555-666666666666';
db.seed({ id: T, title: 'Cell energy', duration_seconds: 240, transcript_text: 'x', segments: seg });

// capture the usage log lines the service prints, to read how many items were reported as dropped
const real = console.log;
const usage = [];
console.log = (...a) => { const s = a.join(' '); if (s.startsWith('[ai-usage] ')) usage.push(JSON.parse(s.slice(11))); else real(...a); };
let r, m;
try {
  r = await svc.generate(db, { transcriptionId: T, kind: 'insights', recordingType: 'lecture' });
  m = await svc.generate(db, { transcriptionId: T, kind: 'insights', recordingType: 'meeting' });
} finally { console.log = real; }
const c = r.insight.content;
ok(r.insight.status === 'ready', 'the lecture insights were generated');
ok(Array.isArray(c.exam_points) && c.exam_points.length === 1, 'only the line that names the exam stays an exam point');
ok(/exam/i.test(c.exam_points[0].text), 'the exam point is the line that mentions the exam');
ok(Array.isArray(c.worth_reviewing) && c.worth_reviewing.length === 2, 'the two lines that only say "important" and "remember" move to worth reviewing');
ok(c.worth_reviewing.every((w) => !/exam/i.test(w.text)), 'nothing mentioning an exam was demoted');
ok(c.worth_reviewing.every((w) => Array.isArray(w.refs) && w.refs.length === 1), 'a demoted point keeps the line it points at');
ok(c.worth_reviewing.every((w) => Object.keys(w).sort().join() === 'refs,text'), 'a demoted point keeps only its text and refs');
const logged = usage.find((u) => u.feature === 'insights:lecture');
ok(logged && logged.droppedItems >= 2 && logged.groundingPassed === false, 'the two demoted points are counted as dropped items in the usage log');

// the same recording as a meeting never produces exam points or a worth-reviewing list
ok(!('exam_points' in m.insight.content) && !('worth_reviewing' in m.insight.content), 'only lecture insights have exam points and a review list');
console.log(`${pass} checks passed`);
