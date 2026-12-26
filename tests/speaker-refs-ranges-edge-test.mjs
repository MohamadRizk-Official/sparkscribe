// Line ranges and dominantSpeaker (src/lib/speaker-refs.js).
import assert from 'node:assert/strict';
import { toRanges, fromRanges, dominantSpeaker, hasTokens } from '../src/lib/speaker-refs.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

same(toRanges([5, 3, 4, 4, 9, 1]), [[1, 1], [3, 5], [9, 9]], 'ids are sorted, de-duplicated and grouped into runs');
same(toRanges([]), [], 'no ids gives no ranges');
same(toRanges([7]), [[7, 7]], 'one id is a one-line range');
same(fromRanges([[1, 3], 7, [9, 9]]), [1, 2, 3, 7, 9], 'ranges and bare numbers expand');
same(fromRanges(null), [], 'null ranges expand to nothing');
same(fromRanges([[3, 1]]), [], 'a backwards range is empty');
same(fromRanges([['2', '4']]), [2, 3, 4], 'numeric strings are accepted');
same(fromRanges([[0, 1e9]]).length, 100000, 'expansion is capped at 100000 ids');
const ids = [0, 1, 2, 10, 11, 40];
same(fromRanges(toRanges(ids)), ids, 'toRanges then fromRanges returns the sorted ids');

assert.equal(dominantSpeaker({ S1: 0.9, S2: 0.1 }), 'S1'); pass++; console.log('ok - a speaker above 80 % dominates');
assert.equal(dominantSpeaker({ S1: 0.5, S2: 0.5 }), null); pass++; console.log('ok - an even split has no dominant speaker');
assert.equal(dominantSpeaker({}), null); pass++; console.log('ok - no speakers has no dominant speaker');
assert.equal(dominantSpeaker(undefined), null); pass++; console.log('ok - missing shares are safe');
assert.equal(dominantSpeaker({ S1: 0.6 }, 0.5), 'S1'); pass++; console.log('ok - the threshold can be changed');
assert.equal(dominantSpeaker({ S1: 0.8 }), 'S1'); pass++; console.log('ok - exactly the threshold counts');

assert.ok(hasTokens('hi {{S1}}')); pass++; console.log('ok - a token is detected');
assert.ok(hasTokens('{{ S12 }}')); pass++; console.log('ok - spaces inside the braces are allowed');
assert.ok(!hasTokens('S1')); pass++; console.log('ok - a bare code is not a token');
assert.ok(!hasTokens(5) && !hasTokens(null)); pass++; console.log('ok - non-strings have no tokens');

console.log(`\n${pass} checks passed`);
