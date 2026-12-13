// courseTone (lib/course-tone.js): always one of the five palette names, the same for the same id, and spread over the palette.
import assert from 'node:assert/strict';
import { courseTone } from '../src/lib/course-tone.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const PALETTE = ['cyan', 'violet', 'amber', 'blue', 'magenta'];

const ids = Array.from({ length: 200 }, (_, i) => `course-${i}`);
ok(ids.every((id) => PALETTE.includes(courseTone(id))), 'every id maps to a name from the palette');
ok(ids.every((id) => courseTone(id) === courseTone(id)), 'the same id always gives the same tone');
ok(new Set(ids.map(courseTone)).size === PALETTE.length, 'across many ids, all five tones are used');
ok(PALETTE.includes(courseTone('')), 'an empty id still gives a tone');
ok(PALETTE.includes(courseTone(undefined)) && PALETTE.includes(courseTone(null)), 'undefined and null ids still give a tone');
ok(courseTone(42) === courseTone('42'), 'a number id is treated like its text');
ok(PALETTE.includes(courseTone('日本語の講義')), 'ids with non-latin characters work');
ok(PALETTE.includes(courseTone('x'.repeat(10000))), 'a very long id works');
const uuids = Array.from({ length: 300 }, (_, i) => `${(i * 2654435761 >>> 0).toString(16).padStart(8, '0')}-0000-4000-8000-${String(i).padStart(12, '0')}`);
const counts = Object.fromEntries(PALETTE.map((p) => [p, 0]));
uuids.forEach((u) => counts[courseTone(u)]++);
ok(Object.values(counts).every((n) => n >= 20), `uuid-shaped ids spread over the palette (${JSON.stringify(counts)})`);
console.log(`\n${pass} checks passed`);
