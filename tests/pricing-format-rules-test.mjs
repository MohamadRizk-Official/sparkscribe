// Plan text helpers (src/lib/pricing-catalog.js): money, allowance, times, perHour, priceGap, priceLines and planFromRow, including zero, free and introductory prices.
import assert from 'node:assert/strict';
const P = await import(new URL('../src/lib/pricing-catalog.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(P.money(0) === '$0' && P.money(100) === '$1' && P.money(1999) === '$19.99' && P.money(5) === '$0.05', 'money drops the cents only when they are zero');
ok(P.allowance(1800).long === '30 minutes' && P.allowance(1800).unit === 'min', 'under an hour is shown in minutes');
ok(P.allowance(3600).long === '1 hour' && P.allowance(3600).unit === 'hour', 'exactly one hour is singular');
ok(P.allowance(5400).long === '1.5 hours' && P.allowance(5400).num === '1.5', 'an hour and a half keeps one decimal');
ok(P.allowance(32400).long === '9 hours' && P.allowance(32400).num === '9', 'whole hours have no decimal');
ok(P.allowance(0).long === '0 minutes', 'zero seconds is 0 minutes');

const two = { monthly_seconds: 7200, price_cents: 500 }, one = { monthly_seconds: 3600, price_cents: 100 };
ok(P.times(two, one) === '2×' && P.times({ monthly_seconds: 5400 }, one) === '1.5×', 'times shows how many times larger an allowance is');
ok(P.perHour({ price_cents: 500, monthly_seconds: 18000 }) === '$1.00', 'perHour divides the monthly price by the hours included');
ok(P.perHour({ price_cents: 0, monthly_seconds: 3600 }) === null, 'a free plan has no price per hour');
ok(P.priceGap(two, one) === '$4' && P.priceGap(one, two) === '$4', 'priceGap is the same whichever plan comes first');

const free = P.priceLines({ price_cents: 0 });
ok(free.amount === '$0' && free.per === '/month' && free.note === 'No card needed' && free.renewal === null, 'a free plan says no card is needed and has no renewal line');
const intro = P.priceLines({ price_cents: 499, intro: { price_cents: 100, months: 1 } });
ok(intro.amount === '$1' && intro.per === 'first month' && intro.note === 'Then $4.99/month', 'an introductory price is always shown with the renewal price');
ok(intro.renewal === '$1 for your first month, then $4.99/month until you cancel.', 'the renewal line states both prices');
const plain = P.priceLines({ price_cents: 1000 });
ok(plain.amount === '$10' && plain.note === null && plain.renewal === 'Renews at $10/month until you cancel.', 'a paid plan without an offer shows one price and a renewal line');

const row = P.planFromRow({ key: 'x', features: null, intro_price_cents: 100, intro_months: null });
ok(Array.isArray(row.features) && row.features.length === 0, 'missing features become an empty list');
ok(row.intro.price_cents === 100 && row.intro.months === 1, 'an introductory price with no length counts as one month');
ok(P.planFromRow({ key: 'y', intro_price_cents: null }).intro === null, 'no introductory price means no intro');
ok(P.planFromRow({ intro_price_cents: 0, intro_months: 3 }).intro.months === 3, 'a free introductory price (0) is still an intro');
ok(P.planFromRow({ key: 'z', features: ['a'] }).key === 'z', 'the other columns of the row are kept');

console.log(`\n${pass} checks passed`);
