// Plan and usage wording (src/lib/billing.js): allowanceLabel, usageParts/usageText, durationText, usageLevel, price, can, planWith.
// Loaded through tests/vite-env-hook.mjs; the network calls in that module are not exercised.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const B = await import(new URL('../src/lib/billing.js', import.meta.url).href);

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

eq([3600, 7200, 72000, 5400, 0].map(B.allowanceLabel), ['60 minutes', '2 hours', '20 hours', '90 minutes', '0 minutes'], 'allowance: minutes under 2 hours, hours from 2');
eq(B.usageParts(2460, 3600), { used: '41', total: '60', unit: 'min', unitLong: 'minutes' }, 'a small plan counts in minutes');
eq(B.usageParts(30, 3600).used, '1', 'a few seconds used shows as 1 minute, not 0');
eq(B.usageParts(-5, 3600).used, '0', 'negative usage shows as 0');
eq(B.usageParts(9999, 3600).used, '60', 'usage never shows above the total');
eq(B.usageParts(29500, 72000), { used: '8.2', total: '20', unit: 'hr', unitLong: 'hours' }, 'an hour plan counts in hours with one decimal');
eq([B.usageText(2460, 3600), B.usageText(29500, 72000)], ['41 / 60 min', '8.2 / 20 hr'], 'usageText joins the parts');
eq([0, 30, 60, 3600, 3900, 7260, -4].map(B.durationText),
  ['0 minutes', 'less than a minute', '1 minute', '1 hour', '1 hour 5 minutes', '2 hours 1 minute', '0 minutes'], 'durationText wording and singular/plural');
eq([[0, 100], [79, 100], [80, 100], [94, 100], [95, 100], [5, 0], [200, 100]].map(([u, t]) => B.usageLevel(u, t)),
  ['ok', 'ok', 'warn', 'warn', 'high', 'ok', 'high'], 'usage level: warn from 80 %, high from 95 %, ok when there is no total');
eq([B.price({ price_cents: 1500 }), B.price({ price_cents: 0 }), B.price({ price_cents: 999 })], ['$15.00', '$0', '$9.99'], 'price shows cents, free is $0');
eq([B.perInterval({ billing_interval: 'year' }), B.perInterval({})], ['/year', '/month'], 'interval defaults to /month');
eq([B.can({ features: ['a'] }, 'a'), B.can(null, 'a'), B.can({}, 'a')], [true, false, false], 'can() needs the capability in the plan features');
eq(B.planWith([{ features: ['x'] }, { features: ['a', 'x'] }], 'a'), { features: ['a', 'x'] }, 'planWith finds the first plan that has the capability');
eq(B.planWith([], 'a'), null, 'planWith gives null when no plan has it');
eq(B.dateText('2026-11-01T00:00:00Z'), 'November 1', 'dates are shown in UTC, so a reset at midnight UTC stays on its day');

console.log(`\n${pass} checks passed`);
