// Shape of NOTO_RANGES in src/insights/pdf-font-coverage.js: the code-point ranges the embedded PDF font can show.
// The file is generated, so these checks guard its structure (sorted, non-overlapping, well-formed), not its glyph data.
import assert from 'node:assert/strict';
import { NOTO_RANGES } from '../src/insights/pdf-font-coverage.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const covers = (cp) => NOTO_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi);

ok(Array.isArray(NOTO_RANGES) && NOTO_RANGES.length > 0, 'there are ranges');
ok(NOTO_RANGES.every((r) => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger)), 'every range is a [lo, hi] pair of integers');
ok(NOTO_RANGES.every(([lo, hi]) => lo >= 0 && lo <= hi), 'no range is empty or negative');
ok(NOTO_RANGES.every((r, i) => i === 0 || NOTO_RANGES[i - 1][1] < r[0]), 'ranges are sorted and never overlap or touch out of order');
ok(covers(0x41) && covers(0x7a) && covers(0x20), 'basic Latin letters and the space are covered');
ok(covers(0xe9) && covers(0xf1), 'accented Latin letters (é, ñ) are covered');
ok(covers(0x3b1) && covers(0x416), 'Greek and Cyrillic letters are covered');
ok(covers(0x20ac), 'the euro sign is covered');
ok(!covers(0x4e2d) && !covers(0x1f600), 'CJK ideographs and emoji are not covered');
ok(!covers(0x1f), 'control characters are not covered');
console.log(`${pass} checks passed`);
