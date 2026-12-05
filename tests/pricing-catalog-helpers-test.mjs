// Plan text helpers in src/lib/pricing-catalog.js: money, allowance, times, perHour, priceGap, planFromRow, priceLines.
import assert from 'node:assert/strict';
const P = await import(new URL('../src/lib/pricing-catalog.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

eq([0, 1, 99, 100, 599, 1000, 1999].map(P.money), ['$0', '$0.01', '$0.99', '$1', '$5.99', '$10', '$19.99'], 'money drops the cents only for whole dollars');
eq(P.allowance(1800), { num: '30', unit: 'min', long: '30 minutes' }, 'allowance: under an hour is shown in minutes');
eq(P.allowance(3599).num, '60', 'allowance: 3599 s rounds to 60 minutes (still the minutes form)');
eq(P.allowance(3600), { num: '1', unit: 'hour', long: '1 hour' }, 'allowance: exactly one hour is singular');
eq(P.allowance(5400), { num: '1.5', unit: 'hours', long: '1.5 hours' }, 'allowance: hours keep one decimal');
eq(P.allowance(32400), { num: '9', unit: 'hours', long: '9 hours' }, 'allowance: whole hours have no decimal');
eq(P.times({ monthly_seconds: 32400 }, { monthly_seconds: 10800 }), '3×', 'times: a whole ratio');
eq(P.times({ monthly_seconds: 1000 }, { monthly_seconds: 3000 }), '0.3×', 'times: the ratio rounds to one decimal');
eq(P.perHour({ price_cents: 999, monthly_seconds: 32400 }), '$1.11', 'perHour: regular price divided by hours');
eq(P.perHour({ price_cents: 0, monthly_seconds: 1800 }), null, 'perHour: a free plan has no per-hour price');
eq([P.priceGap({ price_cents: 999 }, { price_cents: 599 }), P.priceGap({ price_cents: 599 }, { price_cents: 999 })], ['$4', '$4'], 'priceGap is the same whichever plan is first');

eq(P.planFromRow({ id: 'b' }), { id: 'b', features: [], intro: null }, 'planFromRow: no features and no intro price give [] and null');
eq(P.planFromRow({ id: 'a', intro_price_cents: 100, intro_months: null }).intro, { price_cents: 100, months: 1 }, 'planFromRow: a missing intro length means one month');
eq(P.planFromRow({ id: 'c', intro_price_cents: 0, intro_months: 3 }).intro, { price_cents: 0, months: 3 }, 'planFromRow: a free intro price ($0) still counts as an intro');

eq(P.priceLines({ price_cents: 0 }), { amount: '$0', per: '/month', note: 'No card needed', renewal: null }, 'priceLines: the free plan');
eq(P.priceLines({ price_cents: 599, intro: { price_cents: 100, months: 1 } }).renewal, '$1 for your first month, then $5.99/month until you cancel.', 'priceLines: the intro price is always shown with the renewal price');
eq(P.priceLines({ price_cents: 999, intro: null }), { amount: '$9.99', per: '/month', note: null, renewal: 'Renews at $9.99/month until you cancel.' }, 'priceLines: a plain paid plan');
console.log(`\n${pass} checks passed`);
