// Spaced review (src/insights/srs.js) over long generated sequences of ratings: the step always stays inside the interval table, "again" is due the
// same day and drops to the first step, "good" and "easy" never move a card back, a card's due day is today plus its interval, the stored form
// reads back unchanged, the input is never changed, cards that were never rated are never due, and a 100-card set fits the 4000 bytes
// the comment promises. A fixed seed and a fixed clock make every run identical.
import assert from 'node:assert/strict';
import { INTERVALS, today, readSrs, rate, dueIndexes, nextLabel } from '../src/insights/srs.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 2026;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const DAY = 86_400_000;
const t0 = Date.UTC(2026, 11, 15, 10, 0, 0);

ok(INTERVALS.join() === '1,3,7,16,35,80', 'the intervals are 1, 3, 7, 16, 35 and 80 days');
ok(today(t0) === Math.floor(Date.UTC(2026, 11, 15) / DAY) && today(t0 + 14 * 3600e3) === today(t0) + 1, 'a day number changes at midnight UTC');
ok(today(0) === 0 && today(DAY - 1) === 0 && today(DAY) === 1, 'day 0 is 1 January 1970');

let bad = '';
const fail = (m) => { if (!bad) bad = m; };
let srs = {};
let now = t0;
for (let step = 0; step < 3000; step++) {
  if (rnd() < 0.1) now += Math.floor(rnd() * 5) * DAY;
  const index = Math.floor(rnd() * 100), rating = ['again', 'good', 'easy'][Math.floor(rnd() * 3)];
  const before = JSON.stringify(srs), prev = srs[index];
  const next = rate(srs, index, rating, now);
  if (JSON.stringify(srs) !== before) fail(`step ${step}: the input changed`);
  const [due, st] = next[index];
  if (!Number.isInteger(st) || st < 0 || st > INTERVALS.length - 1) fail(`step ${step}: step ${st} outside the table`);
  if (rating === 'again' && !(st === 0 && due === today(now))) fail(`step ${step}: again gave step ${st}, due ${due - today(now)} days`);
  if (rating !== 'again' && due !== today(now) + INTERVALS[st]) fail(`step ${step}: due ${due} is not today + ${INTERVALS[st]}`);
  if (rating !== 'again' && prev && st < prev[1]) fail(`step ${step}: a ${rating} moved a card back`);
  if (rating === 'easy' && prev && prev[1] < INTERVALS.length - 1 && st !== Math.min(prev[1] + 2, INTERVALS.length - 1)) fail(`step ${step}: easy skipped wrong`);
  if (rating === 'good' && prev && st !== Math.min(prev[1] + 1, INTERVALS.length - 1)) fail(`step ${step}: good moved ${prev[1]} to ${st}`);
  for (const k of Object.keys(srs)) if (k !== String(index) && JSON.stringify(srs[k]) !== JSON.stringify(next[k])) fail(`step ${step}: card ${k} changed`);
  srs = next;
  if (step % 250 === 0 && JSON.stringify(readSrs({ srs: JSON.parse(JSON.stringify(srs)) })) !== JSON.stringify(srs)) fail(`step ${step}: the stored form does not read back`);
}
ok(bad === '', `3000 generated ratings: steps stay in the table, again is due today at step 0, good/easy never go back, due = today + interval, other cards untouched${bad ? ' - ' + bad : ''}`);
const saved = JSON.stringify({ srs });
ok(Object.keys(srs).length === 100 && saved.length < 4000, `a set of 100 rated cards is ${saved.length} bytes saved, under the 4000 limit`);
ok(readSrs({ srs: JSON.parse(JSON.stringify(srs)) }) && Object.keys(readSrs({ srs })).length === 100, 'all 100 cards read back');

// first rating of a new card
const fresh = (r) => rate({}, 0, r, t0)[0];
ok(fresh('good')[1] === 0 && fresh('good')[0] === today(t0) + 1, 'a new card rated good comes back tomorrow');
ok(fresh('easy')[1] === 1 && fresh('easy')[0] === today(t0) + 3, 'a new card rated easy skips to the 3-day step');
ok(fresh('again')[1] === 0 && fresh('again')[0] === today(t0), 'a new card rated again is due today');
ok(fresh('something else')[1] === 0, 'an unknown rating is treated like good');
let s = {};
for (let i = 0; i < 8; i++) s = rate(s, 4, 'good', t0);
ok(s[4][1] === 5 && s[4][0] === today(t0) + 80, 'eight "good" in a row end at the 80-day step and stay there');
s = rate(s, 4, 'again', t0);
ok(s[4][1] === 0 && s[4][0] === today(t0), 'a mistake sends even a well-known card back to the start');

// due cards
const d = { 0: [today(t0) - 3, 1], 1: [today(t0), 0], 2: [today(t0) + 1, 0], 7: [today(t0) - 1, 2], 120: [today(t0) - 1, 0] };
ok(dueIndexes(d, 10, t0).join() === '0,1,7', 'due cards are those due today or earlier, in card order');
ok(dueIndexes(d, 3, t0).join() === '0,1', 'cards past the end of the set are not due');
ok(dueIndexes({}, 10, t0).length === 0 && dueIndexes(d, 0, t0).length === 0, 'no ratings, or no cards, mean nothing is due');
ok(dueIndexes(d, 10, t0 + 2 * DAY).join() === '0,1,2,7', 'a card becomes due when its day arrives');

// reading what was stored
ok(Object.keys(readSrs(null)).length === 0 && Object.keys(readSrs({ srs: [1, 2] })).length === 0 && Object.keys(readSrs({ srs: 'x' })).length === 0, 'missing or malformed stored data is treated as nothing rated');
const odd = readSrs({ srs: { 3: [100, 99], 4: [100, -5], 5: 'x', 6: [1.5, 0], 7: [100], 1000: [1, 1], x: [1, 1], '-1': [1, 1] } });
ok(odd[3][1] === 5 && odd[4][1] === 0, 'a step outside the table is brought back inside');
ok(!('5' in odd) && !('6' in odd) && !('7' in odd), 'entries that are not two whole numbers are dropped');
ok(!('1000' in odd) && !('x' in odd) && !('-1' in odd), 'keys that are not card numbers of up to three digits are dropped');

// wording on the buttons
ok(nextLabel({}, 0, 'again') === 'again today', 'the again button says again today');
ok(nextLabel({}, 0, 'good') === 'tomorrow', 'a new card on good comes back tomorrow');
ok(nextLabel({}, 0, 'easy') === 'in 3 days', 'a new card on easy comes back in 3 days');
ok(nextLabel({ 0: [0, 5] }, 0, 'good') === 'in 80 days', 'the longest step is 80 days');

console.log(`\n${pass} checks passed`);
