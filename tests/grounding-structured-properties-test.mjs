// groundStructured (server/ai/grounding.js) on generated model results: whatever the model returns, what is kept has only real lines in its
// references (sorted, no repeats, at most five), every quote and every piece of evidence appears word for word in the cited lines or their
// neighbours (checked here with a second, simpler comparison), nothing without a reference is left, the dropped count is the number of items
// removed, grounding twice changes nothing, and the input is not changed. A fixed seed makes every run identical.
// (A null ref is read as line 0, a known gap: docs/FOUND-ISSUES.md #2. The generated refs include null; line 0 exists here, so the rules above still hold.)
import assert from 'node:assert/strict';
import { groundStructured, cleanRefs } from '../server/ai/grounding.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 60606;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const lineWords = ['budget', 'deadline', 'Friday', 'approved', 'exam', 'chapter', 'lab', 'report', 'grade', 'meeting', 'plan', 'review'];
const segments = Array.from({ length: 40 }, (_, i) => ({ id: i * 2, start: i * 5, end: i * 5 + 4, speaker: 'S1', text: `Line ${i} says ${pick(lineWords)} and ${pick(lineWords)}, then ${pick(lineWords)}!` }));
const byId = new Map(segments.map((s) => [s.id, s]));
const flat = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const hay = (refs) => flat([...new Set(refs.flatMap((r) => [r - 1, r, r + 1]))].filter((i) => byId.has(i)).sort((a, b) => a - b).map((i) => byId.get(i).text).join(' '));

const makeQuote = () => {
  const s = pick(segments), w = s.text.split(' ');
  const a = Math.floor(rnd() * (w.length - 2));
  const q = rnd() < 0.55 ? w.slice(a, a + 2 + Math.floor(rnd() * 3)).join(' ') : pick(['not in the recording at all', 'x', '', 'Line 99 invented words']);
  return { quote: q, refs: rnd() < 0.8 ? [s.id] : [pick([1, 3, 99, 1000, -2])] };
};
const makeItem = () => {
  const r = rnd();
  if (r < 0.3) return { ...makeQuote(), speaker: 'S1' };
  if (r < 0.5) { const q = makeQuote(); return { text: 'decision', evidence: q.quote, refs: q.refs }; }
  if (r < 0.8) return { text: 'point ' + Math.floor(rnd() * 99), refs: Array.from({ length: Math.floor(rnd() * 8) }, () => pick([0, 2, 4, 6, 8, 78, 99, '4', 'x', null, 2.5, -1])) };
  return { text: '  padded text  ', note: pick(['a', 'b']) };
};
const makeContent = () => ({ summary: ' A summary. ', points: Array.from({ length: Math.floor(rnd() * 6) }, makeItem), decisions: { items: Array.from({ length: Math.floor(rnd() * 4) }, makeItem) }, count: 3, flag: true, none: null });
const countItems = (v) => (Array.isArray(v) ? v.reduce((t, x) => t + countItems(x) + 0, v.length) : v && typeof v === 'object' ? Object.values(v).reduce((t, x) => t + countItems(x), 0) : 0);
const allObjects = (v, out = []) => { if (Array.isArray(v)) v.forEach((x) => allObjects(x, out)); else if (v && typeof v === 'object') { out.push(v); Object.values(v).forEach((x) => allObjects(x, out)); } return out; };

let bad = '', kept = 0, droppedTotal = 0;
const fail = (m) => { if (!bad) bad = m; };
for (let i = 0; i < 1500; i++) {
  const content = makeContent();
  const copy = JSON.stringify(content);
  const { content: out, dropped } = groundStructured(content, segments);
  if (JSON.stringify(content) !== copy) fail(`${i}: the input changed`);
  for (const o of allObjects(out)) {
    if ('refs' in o) {
      if (!o.refs.length || o.refs.length > 5) fail(`${i}: ${o.refs.length} refs`);
      if (o.refs.some((r) => !byId.has(r))) fail(`${i}: a ref to a line that does not exist ${JSON.stringify(o.refs)}`);
      if (o.refs.some((r, k) => k && r <= o.refs[k - 1])) fail(`${i}: refs not sorted and unique ${JSON.stringify(o.refs)}`);
      for (const f of ['quote', 'evidence']) if (f in o) {
        const q = flat(o[f]);
        if (q.split(' ').length < 2 || !hay(o.refs).includes(q)) fail(`${i}: ${f} ${JSON.stringify(o[f])} is not in the cited lines`);
      }
    } else if ('quote' in o || 'evidence' in o) fail(`${i}: a quote or evidence without a reference was kept`);
  }
  const before = allObjects(content).filter((o) => 'refs' in o || 'quote' in o || 'evidence' in o).length;
  const after = allObjects(out).filter((o) => 'refs' in o || 'quote' in o || 'evidence' in o).length;
  if (before - after !== dropped) fail(`${i}: dropped ${dropped} but ${before - after} items went`);
  const twice = groundStructured(out, segments);
  if (JSON.stringify(twice.content) !== JSON.stringify(out) || twice.dropped !== 0) fail(`${i}: a second grounding changed the result`);
  if (out.summary !== 'A summary.' || out.count !== 3 || out.flag !== true || out.none !== null) fail(`${i}: plain values changed: ${JSON.stringify([out.summary, out.count, out.flag, out.none])}`);
  kept += after; droppedTotal += dropped;
}
ok(bad === '', `1500 generated results (${kept} grounded items kept, ${droppedTotal} dropped): refs real, sorted and at most five; quotes and evidence verbatim; dropped count right; stable on a second run${bad ? ' - ' + bad : ''}`);
ok(kept > 1000 && droppedTotal > 1000, 'the run kept and dropped plenty of items');

const r = groundStructured({ a: [{ quote: 'says budget', refs: [2, 2, 2] }] }, [{ id: 2, text: 'Everyone says budget today' }]);
ok(r.content.a.length === 1 && r.content.a[0].refs.join() === '2' && r.dropped === 0, 'a quote found in its line is kept with its repeated refs merged');
ok(groundStructured({ a: [{ quote: 'budget', refs: [2] }] }, [{ id: 2, text: 'budget' }]).dropped === 1, 'a one-word quote is not accepted as a quote');
ok(groundStructured({ a: [{ quote: 'says budget', refs: [3] }] }, [{ id: 2, text: 'Everyone says budget' }, { id: 3, text: 'next' }]).dropped === 0, 'a quote may run into the line before the cited one');
ok(groundStructured({ a: [{ quote: 'says budget', refs: [9] }] }, [{ id: 2, text: 'Everyone says budget' }]).dropped === 1, 'a reference to a line that is far away drops the item');
ok(cleanRefs([5, 3, 3, '4', 1, 2, 9, 8], () => true).join() === '1,2,3,4,5', 'cleanRefs keeps the first five distinct ids and sorts them');
ok(cleanRefs('x', () => true).length === 0 && cleanRefs(undefined, () => true).length === 0, 'refs that are not a list give none');

console.log(`\n${pass} checks passed`);
