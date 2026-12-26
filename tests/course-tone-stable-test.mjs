// courseTone (src/lib/course-tone.js): one stable accent per course id, from five tones.
import assert from 'node:assert/strict';
import { courseTone } from '../src/lib/course-tone.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const TONES = ['cyan', 'violet', 'amber', 'blue', 'magenta'];

ok(courseTone('abc') === courseTone('abc'), 'the same id always gives the same tone');
ok(TONES.includes(courseTone('')), 'an empty id still gives a tone');
ok(TONES.includes(courseTone(undefined)) && TONES.includes(courseTone(null)), 'undefined and null ids give a tone');
ok(courseTone(12) === courseTone('12'), 'a numeric id equals its string form');
const seen = new Set();
for (let i = 0; i < 200; i++) seen.add(courseTone(`course-${i}`));
ok([...seen].every((t) => TONES.includes(t)), 'every id gets a known tone');
ok(seen.size === TONES.length, 'across 200 ids all five tones are used');
ok(courseTone('é世界🙂') !== undefined, 'non-ASCII ids are handled');

console.log(`\n${pass} checks passed`);
