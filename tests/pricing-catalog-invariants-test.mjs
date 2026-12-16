// Plan text in src/lib/pricing-catalog.js over a generated price list: yearly prices are never shown cheaper than they are and savings are never negative.
// The first-month offer is never the only price shown, and money/allowance wording stays consistent.
import assert from 'node:assert/strict';
const P = await import(new URL('../src/lib/pricing-catalog.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const prices = [100, 499, 599, 799, 899, 999, 1200, 1999, 2500, 4999];
const yearlies = [0, 599, 5900, 9900, 14900, 99999];
const plans = [];
for (const price_cents of prices) for (const yearly_price_cents of yearlies) for (const billing_interval of [null, 'month', 'year']) {
  plans.push(P.planFromRow({ price_cents, yearly_price_cents, billing_interval, monthly_seconds: 3600 * (1 + (price_cents % 7)), intro_price_cents: price_cents % 2 ? 100 : null, intro_months: 0 }));
}
ok(plans.length === 180, 'the generated list covers 180 plan rows');

// ---- yearly maths
const yearly = plans.filter(P.hasYearly);
ok(yearly.length === 2 * prices.length * (yearlies.length - 1) && yearly.every((p) => p.billing_interval && p.yearly_price_cents > 0), 'a plan has a yearly price only with both an interval and a yearly amount');
ok(yearly.every((p) => Math.round(parseFloat(P.perMonthOfYearly(p).slice(1)) * 100) * 12 >= p.yearly_price_cents), 'the per-month figure times 12 is never below the yearly price (rounded up, never shown cheaper)');
ok(yearly.every((p) => Math.round(parseFloat(P.perMonthOfYearly(p).slice(1)) * 100) * 12 - p.yearly_price_cents < 12), 'and it is less than one cent a month too high');
ok(plans.every((p) => P.yearlySavings(p) >= 0 && Number.isInteger(P.yearlySavings(p))), 'savings are a whole number of cents and never negative, even when a year costs more than 12 months');
ok(plans.filter((p) => !P.hasYearly(p)).every((p) => P.yearlySavings(p) === 0 && P.yearlySavingsPct(p) === 0), 'a plan with no yearly option saves nothing');
ok(yearly.every((p) => P.yearlySavings(p) === Math.max(0, p.price_cents * 12 - p.yearly_price_cents) && P.yearlySavingsPct(p) <= 100), 'savings are twelve regular months minus the yearly price, and never more than 100%');
ok(P.yearlySavingsPct({ billing_interval: 'year', price_cents: 1000, yearly_price_cents: 9000 }) === 25 && P.yearlySavings({ billing_interval: 'year', price_cents: 1000, yearly_price_cents: 9000 }) === 3000, 'a $10 plan billed yearly at $90 saves $30, which is 25%');

// ---- the price lines
const lines = plans.map((p) => P.priceLines(p));
ok(lines.every((l) => /^\$\d+(\.\d\d)?$/.test(l.amount)), 'every displayed amount is $ plus whole dollars or exactly two decimals');
ok(plans.every((p, i) => !p.intro || (lines[i].per === 'first month' && lines[i].note.startsWith('Then ') && lines[i].renewal.includes(P.money(p.price_cents)))), 'a first-month price always comes with the renewal price, in the note and in the renewal sentence');
ok(plans.every((p, i) => p.intro || lines[i].per === '/month'), 'plans without an offer show the regular monthly price');
ok(plans.every((p) => !p.intro || p.intro.months === 1), 'an intro with 0 months in the row reads as one month');
ok(P.priceLines(P.planFromRow({ price_cents: 0, monthly_seconds: 1800 })).note === 'No card needed' && P.priceLines(P.planFromRow({ price_cents: 0, monthly_seconds: 1800 })).renewal === null, 'a free plan says no card is needed and has no renewal sentence');
ok(yearly.every((p) => { const y = P.yearlyPriceLines(p); return y.per === '/year' && !y.renewal.includes('first month') && y.note.endsWith('/month, billed yearly') && y.renewal.startsWith(`${P.money(p.yearly_price_cents)} today`); }), 'yearly lines never mention the first-month offer');

// ---- money, allowance, comparisons
ok(P.money(0) === '$0' && P.money(100) === '$1' && P.money(599) === '$5.99' && P.money(1050) === '$10.50' && P.money(99999) === '$999.99', 'money drops cents only when they are zero');
ok(P.allowance(1800).long === '30 minutes' && P.allowance(3600).long === '1 hour' && P.allowance(5400).long === '1.5 hours' && P.allowance(32400).num === '9', 'allowances read as minutes under an hour, otherwise hours with at most one decimal');
ok(P.allowance(3599).unit === 'min' && P.allowance(3599).num === '60', 'just under an hour is shown in minutes');
const a = { monthly_seconds: 36000, price_cents: 999 }, b = { monthly_seconds: 12000, price_cents: 499 };
ok(P.times(a, b) === '3×' && P.priceGap(a, b) === '$5' && P.priceGap(b, a) === '$5', 'times rounds to one decimal and the price gap does not depend on the order');
ok(P.perHour(a) === '$1.00' && P.perHour({ price_cents: 0, monthly_seconds: 1800 }) === null, 'price per hour uses the regular price and is null for a free plan');
ok(P.planFromRow({ price_cents: 1 }).features.length === 0 && P.planFromRow({ price_cents: 1, features: ['x'] }).features[0] === 'x', 'features is always a list');

console.log(`\n${pass} checks passed`);
