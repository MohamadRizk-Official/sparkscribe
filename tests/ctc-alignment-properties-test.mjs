// Seeded random properties of forcedAlign, alignParagraph and refineStarts (src/lib/ctc-align.js) over arbitrary letter scores.
// Whatever the audio says, words come back in order inside the clip on the 20 ms grid, letterless words are null, and refined starts only move earlier and never into the previous word.
import assert from 'node:assert/strict';
const C = await import(new URL('../src/lib/ctc-align.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 2024;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };

const vocab = { '<pad>': 0, '|': 1 };
'ABCDEFGHIJKLMNOPQRSTUVWXYZ\''.split('').forEach((c, i) => { vocab[c] = i + 2; });
const V = Object.keys(vocab).length;
const randomLogProbs = (frames) => {
  const lp = new Float32Array(frames * V);
  for (let f = 0; f < frames; f++) {
    let sum = 0; const row = [];
    for (let v = 0; v < V; v++) { const x = Math.exp(rnd() * 6); row.push(x); sum += x; }
    for (let v = 0; v < V; v++) lp[f * V + v] = Math.log(row[v] / sum);
  }
  return lp;
};
const pool = ['hello', 'world', "don't", 'a', 'is', 'okay', '2024', '$$', 'speech', 'to', 'text'];
const onGrid = (x) => Math.abs(x / 0.02 - Math.round(x / 0.02)) < 1e-6;

let cases = 0, lenOk = 0, orderOk = 0, gridOk = 0, nullOk = 0, boundsOk = 0, placedAny = 0;
for (let k = 0; k < 120; k++) {
  const words = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => pool[Math.floor(rnd() * pool.length)]);
  const need = words.reduce((a, w) => a + C.lettersOf(w, vocab).length, 0);
  const frames = need + Math.floor(rnd() * 80) + 6;
  const mode = k % 3 === 0 ? { lead: 'wildcard', gaps: 'wildcard', wildcardLogP: Math.log(0.3) } : {};
  const out = C.forcedAlign(randomLogProbs(frames), frames, vocab, words, mode);
  cases++;
  if (out.length === words.length) lenOk++;
  const placed = out.filter(Boolean);
  if (placed.length || need === 0) placedAny++;
  if (placed.every((x, i) => x.e > x.s && (!i || x.s >= placed[i - 1].e - 1e-9))) orderOk++;
  if (placed.every((x) => onGrid(x.s) && onGrid(x.e))) gridOk++;
  if (words.every((w, i) => (C.lettersOf(w, vocab).length === 0) === (out[i] === null))) nullOk++;
  if (placed.every((x) => x.s >= 0 && x.e <= frames * 0.02 + 1e-9)) boundsOk++;
}
ok(placedAny === cases, 'every random case with letters in it placed its words');
ok(lenOk === cases, 'forcedAlign returns one entry per input word');
ok(orderOk === cases, 'placed words are in order and never overlap, whatever the scores (also with wildcard lead and gaps)');
ok(gridOk === cases, 'word times lie on the 20 ms frame grid');
ok(boundsOk === cases, 'word times stay inside the clip');
ok(nullOk === cases, 'a word is null exactly when it has no letter the model knows');

// too few frames for the letters: nothing is placed, and no error
{
  const words = ['hello', 'world'], frames = 5;
  const out = C.forcedAlign(randomLogProbs(frames), frames, vocab, words);
  ok(out.length === 2 && out.every((x) => x === null), 'a clip with fewer frames than letters places nothing');
}

// the sum of the word text round-trips: each placed word keeps the text it was given
{
  const words = ['One', 'two', '42', 'three'], frames = 200;
  const out = C.forcedAlign(randomLogProbs(frames), frames, vocab, words);
  ok(out[0].w === 'One' && out[1].w === 'two' && out[2] === null && out[3].w === 'three', 'words keep their original spelling and a number between words does not break the others');
}

// ---- refineStarts
let moved = 0, never = 0, notBefore = 0, endsKept = 0, n = 0;
for (let k = 0; k < 150; k++) {
  const words = [];
  let t = rnd();
  for (let i = 0; i < 6; i++) { const d = 0.1 + rnd() * 0.6; words.push(rnd() < 0.1 ? null : { w: 'x' + i, s: t, e: t + d }); t += d + rnd() * 0.5; }
  const score = Float32Array.from({ length: Math.ceil((t + 1) / 0.02) }, () => rnd() * 8 - 5);
  const before = JSON.stringify(words);
  const out = C.refineStarts(words, score, 0, C.ONSET_SETTINGS);
  n++;
  if (JSON.stringify(words) === before) never++; // input untouched
  const real = out.map((w, i) => w && { w, o: words[i] }).filter(Boolean);
  if (real.every(({ w, o }) => w.s <= o.s + 1e-9)) notBefore++;
  if (real.every(({ w, o }) => w.e === o.e && w.w === o.w)) endsKept++;
  if (real.some(({ w, o }) => w.s < o.s - 1e-9)) moved++;
  if (out.length !== words.length || !out.every((w, i) => (w === null) === (words[i] === null))) assert.fail('nulls must stay where they were');
}
ok(never === n, 'refineStarts does not change the words passed in');
ok(notBefore === n, 'with the shipped onset settings a refined start is never later than the aligned start');
ok(endsKept === n, 'only starts change: ends and text are kept');
{
  const w = [{ w: 'a', s: 1, e: 1.5 }], score = new Float32Array(200).fill(-9);
  score[52] = 5; // 1.04 s: inside the default 0.06 s look-ahead, outside the shipped one
  ok(C.refineStarts(w, score, 0)[0].s === 1.04 && C.refineStarts(w, score, 0, C.ONSET_SETTINGS)[0].s === 1, 'only the default look-ahead of 0.06 s may place a start later than aligned; the shipped settings do not');
}
ok(moved > 20, `random onset scores really move some starts (${moved} of ${n} runs)`);
{
  const w = [{ w: 'a', s: 1, e: 1.3 }, { w: 'b', s: 1.4, e: 1.9 }];
  const score = new Float32Array(200).fill(-9);
  score[20] = 6; // an onset at 0.4 s, far before both words
  const r = C.refineStarts(w, score, 0, { back: 0.6, ahead: 0, min: -1, pick: 'last' });
  ok(r[0].s === 0.4 && r[1].s === 1.4, 'the second word cannot reach back past the end of the first (an onset at 0.4 s only moves the first word)');
  ok(C.refineStarts(w, score, 0, { back: 0.6, ahead: 0, min: -1, pick: 'last' })[0].s < w[0].e - 0.019, 'a start always stays at least one frame before the word\'s own end');
}

console.log(`\n${pass} checks passed`);
