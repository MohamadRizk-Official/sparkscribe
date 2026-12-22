// durationText (src/lib/billing.js): how remaining time and recording lengths are worded, around the minute and hour edges.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const B = await import(new URL('../src/lib/billing.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.equal(c[0], c[1], m); pass++; console.log('ok -', m); };
const d = B.durationText;

ok([d(0), '0 minutes'], 'zero seconds reads "0 minutes"');
ok([d(-30), '0 minutes'], 'a negative amount is treated as zero');
ok([d(1), 'less than a minute'], 'one second is "less than a minute"');
ok([d(59), 'less than a minute'], 'fifty-nine seconds is still "less than a minute"');
ok([d(0.4), '0 minutes'], 'under half a second rounds to nothing');
ok([d(60), '1 minute'], 'exactly sixty seconds is "1 minute", singular');
ok([d(120), '2 minutes'], 'two minutes is plural');
ok([d(3599), '60 minutes'], 'a second short of an hour rounds up to "60 minutes"');
ok([d(3600), '1 hour'], 'exactly an hour is "1 hour", singular');
ok([d(7200), '2 hours'], 'two hours is plural');
ok([d(3600 + 5 * 60), '1 hour 5 minutes'], 'an hour and five minutes names both');
ok([d(2 * 3600 + 60), '2 hours 1 minute'], 'singular and plural are chosen separately for hours and minutes');
ok([d(3600 + 20), '1 hour'], 'twenty seconds past the hour rounds the minutes away');

console.log(`${pass} checks passed`);
