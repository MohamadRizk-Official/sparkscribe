// Server tool helpers in server/ai/tools.js: cardCount sizes and unverifiedDetails (details the recording never mentions).
import assert from 'node:assert/strict';
const T = await import(new URL('../server/ai/tools.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

eq([1, 9].map((m) => T.cardCount(m)), [8, 8], 'recordings under 10 minutes get 8 cards');
eq([10, 39].map((m) => T.cardCount(m)), [15, 15], '10 to 39 minutes get 15 cards');
eq([40, 100].map((m) => T.cardCount(m)), [25, 25], '40 minutes and longer get 25 cards');
eq([5, 20, 60].map((m) => T.cardCount(m, 'fewer')), [5, 8, 13], '"fewer" halves the count, never below 5');
eq([5, 20, 60].map((m) => T.cardCount(m, 'more')), [13, 24, 40], '"more" is about 1.6 times the count, never above 40');
eq(T.cardCount(20, 'normal'), 15, 'any other size keeps the base count');

eq(T.unverifiedDetails('Meet Friday at 3pm, $50 or 20%, ASAP in March.', 'we said friday works'), ['3pm', '$50', '20%', 'ASAP', 'March'], 'dates, times, amounts, percentages and urgency words missing from the recording are listed (a weekday that was said is not)');
eq(T.unverifiedDetails('See you tomorrow', 'ok see you tomorrow then'), [], 'a detail the recording does mention is not flagged');
eq(T.unverifiedDetails('', ''), [], 'empty text has no details');
eq(T.unverifiedDetails(null, null), [], 'null text does not throw');
eq(T.unverifiedDetails('Friday, Friday and Friday', 'nothing').length, 1, 'each detail is listed once');
const many = Array.from({ length: 15 }, (_, i) => String(100 + i)).join(' ');
eq(T.unverifiedDetails(many, 'nothing').length, 10, 'at most 10 details are returned');
eq(T.PLAN_STATUSES, ['open', 'completed_in_recording', 'discussed_only', 'cancelled', 'unclear'], 'the action-plan statuses');
eq(T.ARTIFACT_KINDS.includes('flashcards') && T.ARTIFACT_KINDS.includes('quiz'), true, 'flashcards and quiz are artifact kinds');
console.log(`\n${pass} checks passed`);
