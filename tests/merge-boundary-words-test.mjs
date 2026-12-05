// Joining overlapping chunk transcripts (src/engine/merge.js mergeOverlap): what counts as overlap and what does not.
import assert from 'node:assert/strict';
const { mergeOverlap } = await import(new URL('../src/engine/merge.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const same = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

same(mergeOverlap('we will meet at noon', 'at noon tomorrow'), { a: 'we will meet at noon', b: 'tomorrow', removed: 2 }, 'a two-word overlap is kept once, in A');
same(mergeOverlap('a b', 'c d'), { a: 'a b', b: 'c d', removed: 0 }, 'texts that do not overlap are returned unchanged');
same(mergeOverlap('go to the', 'the store'), { a: 'go to the', b: 'the store', removed: 0 }, 'a single short shared word ("the") is not enough to count as overlap');
same(mergeOverlap('the budg', 'budget is high'), { a: 'the', b: 'budget is high', removed: 1 }, 'a word cut off at the boundary is dropped from A when B has the whole word');
same(mergeOverlap('x', 'y', 3), { a: 'x', b: 'y', removed: 0 }, 'single unrelated words stay as they are');
same(mergeOverlap('', 'hi'), { a: '', b: 'hi', removed: 0 }, 'an empty A leaves B alone');
same(mergeOverlap('hello there', ''), { a: 'hello there', b: '', removed: 0 }, 'an empty B leaves A alone');
same(mergeOverlap('  spaced out  ', '  words  '), { a: 'spaced out', b: 'words', removed: 0 }, 'surrounding whitespace is trimmed');
same(mergeOverlap('Meet At NOON.', 'at noon, tomorrow'), { a: 'Meet At NOON.', b: 'tomorrow', removed: 2 }, 'matching ignores case and punctuation');
same(mergeOverlap('one two three four five', 'three four five six'), { a: 'one two three four five', b: 'six', removed: 3 }, 'a three-word overlap is found with the default search width');
same(mergeOverlap('one two three four five', 'three four five six', 2), { a: 'one two three four five', b: 'three four five six', removed: 0 }, 'maxWords limits how far back the overlap is searched');
console.log(`\n${pass} checks passed`);
