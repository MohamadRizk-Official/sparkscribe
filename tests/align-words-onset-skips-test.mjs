// sentenceOnsets (src/lib/align-words.js): when a sentence's first words are not found, the onset moves back 0.25 s a word.
import assert from 'node:assert/strict';
import { sentenceOnsets } from '../src/lib/align-words.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const timed = [['hello', 1, 1.4], ['there', 1.5, 1.9], ['again', 3, 3.4]].map(([w, s, e]) => ({ w, s, e }));

assert.deepEqual(sentenceOnsets([{ text: 'Hello there.' }, { text: 'Again' }], timed), [1, 3]); pass++; console.log('ok - each sentence starts at its first matched word');
ok(sentenceOnsets([{ text: 'Zzz Again' }], timed)[0] === 2.75, 'one unmatched leading word moves the onset back 0.25 s');
ok(sentenceOnsets([{ text: 'Zzz Yyy Again' }], timed)[0] === 2.5, 'two unmatched leading words move it back 0.5 s');
ok(sentenceOnsets([{ text: 'xx yy' }], timed)[0] === null, 'a sentence with no matched word has no onset');
ok(sentenceOnsets([{ text: 'a' }], [])[0] === null, 'no timed words gives null');
ok(sentenceOnsets([{ text: 'a' }], undefined)[0] === null, 'missing timed words gives null');
assert.deepEqual(sentenceOnsets([], timed), []); pass++; console.log('ok - no sentences gives an empty list');
assert.deepEqual(sentenceOnsets([{ text: '   ' }], timed), [null]); pass++; console.log('ok - a blank sentence has no onset');
ok(sentenceOnsets([{ text: 'Hello there.' }, { text: 'Again' }], timed).length === 2, 'there is one onset per sentence');

console.log(`\n${pass} checks passed`);
