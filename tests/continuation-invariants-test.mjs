// continuationMarks (lib/continuation.js) invariants over many generated transcripts: one mark per line, every cut is paired with a continuation on the next line, only a change of speaker without a pause can be marked, and the lines are never modified.
import assert from 'node:assert/strict';
import { continuationMarks } from '../src/lib/continuation.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

let seed = 4242;
const rand = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const ENDS = ['we left early.', 'is that right?', 'no way!', 'and then…', 'she said "go."', 'we went on', 'and so the', 'because it was'];
const STARTS = ['And then we went.', 'and then we went', 'Okay.', 'so it goes', '"quoted" start'];

let sizes = 0, paired = 0, sameSpeaker = 0, gapped = 0, untouched = 0, lonely = 0, anyMarked = 0;
const T = 200;
for (let t = 0; t < T; t++) {
  const n = 1 + rand(12);
  let clock = 0;
  const lines = Array.from({ length: n }, (_, i) => {
    const start = clock + (rand(3) === 0 ? 0.5 : 0); // sometimes a half-second pause
    const end = start + 1 + rand(3);
    clock = end;
    return { start, end, speaker: `S${rand(3)}`, text: i % 2 ? STARTS[rand(STARTS.length)] : ENDS[rand(ENDS.length)] };
  });
  const before = JSON.stringify(lines);
  const marks = continuationMarks(lines);
  if (marks.length === n) sizes++;
  if (marks.every((m, i) => !m.cut || (i + 1 < n && marks[i + 1].cont))) paired++;
  if (marks.every((m, i) => !m.cont || (i > 0 && marks[i - 1].cut))) lonely++;
  if (marks.every((m, i) => !m.cut || lines[i].speaker !== lines[i + 1].speaker)) sameSpeaker++;
  if (marks.every((m, i) => !m.cut || Math.abs(lines[i + 1].start - lines[i].end) <= 0.05)) gapped++;
  if (JSON.stringify(lines) === before) untouched++;
  if (marks.some((m) => m.cut)) anyMarked++;
}
ok(sizes === T, 'there is exactly one mark per line');
ok(paired === T, 'every cut is followed by a line marked as its continuation');
ok(lonely === T, 'every continuation follows a line marked as cut');
ok(sameSpeaker === T, 'a cut is only ever between two different speakers');
ok(gapped === T, 'a cut is only ever where the next line starts right as the last one ended (within 0.05 s)');
ok(untouched === T, 'the lines are not modified');
ok(anyMarked > 0, 'the generated transcripts do include cuts, so the checks above were exercised');
ok(continuationMarks([]).length === 0, 'no lines gives no marks');
ok(JSON.stringify(continuationMarks([{ start: 0, end: 1, speaker: 'A', text: 'only line' }])) === '[{"cut":false,"cont":false}]', 'a single line is never marked');
console.log(`\n${pass} checks passed`);
