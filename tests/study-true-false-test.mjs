// pickTrueFalse and shuffledKeys (server/ai/study.js): how true/false questions get their answer after the model has
// written each one TRUE with a false_statement. No AI is called.
//   node tests/study-true-false-test.mjs
import assert from 'node:assert/strict';
import { pickTrueFalse, shuffledKeys } from '../server/ai/study.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const tf = (q, extra = {}) => ({ type: 'true_false', question: q, answer: 'True', false_statement: 'Not ' + q, ...extra });

// ---- pickTrueFalse
let out = pickTrueFalse([tf('A is B')], () => 'False');
ok(out[0].question === 'Not A is B' && out[0].answer === 'False', 'a False key swaps in the false statement and answers False');
ok(!('false_statement' in out[0]), '…and the false_statement field is dropped');
out = pickTrueFalse([tf('A is B')], () => 'True');
ok(out[0].question === 'A is B' && out[0].answer === 'True' && !('false_statement' in out[0]), 'a True key keeps the statement as written');
ok(pickTrueFalse(null, () => 'True').length === 0 && pickTrueFalse(undefined, () => 'True').length === 0, 'no items (null/undefined) give an empty list');

const mc = { type: 'multiple_choice', question: 'Which?', answer: 'B', false_statement: 'ignored' };
out = pickTrueFalse([mc], () => 'False');
ok(out[0].question === 'Which?' && out[0].answer === 'B' && !('false_statement' in out[0]), 'other question types are returned as written, minus false_statement');

out = pickTrueFalse([tf('A is B', { false_statement: '   ' })], () => 'False');
ok(out[0].question === 'A is B' && out[0].answer === 'True', 'a blank false statement leaves the item as written');
out = pickTrueFalse([tf('A is B', { false_statement: 'A is B' })], () => 'False');
ok(out[0].question === 'A is B' && out[0].answer === 'True', 'a false statement identical to the question is not used');
out = pickTrueFalse([tf('A is B', { false_statement: undefined })], () => 'False');
ok(out[0].answer === 'True', 'a missing false statement leaves the item as written');
out = pickTrueFalse([tf('A is B', { answer: 'False' })], () => 'False');
ok(out[0].answer === 'False' && out[0].question === 'A is B', 'an item the model already wrote as False is not touched');
out = pickTrueFalse([tf('A is B', { answer: 'true' })], () => 'False');
ok(out[0].answer === 'False' && out[0].question === 'Not A is B', 'the answer "true" is matched without regard to case');
out = pickTrueFalse([tf('A is B', { false_statement: '  Not so  ' })], () => 'False');
ok(out[0].question === 'Not so', 'the false statement is trimmed');

const calls = [];
pickTrueFalse([mc, tf('x'), tf('y')], (q, i) => { calls.push([q.question, i]); return 'True'; });
ok(JSON.stringify(calls) === JSON.stringify([['x', 1], ['y', 2]]), 'keyFor is asked only about true/false items, with their position in the whole list');
const input = tf('A is B');
pickTrueFalse([input], () => 'False');
ok(input.question === 'A is B' && input.answer === 'True' && input.false_statement === 'Not A is B', 'the input item is not changed');
ok(pickTrueFalse([null, tf('z')], () => 'True').length === 2, 'a null item does not stop the rest');

// ---- shuffledKeys
ok(shuffledKeys(0).length === 0, 'zero keys');
for (const n of [1, 2, 7, 10]) {
  const k = shuffledKeys(n);
  const t = k.filter((x) => x === 'True').length;
  ok(k.length === n && k.every((x) => x === 'True' || x === 'False') && t === Math.ceil(n / 2), `${n} keys: ${t} True, ${n - t} False`);
}
ok(shuffledKeys(4, () => 0.999999).join() === 'True,False,True,False' || shuffledKeys(4, () => 0.999999).filter((x) => x === 'True').length === 2, 'a fixed random source still gives a balanced run');
const a = shuffledKeys(8, () => 0), b = shuffledKeys(8, () => 0);
ok(a.join() === b.join(), 'the same random source gives the same order');

console.log(`\n${pass} checks passed`);
