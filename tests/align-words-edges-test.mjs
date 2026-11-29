// Edge cases of lib/align-words.js: alignWords (spelling-diff match of text words to timed words) and sentenceOnsets.
import assert from 'node:assert/strict';
import { alignWords, sentenceOnsets } from '../src/lib/align-words.js';

let pass = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };
const t = (w, s) => ({ w, s, e: s + 0.3 });

eq(alignWords([], [t('a', 0)]), [], 'no text words gives an empty map');
eq(alignWords(['a', 'b'], []), [-1, -1], 'no timed words leaves every text word unmatched');
eq(alignWords(['Hello,', 'WORLD!'], [t('hello', 1), t('world', 2)]), [0, 1], 'case and punctuation are ignored when matching');
eq(alignWords(['a', 'x', 'b'], [t('a', 0), t('b', 1)]), [0, -1, 1], 'a text word the aligner never heard stays -1');
eq(alignWords(['a', 'b'], [t('a', 0), t('zz', 0.5), t('b', 1)]), [0, 2], 'an extra timed word is skipped over');

eq(sentenceOnsets([], [t('a', 0)]), [], 'no sentences gives no onsets');
eq(sentenceOnsets([{ text: 'a b' }], []), [null], 'no timed words gives null onsets');
eq(sentenceOnsets([{ text: '  ' }], [t('a', 0)]), [null], 'a blank-only paragraph gives null onsets');
eq(sentenceOnsets([{ text: 'Hello there.' }, { text: 'Good day.' }], [t('hello', 1), t('there', 1.5), t('good', 3), t('day', 3.5)]), [1, 3], 'each sentence takes the time of its first matched word');
eq(sentenceOnsets([{ text: 'qqq www.' }, { text: 'Good day.' }], [t('good', 3), t('day', 3.5)]), [null, 3], 'a sentence with no matched word is null');
eq(sentenceOnsets([{ text: 'Foo Good day.' }], [t('good', 3), t('day', 3.5)]), [2.75], 'a skipped leading word moves the onset back a quarter second');
console.log(`${pass} checks passed`);
