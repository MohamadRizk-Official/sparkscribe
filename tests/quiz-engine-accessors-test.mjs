// Quiz run accessors (src/insights/quiz-engine.js): the current item, how many questions are answered and how many were right,
// read from a run built with newRun. The run is plain data, so nothing is mocked.
import assert from 'node:assert/strict';
import * as Q from '../src/insights/quiz-engine.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const questions = [
  { type: 'multiple_choice', question: 'Q1', choices: ['a', 'b'], answer: 'a' },
  { type: 'multiple_choice', question: 'Q2', choices: ['c', 'd'], answer: 'd' },
  { type: 'multiple_choice', question: 'Q3', choices: ['e', 'f'], answer: 'e' },
];
const run = Q.newRun(questions);

ok(Q.currentItem(run) === run.items[0], 'a new run starts on its first item');
ok(Q.answeredCount(run) === 0 && Q.correctCount(run) === 0, 'nothing is answered or correct at the start');

ok(Q.answer(run, questions, 'a') === true, 'a right choice is reported as correct');
ok(Q.answeredCount(run) === 1 && Q.correctCount(run) === 1, 'one answered, one correct');

Q.advance(run);
ok(Q.currentItem(run) === run.items[1], 'advance moves the current item on by one');
ok(Q.answer(run, questions, 'c') === false, 'a wrong choice is reported as incorrect');
ok(Q.answeredCount(run) === 2 && Q.correctCount(run) === 1, 'two answered, still one correct');
ok(run.answers[1].given === 'c' && run.answers[1].verdict === 'incorrect', 'the given answer and its verdict are kept for the summary');

ok(run.answers[2] === undefined || run.answers[2] === null, 'an item not yet reached has no answer');
ok(Q.answeredCount(run) === run.answers.filter(Boolean).length, 'answeredCount counts only the filled slots');

console.log(`\n${pass} checks passed`);
