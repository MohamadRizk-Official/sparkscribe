// splitSentences (src/lib/breath.js): abbreviations, decimals, quotes and ellipses do not end a sentence early.
import assert from 'node:assert/strict';
import { splitSentences } from '../src/lib/breath.js';

let pass = 0;
const texts = (s) => splitSentences(s).map((p) => p.text.trim());
const eq = (input, want, msg) => { assert.deepEqual(texts(input), want, msg); pass++; console.log('ok -', msg); };

eq('Dr. Smith paid 3.5 dollars. Fine! Really?… Yes.', ['Dr. Smith paid 3.5 dollars.', 'Fine!', 'Really?…', 'Yes.'], 'a title, a decimal, a bang and an ellipsis split into four sentences');
eq('e.g. this works. ok', ['e.g. this works.', 'ok'], 'e.g. stays with what follows');
eq('He said "stop." Then left', ['He said "stop."', 'Then left'], 'a closing quote stays with its sentence');
eq('One sentence without an ending', ['One sentence without an ending'], 'text without final punctuation is one sentence');
eq('Mr. and Mrs. Jones left. Bye.', ['Mr. and Mrs. Jones left.', 'Bye.'], 'Mr. and Mrs. do not end a sentence');

const parts = splitSentences('First one. Second one.');
assert.equal(parts[0].at, 0); pass++; console.log('ok - the first sentence starts at offset 0');
assert.equal(parts[1].at, 'First one. '.length); pass++; console.log('ok - each sentence reports its character offset');
assert.equal('First one. Second one.'.slice(parts[1].at), 'Second one.'); pass++; console.log('ok - the offset points at the sentence in the original text');

assert.deepEqual(splitSentences(''), [{ text: '', at: 0 }]); pass++; console.log('ok - empty text gives one empty sentence');
assert.deepEqual(splitSentences(null), [{ text: '', at: 0 }]); pass++; console.log('ok - null text gives one empty sentence');
assert.equal(splitSentences('A. B. C.').map((p) => p.text).join(''), 'A. B. C.'); pass++; console.log('ok - joining the sentences gives back the text');

console.log(`\n${pass} checks passed`);
