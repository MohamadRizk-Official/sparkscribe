// Matching transcript words to aligner word times (src/lib/align-words.js): alignWords maps text words to timed words ignoring case and
// punctuation, and sentenceOnsets gives each sentence the time of its first matched word (null where nothing matched).
import assert from 'node:assert/strict';
import { alignWords, sentenceOnsets } from '../src/lib/align-words.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const same = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };
const t = (w, s) => ({ w, s });

same(alignWords(['hello,', 'World!'], [t('hello'), t('world')]), [0, 1], 'case and punctuation are ignored');
same(alignWords(['a', 'b', 'c'], [t('A'), t('c')]), [0, -1, 1], 'a text word with no counterpart is -1');
same(alignWords([], [t('a')]), [], 'no text words: an empty map');
same(alignWords(['x'], []), [-1], 'no timed words: nothing is matched');
same(alignWords(["don't"], [t("don't")]), [0], 'an apostrophe is part of the word');
same(alignWords(['one', 'two', 'three'], [t('one'), t('extra'), t('two'), t('three')]), [0, 2, 3], 'an extra timed word is skipped over');
ok(alignWords(['aaa'], [t('bbb')])[0] === -1, 'words that differ at the first letter are not matched');
ok(alignWords(['color'], [t('colour')])[0] === 0, 'a near-miss that shares its first letter still matches');

same(sentenceOnsets([{ text: 'hello world.' }, { text: 'foo bar' }], [t('hello', 1), t('world', 1.5), t('foo', 3), t('bar', 3.5)]), [1, 3], 'each sentence takes the time of its first word');
same(sentenceOnsets([{ text: 'hello world.' }, { text: '   ' }, { text: 'foo bar' }], [t('hello', 1), t('world', 1.5), t('foo', 3), t('bar', 3.5)]), [1, null, 3], 'a blank sentence has no onset');
same(sentenceOnsets([{ text: 'a' }], []), [null], 'no timed words: null for every sentence');
same(sentenceOnsets([{ text: 'a' }, { text: 'b' }], null), [null, null], 'missing timed words: null for every sentence');
same(sentenceOnsets([], [t('a', 1)]), [], 'no sentences: nothing to report');
const late = sentenceOnsets([{ text: 'zzz hello there' }], [t('hello', 5), t('there', 5.5)]);
ok(Math.abs(late[0] - 4.75) < 1e-9, 'one unmatched first word moves the onset back a quarter second');

console.log(`\n${pass} checks passed`);
