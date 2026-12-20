// Exam card wording (src/home/exam.js): the "today / tomorrow / in N days" label and the short date shown beside it.
// The module imports the Supabase client, so it is loaded through tests/vite-env-hook.mjs (no keys: "not configured").
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const E = await import(new URL('../src/home/exam.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

// ---- inDays
ok(E.inDays(0) === 'today', '0 days reads "today"');
ok(E.inDays(1) === 'tomorrow', '1 day reads "tomorrow"');
ok(E.inDays(2) === 'in 2 days', '2 days reads "in 2 days"');
ok(E.inDays(30) === 'in 30 days', '30 days reads "in 30 days"');
ok(E.inDays(365) === 'in 365 days', 'a year ahead keeps counting in days');

// ---- fmtExamDate: built from the calendar date itself, so the day never shifts with the time zone
const opts = { weekday: 'short', month: 'short', day: 'numeric' };
ok(E.fmtExamDate('2026-11-14') === new Date(2026, 10, 14).toLocaleDateString(undefined, opts), 'an ISO date is shown as a short weekday, month and day');
ok(E.fmtExamDate('2026-01-01') === new Date(2026, 0, 1).toLocaleDateString(undefined, opts), 'the first of January is not pushed back into the old year');
ok(E.fmtExamDate('2028-02-29') === new Date(2028, 1, 29).toLocaleDateString(undefined, opts), 'a leap day is kept');
ok(/\b14\b/.test(E.fmtExamDate('2026-11-14')), 'the day of the month is in the label');
ok(!/2026/.test(E.fmtExamDate('2026-11-14')), 'the year is left out');
ok(E.fmtExamDate('2026-12-31') !== E.fmtExamDate('2026-12-30'), 'neighbouring days read differently');

// ---- daysUntil agrees with the label for the three named cases
const now = new Date(2026, 5, 10, 12, 0);
ok(E.inDays(E.daysUntil('2026-06-10', now)) === 'today', 'the exam date today is labelled "today"');
ok(E.inDays(E.daysUntil('2026-06-11', now)) === 'tomorrow', 'the next date is labelled "tomorrow"');
ok(E.inDays(E.daysUntil('2026-06-20', now)) === 'in 10 days', 'ten days on is labelled "in 10 days"');

console.log(`\n${pass} checks passed`);
