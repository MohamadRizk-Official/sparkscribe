// cer() and pct() (src/lib/metrics.js): spaces and Arabic spelling variants don't count as character errors, an empty
// reference makes every typed character an insertion, and pct() prints one decimal place.
import assert from 'node:assert/strict';
import { cer, pct } from '../src/lib/metrics.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(cer('a b c', 'abc').cer === 0 && cer('a b c', 'abc').N === 3, 'spaces are removed before characters are compared');
ok(cer('الحياة', 'الحياه').cer === 0, 'taa marbuta and haa count as the same Arabic letter');
ok(cer('cat', 'cut').S === 1 && Math.abs(cer('cat', 'cut').cer - 1 / 3) < 1e-9, 'one wrong letter in three is a third');
const none = cer('', 'xy');
ok(none.N === 0 && none.I === 2 && none.cer === 1, 'an empty reference with extra text scores 1');
ok(cer('', '').cer === 0, 'two empty texts score 0');
ok(pct(0) === '0.0%' && pct(1) === '100.0%' && pct(0.12345) === '12.3%', 'pct shows one decimal place');
ok(pct(1.5) === '150.0%', 'pct does not cap values above one');
console.log(`\n${pass} checks passed`);
