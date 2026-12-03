// Price wording rules (src/lib/pricing-catalog.js): the page may never show a first-month price without the renewal
// price, whole dollars drop their cents, allowances round predictably, and yearly "per month" never looks cheaper than it is.
import assert from 'node:assert/strict';
import * as P from '../src/lib/pricing-catalog.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const row = (over = {}) => ({ key: 'flash', price_cents: 599, monthly_seconds: 5400, billing_interval: 'month', yearly_price_cents: 5900, intro_price_cents: 100, intro_months: 1, features: null, ...over });

// money
ok(P.money(0) === '$0' && P.money(100) === '$1' && P.money(1000) === '$10', 'whole dollars have no cents');
ok(P.money(599) === '$5.99' && P.money(1499) === '$14.99' && P.money(5) === '$0.05' && P.money(150) === '$1.50', 'other amounts always show two decimals');

// allowance
ok(JSON.stringify(P.allowance(1800)) === '{"num":"30","unit":"min","long":"30 minutes"}', '30 minutes');
ok(P.allowance(3599).long === '60 minutes', 'just under an hour rounds up to 60 minutes (not "1 hours")');
ok(P.allowance(3600).long === '1 hour' && P.allowance(3600).unit === 'hour', 'exactly one hour is singular');
ok(P.allowance(5400).long === '1.5 hours' && P.allowance(5400).num === '1.5', 'an hour and a half keeps one decimal');
ok(P.allowance(32400).long === '9 hours' && P.allowance(32400).num === '9', 'whole hours show no decimal');

// planFromRow
const p = P.planFromRow(row());
ok(Array.isArray(p.features) && p.features.length === 0, 'missing features become an empty list');
ok(p.intro.price_cents === 100 && p.intro.months === 1, 'the introductory price is carried as { price_cents, months }');
ok(P.planFromRow(row({ intro_price_cents: 100, intro_months: null })).intro.months === 1, 'an introductory price with no length defaults to one month');
ok(P.planFromRow(row({ intro_price_cents: null })).intro === null, 'no introductory price means intro is null');
ok(P.planFromRow(row({ intro_price_cents: 0 })).intro?.price_cents === 0, 'a free first month (0) is an introductory price, not "none"');

// priceLines: first month and renewal always together
const withIntro = P.priceLines(P.planFromRow(row()));
ok(withIntro.amount === '$1' && withIntro.per === 'first month' && withIntro.note === 'Then $5.99/month', 'the intro price is always followed by the renewal price');
ok(withIntro.renewal === '$1 for your first month, then $5.99/month until you cancel.', 'the renewal sentence names both prices');
const plain = P.priceLines(P.planFromRow(row({ intro_price_cents: null })));
ok(plain.amount === '$5.99' && plain.note === null && plain.renewal === 'Renews at $5.99/month until you cancel.', 'a plan without an intro price says when it renews');
const free = P.priceLines(P.planFromRow(row({ price_cents: 0, intro_price_cents: null })));
ok(free.amount === '$0' && free.note === 'No card needed' && free.renewal === null, 'the free plan needs no card and has no renewal text');

// per hour / times / gap
ok(P.perHour(row()) === '$3.99', 'regular price per hour of a 90-minute plan: $5.99 / 1.5 h');
ok(P.perHour(row({ price_cents: 0 })) === null, 'the free plan has no per-hour price');
ok(P.perHour(row({ intro_price_cents: 100 })) === P.perHour(row({ intro_price_cents: null })), 'the intro price never changes the per-hour reference');
ok(P.times({ monthly_seconds: 32400 }, { monthly_seconds: 10800 }) === '3×', 'the allowance ratio is written like "3×"');
ok(P.times({ monthly_seconds: 5400 }, { monthly_seconds: 3600 }) === '1.5×', 'ratios keep one decimal');
ok(P.priceGap({ price_cents: 999 }, { price_cents: 599 }) === '$4' && P.priceGap({ price_cents: 599 }, { price_cents: 999 }) === '$4', 'the price gap does not depend on the order');

// yearly
ok(P.hasYearly(row()) === true && P.hasYearly(row({ yearly_price_cents: null })) === false && P.hasYearly(row({ billing_interval: null })) === false && P.hasYearly(null) === false, 'yearly needs a billing interval and a yearly price');
ok(P.yearlySavings(row()) === 599 * 12 - 5900, 'savings compare the yearly price with 12 regular months');
ok(P.yearlySavings(row({ yearly_price_cents: 9999 })) === 0, 'a yearly price above 12 months never shows negative savings');
ok(P.yearlySavings(row({ intro_price_cents: 0 })) === P.yearlySavings(row({ intro_price_cents: 100 })), 'savings ignore the introductory month');
ok(P.yearlySavingsPct(row()) === Math.round(((599 * 12 - 5900) / (599 * 12)) * 100), 'the savings percentage is rounded to a whole number');
ok(P.yearlySavingsPct(row({ yearly_price_cents: null })) === 0, 'no yearly price: 0%');
ok(P.perMonthOfYearly(row({ yearly_price_cents: 5900 })) === '$4.92', '$59 / 12 is shown as $4.92 (rounded up, never cheaper than it is)');
ok(P.perMonthOfYearly(row({ yearly_price_cents: 1200 })) === '$1.00', 'an exact split stays exact');
const y = P.yearlyPriceLines(P.planFromRow(row()));
ok(y.amount === '$59' && y.per === '/year' && y.note === '$4.92/month, billed yearly', 'the yearly lines show the year price and the monthly equivalent');
ok(y.renewal === '$59 today, then $59 every year until you cancel. Your 1.5 hours renew every month.', 'the yearly renewal sentence states the repeat and the monthly allowance');

console.log(`\n${pass} checks passed`);
