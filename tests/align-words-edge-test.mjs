// alignWords and sentenceOnsets (src/lib/align-words.js): matching transcript text to the aligner's timed words.
import assert from 'node:assert/strict';
import { alignWords, sentenceOnsets } from '../src/lib/align-words.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };
const W = (w, s) => ({ w, s, e: s + 1 });

same(alignWords(['The', 'cat!', 'sat'], [W('the', 0), W('cat', 1), W('sat', 2)]), [0, 1, 2], 'case and punctuation are ignored when matching');
same(alignWords(['a', 'b', 'c'], [W('a', 0), W('c', 2)]), [0, -1, 1], 'a word with no counterpart maps to -1');
same(alignWords(['x'], []), [-1], 'no timed words maps everything to -1');
same(alignWords([], []), [], 'no words gives an empty map');
same(alignWords(['hello'], [W('hello', 0), W('hello', 1)]).length, 1, 'the map has one entry per text word');

const timed = [W('hello', 1), W('there', 2), W('bye', 5), W('now', 6)];
same(sentenceOnsets([{ text: 'Hello there.' }, { text: 'Bye now.' }], timed), [1, 5], 'each sentence starts at its first matched word');
same(sentenceOnsets([{ text: 'Hello there.' }], []), [null], 'no timed words gives null onsets');
same(sentenceOnsets([{ text: 'qq' }], [W('zzzz', 4)]), [null], 'a sentence with nothing matched is null');
same(sentenceOnsets([{ text: 'Zed yes.' }], [W('yes', 4)]), [3.75], 'a skipped first word moves the onset back a quarter second');
same(sentenceOnsets([], timed), [], 'no sentences gives no onsets');

console.log(`\n${pass} checks passed`);
