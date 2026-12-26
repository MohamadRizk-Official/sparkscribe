// parseClock / fmtClock edge cases (src/lib/segments.js).
import assert from 'node:assert/strict';
import { parseClock, fmtClock } from '../src/lib/segments.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const eq = (a, b, msg) => { assert.equal(a, b, msg); pass++; console.log('ok -', msg); };

eq(parseClock('0:14'), 14, 'm:ss parses to seconds');
eq(parseClock('1:02:03'), 3723, 'h:mm:ss parses to seconds');
eq(parseClock('45'), 45, 'a bare number is seconds');
eq(parseClock('abc'), 0, 'garbage parses to 0');
eq(parseClock('1:xx'), 0, 'one bad part makes the whole clock 0');
eq(parseClock(''), 0, 'empty string is 0');
eq(parseClock(null), 0, 'null is 0');

eq(fmtClock(0), '0:00', 'zero formats as 0:00');
eq(fmtClock(9), '0:09', 'seconds are zero-padded');
eq(fmtClock(75), '1:15', 'minutes and seconds');
eq(fmtClock(3600), '1:00:00', 'an hour shows hours');
eq(fmtClock(3723.9), '1:02:03', 'fractions are floored');
eq(fmtClock(-5), '0:00', 'negative clamps to 0');
eq(fmtClock(undefined), '0:00', 'undefined clamps to 0');
eq(fmtClock(NaN), '0:00', 'NaN clamps to 0');
for (const s of [0, 1, 59, 60, 61, 3599, 3600, 86399]) ok(parseClock(fmtClock(s)) === s, `round trip ${s}`);

console.log(`\n${pass} checks passed`);
