// courseTone (src/lib/course-tone.js): a course's accent colour, derived from its id.
//   node tests/course-tone-edges-test.mjs
import assert from 'node:assert/strict';
import { courseTone } from '../src/lib/course-tone.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const TONES = ['cyan', 'violet', 'amber', 'blue', 'magenta'];

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = Array.from({ length: 200 }, (_, i) => uuid(i * 7919 + 13));

ok(ids.every((i) => TONES.includes(courseTone(i))), 'every id gets one of the five tones');
ok(ids.every((i) => courseTone(i) === courseTone(i)), 'the same id always gets the same tone');
const seen = new Set(ids.map(courseTone));
ok(seen.size === 5, 'across 200 ids, all five tones are used');
const counts = Object.fromEntries(TONES.map((t) => [t, ids.filter((i) => courseTone(i) === t).length]));
ok(Object.values(counts).every((n) => n >= 15), `no tone is rare among 200 ids (${JSON.stringify(counts)})`);

ok(TONES.includes(courseTone('')) && TONES.includes(courseTone(undefined)) && TONES.includes(courseTone(null)), 'an empty, missing or null id still gets a tone');
ok(courseTone(42) === courseTone('42'), 'a number and the same text give the same tone');
ok(courseTone(undefined) === courseTone('undefined'), 'a missing id is treated as the text "undefined"');
ok(TONES.includes(courseTone('é🙂'.repeat(500))), 'a very long, non-ASCII id works');
ok(courseTone('a') !== courseTone('b') || courseTone('b') !== courseTone('c') || courseTone('c') !== courseTone('d'), 'neighbouring ids do not all share a tone');

console.log(`\n${pass} checks passed`);
