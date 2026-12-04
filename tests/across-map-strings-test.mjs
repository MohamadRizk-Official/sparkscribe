// Rewriting every text in a stored result (src/lib/across-refs.js mapStrings): strings are transformed, while snapshot and reference
// fields (sources, recordings, refs, key, label, transcriptionId, concept) are copied as they are; the input is never changed.
import assert from 'node:assert/strict';
import { mapStrings } from '../src/lib/across-refs.js';

let pass = 0;
const same = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };
const up = (s) => s.toUpperCase();

same(mapStrings('hello', up), 'HELLO', 'a plain string is transformed');
same(mapStrings('hello', up, 'key'), 'hello', 'a string under a skipped key is kept');
same(mapStrings(['a', 'b'], up), ['A', 'B'], 'every string in an array is transformed');
same(mapStrings(['a', 'b'], up, 'refs'), ['a', 'b'], 'an array under a skipped key keeps its strings');
same(mapStrings(5, up), 5, 'a number is returned as it is');
same(mapStrings(null, up), null, 'null is returned as it is');
same(mapStrings(true, up), true, 'a boolean is returned as it is');
same(mapStrings({ text: 'a', n: 3, nul: null }, up), { text: 'A', n: 3, nul: null }, 'numbers and null inside an object are untouched');

const stored = { title: 'a', key: 'k', label: 'l', sources: ['x'], recordings: ['r'], refs: [1, 'r'], transcriptionId: 't1', concept: 'c', body: 'b' };
same(mapStrings(stored, up), { title: 'A', key: 'k', label: 'l', sources: ['x'], recordings: ['r'], refs: [1, 'r'], transcriptionId: 't1', concept: 'c', body: 'B' }, 'only the fields that are not references are transformed');
same(mapStrings({ nested: { concept: 'c', text: 't', list: ['u', { label: 'v', body: 'w' }] } }, up), { nested: { concept: 'c', text: 'T', list: ['U', { label: 'v', body: 'W' }] } }, 'skipped keys are respected at any depth');

const before = JSON.stringify(stored);
const out = mapStrings(stored, up);
same(JSON.stringify(stored), before, 'the input is not modified');
assert.notEqual(out, stored); pass++; console.log('ok - the result is a new object');
assert.notEqual(mapStrings([1], up), mapStrings([1], up)); pass++; console.log('ok - arrays are copied too');

console.log(`\n${pass} checks passed`);
