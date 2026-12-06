// mergeOverlap (src/engine/merge.js), the rules for what counts as a repeated overlap: how many words, case and punctuation, a short single word, and a word cut off at the chunk boundary.
import assert from 'node:assert/strict';
const { mergeOverlap } = await import(new URL('../src/engine/merge.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

let r = mergeOverlap('the cat sat on the', 'on the mat today');
ok(r.removed === 2 && r.a === 'the cat sat on the' && r.b === 'mat today', 'two repeated words are kept once, at the end of A');
r = mergeOverlap('one two three four five', 'Two Three four five six');
ok(r.removed === 4 && r.b === 'six', 'case does not matter when comparing the overlap');
r = mergeOverlap('the plan', 'PLAN, again');
ok(r.removed === 1 && r.b === 'again', 'punctuation does not matter, and one longer word (4+ letters) is enough');
r = mergeOverlap('a b', 'b c');
ok(r.removed === 0 && r.b === 'b c', 'a single short word (under 4 letters) is not treated as an overlap');
r = mergeOverlap('x y z', 'z q');
ok(r.removed === 0, 'a repeated one-letter word is not removed');
r = mergeOverlap('hello', 'world');
ok(r.removed === 0 && r.a === 'hello' && r.b === 'world', 'no shared words: both sides are unchanged');
r = mergeOverlap('over the budg', 'budget is high');
ok(r.removed === 1 && r.a === 'over the' && r.b === 'budget is high', 'a word cut off at the boundary is dropped from A when B has the whole word');
r = mergeOverlap('', 'x y');
ok(r.removed === 0 && r.a === '' && r.b === 'x y', 'an empty A leaves B untouched');
r = mergeOverlap('  spaced   out  ', '');
ok(r.removed === 0 && r.a === 'spaced   out' && r.b === '', 'an empty B returns A with its outer spaces trimmed');

console.log(`\n${pass} checks passed`);
