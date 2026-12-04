// Price and allowance wording (src/lib/pricing-catalog.js): money with and without cents, allowance units, the plan built from a database row,
// and the price lines that always show the first-month price together with the renewal price.
import assert from 'node:assert/strict';
import { money, allowance, times, perHour, priceGap, planFromRow, priceLines } from '../src/lib/pricing-catalog.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const same = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };

same([0, 100, 500, 599, 5, 1999].map(money), ['$0', '$1', '$5', '$5.99', '$0.05', '$19.99'], 'whole dollars have no cents, anything else has two decimals');

same(allowance(1800), { num: '30', unit: 'min', long: '30 minutes' }, '1800 s is 30 min');
same(allowance(3540), { num: '59', unit: 'min', long: '59 minutes' }, 'just under an hour stays in minutes');
same(allowance(3600), { num: '1', unit: 'hour', long: '1 hour' }, 'exactly an hour is singular');
same(allowance(5400), { num: '1.5', unit: 'hours', long: '1.5 hours' }, 'an hour and a half keeps one decimal');
same(allowance(32400), { num: '9', unit: 'hours', long: '9 hours' }, '32400 s is 9 hours, with no ".0"');

const flash = { price_cents: 599, monthly_seconds: 18000 };
const bolt = { price_cents: 999, monthly_seconds: 54000 };
ok(times(bolt, flash) === '3×', 'a plan with three times the time is "3×"');
ok(perHour(flash) === '$1.20', 'the price per hour is rounded to the cent');
ok(perHour({ price_cents: 0, monthly_seconds: 1800 }) === null, 'a free plan has no price per hour');
ok(priceGap(flash, bolt) === '$4' && priceGap(bolt, flash) === '$4', 'the price gap is the same whichever way round');

same(planFromRow({ id: 'c' }), { id: 'c', features: [], intro: null }, 'a row with no features or intro price gets an empty list and no intro');
same(planFromRow({ id: 'a', intro_price_cents: 100, intro_months: null }).intro, { price_cents: 100, months: 1 }, 'an intro price without months defaults to one month');
same(planFromRow({ id: 'b', intro_price_cents: 0, features: ['x'] }).intro, { price_cents: 0, months: 1 }, 'a $0 intro price is still an intro');
ok(planFromRow({ id: 'd', intro_price_cents: 100, intro_months: 3 }).intro.months === 3, 'the intro length comes from the row');

same(priceLines({ price_cents: 0 }), { amount: '$0', per: '/month', note: 'No card needed', renewal: null }, 'a free plan says no card is needed');
const intro = priceLines(planFromRow({ price_cents: 599, intro_price_cents: 100, intro_months: 1 }));
ok(intro.amount === '$1' && intro.per === 'first month' && intro.note === 'Then $5.99/month', 'an intro plan shows the first-month price and the renewal price together');
ok(intro.renewal === '$1 for your first month, then $5.99/month until you cancel.', 'the renewal sentence names both prices');
same(priceLines({ price_cents: 999 }), { amount: '$9.99', per: '/month', note: null, renewal: 'Renews at $9.99/month until you cancel.' }, 'a plain paid plan states what it renews at');

console.log(`\n${pass} checks passed`);
