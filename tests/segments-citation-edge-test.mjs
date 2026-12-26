// Citation helpers in src/lib/segments.js: citedIds, splitCitations, estimateTokens, modelLine.
import assert from 'node:assert/strict';
import { citedIds, splitCitations, estimateTokens, modelLine } from '../src/lib/segments.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

same(citedIds('See [3] and [12, 15].'), [3, 12, 15], 'single and grouped citations');
same(citedIds('[4][4][2]'), [4, 2], 'duplicates are dropped, first-seen order kept');
same(citedIds('no citations here'), [], 'no citations gives an empty list');
same(citedIds('[a] [] [1.5]'), [], 'non-numeric brackets are not citations');
same(citedIds(null), [], 'null text is safe');

const valid = (n) => n < 10;
same(splitCitations('Hello [1].', valid), [{ text: 'Hello ' }, { refs: [1] }, { text: '.' }], 'valid citation splits the text');
same(splitCitations('A [2, 50] B', valid), [{ text: 'A ' }, { refs: [2] }, { text: ' B' }], 'only valid ids stay in a group');
same(splitCitations('plain', valid), [{ text: 'plain' }], 'text without citations is one part');
same(splitCitations('', valid), [], 'empty text gives no parts');

assert.equal(estimateTokens(''), 0); pass++; console.log('ok - empty text is 0 tokens');
assert.equal(estimateTokens('a'.repeat(32)), 10); pass++; console.log('ok - 32 chars is 10 tokens');
assert.equal(estimateTokens('abc'), 1); pass++; console.log('ok - estimate rounds up');

assert.equal(modelLine({ id: 12, start: 221, speaker: 'Speaker 1', text: 'Hi' }), '[12] 3:41 Speaker 1: Hi'); pass++;
console.log('ok - modelLine format');

console.log(`\n${pass} checks passed`);
