// The word alignment behind WER and CER (src/lib/metrics.js align, wer, cer) on generated word lists: the number of edits equals an independently
// written edit distance, the operations replay both texts exactly, the counts add up, swapping the two texts swaps deletions and insertions,
// the distance obeys the triangle rule, and a text against itself costs nothing. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
import { align, wer, cer, words } from '../src/lib/metrics.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 99;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const vocab = ['the', 'a', 'of', 'cell', 'energy', 'membrane', 'protein', 'water', 'is', 'are'];
const list = (n) => Array.from({ length: n }, () => vocab[Math.floor(rnd() * vocab.length)]);

// a second, simpler way to get the edit distance: two rows
const lev = (a, b) => {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};

let bad = '';
const fail = (m) => { if (!bad) bad = m; };
const pairs = [];
for (let i = 0; i < 300; i++) {
  const a = list(Math.floor(rnd() * 14)), b = rnd() < 0.3 ? a.map((w) => (rnd() < 0.2 ? 'zzz' : w)) : list(Math.floor(rnd() * 14));
  pairs.push([a, b]);
  const r = align(a, b);
  if (r.S + r.D + r.I !== lev(a, b)) fail(`pair ${i}: ${r.S + r.D + r.I} edits, distance ${lev(a, b)}`);
  if (r.C + r.S + r.D !== a.length || r.N !== a.length) fail(`pair ${i}: reference counts`);
  if (r.C + r.S + r.I !== b.length) fail(`pair ${i}: hypothesis counts`);
  const refBack = r.ops.filter((o) => o.op !== 'ins').map((o) => o.ref), hypBack = r.ops.filter((o) => o.op !== 'del').map((o) => o.hyp);
  if (refBack.join() !== a.join() || hypBack.join() !== b.join()) fail(`pair ${i}: operations do not replay the texts`);
  if (r.ops.some((o) => (o.op === 'ok') !== (o.ref === o.hyp) && o.op !== 'ins' && o.op !== 'del')) fail(`pair ${i}: ok/sub mislabelled`);
  const s = align(b, a);
  if (s.D !== r.I || s.I !== r.D || s.S !== r.S || s.C !== r.C) fail(`pair ${i}: swapping the texts does not swap deletions and insertions`);
  if (JSON.stringify(align(a, b)) !== JSON.stringify(r)) fail(`pair ${i}: not repeatable`);
  if (!a.length && !b.length && r.ops.length) fail('empty vs empty has operations');
}
ok(bad === '', `300 generated pairs: edits equal the edit distance, operations replay both texts, counts add up, swapping swaps D and I${bad ? ' - ' + bad : ''}`);

bad = '';
for (let i = 0; i < 200; i++) {
  const a = list(Math.floor(rnd() * 10)), b = list(Math.floor(rnd() * 10)), c = list(Math.floor(rnd() * 10));
  const d = (x, y) => lev(x, y);
  if (d(a, c) > d(a, b) + d(b, c)) fail(`triangle rule broken at ${i}`);
  if (d(a, a) !== 0) fail('a text differs from itself');
  if (Math.abs(a.length - b.length) > d(a, b)) fail('distance smaller than the difference in length');
  if (d(a, b) > Math.max(a.length, b.length)) fail('distance larger than the longer text');
}
ok(bad === '', 'the edit distance obeys the triangle rule, is zero for equal texts and lies between the length difference and the longer length');

bad = '';
for (const [a, b] of pairs.slice(0, 100)) {
  const A = a.join(' '), B = b.join(' ');
  const r = wer(A, B);
  const expected = a.length ? lev(a, b) / a.length : (b.length ? 1 : 0);
  if (Math.abs(r.wer - expected) > 1e-12) fail(`wer ${r.wer} vs ${expected} for "${A}" / "${B}"`);
  if (wer(A, A).wer !== 0) fail('same text has a rate');
  const c = cer(A, B);
  const ca = [...A.replace(/\s+/g, '')], cb = [...B.replace(/\s+/g, '')];
  const ce = ca.length ? lev(ca, cb) / ca.length : (cb.length ? 1 : 0);
  if (Math.abs(c.cer - ce) > 1e-12) fail(`cer ${c.cer} vs ${ce}`);
}
ok(bad === '', 'wer and cer equal the edits divided by the reference length, and are 1 for a reference of nothing against something');
ok(wer('', '').wer === 0 && wer('', 'x').wer === 1 && wer('', 'x y z').wer === 1, 'with an empty reference the rate is 0 for nothing and 1 for anything');
ok(wer('a b', '').wer === 1 && wer('a b', 'a b c d').wer === 1, 'deleting every word, or adding as many words as there are, is a rate of 1');
ok(wer('a b', 'a b c d e f').wer === 2, 'a rate can be above 1 when the text has many extra words');
ok(wer('The  Cell, IS here.', 'the cell is here').wer === 0, 'case, punctuation and extra spaces do not count');
ok(words('  One,   two!  ').join('|') === 'one|two', 'words() lower-cases and drops punctuation');
const long = list(600), longB = long.map((w, i) => (i % 10 === 0 ? 'zzz' : w));
ok(align(long, longB).S === 60, 'a 600-word text with every tenth word changed has 60 substitutions');

console.log(`\n${pass} checks passed`);
