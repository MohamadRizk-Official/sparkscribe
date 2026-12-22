// usageLevel and usageParts (src/lib/billing.js): when a usage bar turns warm, and how used time is rounded without ever showing a full bar early.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const B = await import(new URL('../src/lib/billing.js', import.meta.url).href);

let pass = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };

eq(B.usageLevel(0, 100), 'ok', 'nothing used is calm');
eq(B.usageLevel(79, 100), 'ok', '79% is still calm');
eq(B.usageLevel(80, 100), 'warn', '80% is a warning');
eq(B.usageLevel(94, 100), 'warn', '94% is still only a warning');
eq(B.usageLevel(95, 100), 'high', '95% is high');
eq(B.usageLevel(150, 100), 'high', 'over the allowance is high');
eq(B.usageLevel(5, 0), 'ok', 'a plan with no allowance never divides by zero');

const mins = B.usageParts(3541, 3600); // 59 min 1 s of 60
eq(mins, { used: '59', total: '60', unit: 'min', unitLong: 'minutes' }, 'a few seconds left does not show 60 / 60');
eq(B.usageParts(5, 3600).used, '1', 'a few seconds used shows as one minute, not zero');
eq(B.usageParts(0, 3600).used, '0', 'nothing used shows zero');
eq(B.usageParts(-50, 3600).used, '0', 'negative usage is clamped to zero');
eq(B.usageParts(99999, 3600).used, '60', 'usage past the allowance is capped at the allowance');
eq(B.usageParts(7200, 7200).unit, 'hr', 'two hours or more switches to hours');
eq(B.usageParts(7199, 7199).unit, 'min', 'just under two hours stays in minutes');
eq(B.usageParts(29520, 72000), { used: '8.2', total: '20', unit: 'hr', unitLong: 'hours' }, 'hour plans show one decimal place for used and drop a trailing .0 on the total');
eq(B.usageText(1800, 3600), '30 / 60 min', 'usageText joins the parts');

console.log(`${pass} checks passed`);
