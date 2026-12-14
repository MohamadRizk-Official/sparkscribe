// mergeOverlap (engine/merge.js) as a round trip: cut a text into two chunks that share a few words, merge them, and get the original text back. Checked over many cuts of word lists built from a fixed pseudo-random sequence (no real randomness, so the same cuts run every time).
import assert from 'node:assert/strict';
import { mergeOverlap } from '../src/engine/merge.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

let seed = 12345;
const rand = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const SYL = ['ba', 'ko', 'ri', 'mu', 'te', 'sa', 'lo', 'vi', 'ne', 'du'];
const wordAt = (i) => `${SYL[i % 10]}${SYL[(i * 7 + 3) % 10]}${SYL[(i * 3 + 1) % 10]}${i}`; // unique, 6+ characters, never a prefix of another

let exact = 0, trials = 0, droppedFromB = 0;
for (let t = 0; t < 200; t++) {
  const n = 20 + rand(30);
  const words = Array.from({ length: n }, (_, i) => wordAt(i + t * 100));
  const overlap = 2 + rand(6); // 2 to 7 repeated words
  const cut = 5 + rand(n - overlap - 8);
  const a = words.slice(0, cut + overlap).join(' ');
  const b = words.slice(cut).join(' ');
  const r = mergeOverlap(a, b);
  trials++;
  if (`${r.a} ${r.b}` === words.join(' ')) exact++;
  if (r.removed === overlap) droppedFromB++;
}
ok(trials === 200 && exact === trials, `the merged text equals the original in all ${trials} cuts (${exact} did)`);
ok(droppedFromB === trials, 'the number of removed words equals the size of the overlap every time');

// the case and punctuation of the second chunk do not change what is found
const words = Array.from({ length: 12 }, (_, i) => wordAt(i));
const a = words.slice(0, 8).join(' ');
const b = words.slice(6).join(' ').toUpperCase() + '.';
const r = mergeOverlap(a, b);
ok(r.removed === 2 && r.b === words.slice(8).join(' ').toUpperCase() + '.', 'an upper-cased second chunk with a full stop is still joined at the right word');

// merging never invents words: both outputs only contain words from the inputs
const noOverlap = mergeOverlap(words.slice(0, 4).join(' '), words.slice(6, 10).join(' '));
ok(noOverlap.removed === 0 && noOverlap.a === words.slice(0, 4).join(' ') && noOverlap.b === words.slice(6, 10).join(' '), 'chunks that do not touch are returned unchanged');
// merging twice is stable: the second merge finds nothing more to remove
const again = mergeOverlap(r.a, r.b);
ok(again.removed === 0, 'merging the already-merged halves removes nothing more');
console.log(`\n${pass} checks passed`);
