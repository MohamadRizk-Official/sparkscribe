// alignWords / sentenceOnsets (lib/align-words.js): empty inputs, punctuation-insensitive matching and the per-word back-off for a sentence whose first words are unmatched.
import assert from 'node:assert/strict';
import { alignWords, sentenceOnsets } from '../src/lib/align-words.js';

let pass = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const t = (...ws) => ws.map(([w, s]) => ({ w, s }));

eq(alignWords([], t(['a', 0])), [], 'no text words: an empty map');
eq(alignWords(['a', 'b'], []), [-1, -1], 'no timed words: every text word is unmatched');
eq(alignWords(['Hello,', 'World!'], t(['hello', 0], ['world', 0.5])), [0, 1], 'case and punctuation are ignored');
eq(alignWords(['a', 'b', 'c'], t(['a', 0], ['x', 1], ['b', 2], ['c', 3])), [0, 2, 3], 'an extra timed word is skipped over');
eq(alignWords(['a', 'x', 'b'], t(['a', 0], ['b', 1])), [0, -1, 1], 'a text word with no counterpart gets -1');
ok(alignWords(['one', 'two', 'three'], t(['one', 0], ['two', 1], ['three', 2])).every((v, i) => v === i), 'identical text maps to the same positions');
const m = alignWords(['b', 'a', 'c'], t(['a', 0], ['b', 1], ['c', 2]));
ok(m.filter((v) => v >= 0).every((v, i, arr) => i === 0 || v > arr[i - 1]), 'matches never cross: the mapped positions only go forward');

eq(sentenceOnsets([{ text: 'a' }], []), [null], 'no timed words: every sentence has no onset');
eq(sentenceOnsets([], t(['a', 0])), [], 'no sentences: nothing returned');
eq(sentenceOnsets([{ text: '   ' }], t(['a', 0])), [null], 'a blank sentence list gives null');
eq(sentenceOnsets([{ text: 'one two' }, { text: 'three four' }], t(['one', 1], ['two', 1.5], ['three', 3], ['four', 3.5])), [1, 3], 'each sentence takes the time of its first matched word');
const o = sentenceOnsets([{ text: 'zzz two three' }], t(['two', 10], ['three', 10.5]));
ok(Math.abs(o[0] - 9.75) < 1e-9, 'one unmatched leading word moves the onset back by 0.25 s');
eq(sentenceOnsets([{ text: 'qqq' }], t(['hello', 4])), [null], 'a sentence with nothing matched has no onset');
console.log(`\n${pass} checks passed`);
