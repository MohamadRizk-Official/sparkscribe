// courseTone (src/lib/course-tone.js): a course's colour comes from its id alone, so it is the same on every page,
// always one of the five Electric tones, and different courses do not all land on one colour.
import assert from 'node:assert/strict';
import { courseTone } from '../src/lib/course-tone.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const TONES = ['cyan', 'violet', 'amber', 'blue', 'magenta'];

ok(courseTone('abc') === courseTone('abc'), 'the same id always gives the same tone');
ok(courseTone(42) === courseTone('42'), 'a numeric id and its string give the same tone');
ok(TONES.includes(courseTone('')), 'an empty id still gets a valid tone');
ok(TONES.includes(courseTone(null)) && TONES.includes(courseTone(undefined)), 'null and undefined ids still get a valid tone');
ok(TONES.includes(courseTone('é日本語🙂')), 'ids with non-ASCII characters get a valid tone');
ok(TONES.includes(courseTone('x'.repeat(10_000))), 'a very long id does not overflow into an invalid tone');

const ids = Array.from({ length: 200 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
const used = new Set(ids.map(courseTone));
ok([...used].every((t) => TONES.includes(t)), 'every UUID-like id maps into the five tones');
ok(used.size === TONES.length, 'across many ids, all five tones are used');
const counts = Object.fromEntries(TONES.map((t) => [t, ids.filter((i) => courseTone(i) === t).length]));
ok(Object.values(counts).every((n) => n >= 10), `no tone is starved (${JSON.stringify(counts)})`);

console.log(`\n${pass} checks passed`);
