// Price wording (src/lib/pricing-catalog.js): money, allowance, priceLines, yearly savings, planFromRow.
import assert from 'node:assert/strict';
import { money, allowance, times, perHour, priceGap, priceLines, hasYearly, yearlySavings, yearlySavingsPct, perMonthOfYearly, yearlyPriceLines, planFromRow } from '../src/lib/pricing-catalog.js';

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

eq([100, 599, 0, 5900, 1050].map(money), ['$1', '$5.99', '$0', '$59', '$10.50'], 'whole dollars have no cents, others have two');
eq(allowance(1800), { num: '30', unit: 'min', long: '30 minutes' }, 'under an hour is in minutes');
eq(allowance(3600), { num: '1', unit: 'hour', long: '1 hour' }, 'one hour is singular');
eq(allowance(5400), { num: '1.5', unit: 'hours', long: '1.5 hours' }, 'hours keep one decimal');
eq(allowance(32400).long, '9 hours', 'whole hours drop the decimal');
eq(allowance(0).long, '0 minutes', 'zero is 0 minutes');
eq(times({ monthly_seconds: 10800 }, { monthly_seconds: 3600 }), '3×', 'allowance ratio');
eq(perHour({ price_cents: 1000, monthly_seconds: 36000 }), '$1.00', 'price per hour from the regular price');
eq(perHour({ price_cents: 0, monthly_seconds: 1800 }), null, 'a free plan has no price per hour');
eq(priceGap({ price_cents: 500 }, { price_cents: 900 }), '$4', 'the gap is always positive');
eq(priceGap({ price_cents: 900 }, { price_cents: 500 }), '$4', 'the gap does not depend on the order');

eq(priceLines({ price_cents: 0 }), { amount: '$0', per: '/month', note: 'No card needed', renewal: null }, 'a free plan says no card is needed');
eq(priceLines({ price_cents: 1500, intro: { price_cents: 100, months: 1 } }),
  { amount: '$1', per: 'first month', note: 'Then $15/month', renewal: '$1 for your first month, then $15/month until you cancel.' }, 'an intro price always shows the renewal price with it');
eq(priceLines({ price_cents: 1500, intro: null }).renewal, 'Renews at $15/month until you cancel.', 'a normal plan states its renewal');

const y = { billing_interval: 'month', price_cents: 600, yearly_price_cents: 5900, monthly_seconds: 7200 };
eq([hasYearly(y), hasYearly({ price_cents: 1 }), hasYearly(null)], [true, false, false], 'a yearly price needs an interval and a yearly amount');
eq([yearlySavings(y), yearlySavingsPct(y), perMonthOfYearly(y)], [1300, 18, '$4.92'], 'savings are against twelve regular months; per-month rounds up');
eq([yearlySavings({ price_cents: 1 }), yearlySavingsPct({ price_cents: 1 })], [0, 0], 'no yearly plan means no savings');
eq(yearlyPriceLines(y).renewal, '$59 today, then $59 every year until you cancel. Your 2 hours renew every month.', 'yearly renewal text names the monthly time that renews');
eq(planFromRow({ id: 'a', features: null, intro_price_cents: 100, intro_months: null }).intro, { price_cents: 100, months: 1 }, 'an intro price with no months counts as one month');
eq(planFromRow({ id: 'a', features: null }).features, [], 'missing features become an empty list');
eq(planFromRow({ id: 'b', features: ['x'] }).intro, null, 'no intro price gives intro null');

console.log(`\n${pass} checks passed`);
