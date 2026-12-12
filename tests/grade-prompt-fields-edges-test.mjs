// What the quiz grader is allowed to send to the model (server/ai/service.js gradePromptFields): every field is cut to a
// fixed length with whitespace collapsed, and a stored question with missing or wrongly typed fields cannot break it.
import assert from 'node:assert/strict';
const { gradePromptFields } = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };

const empty = gradePromptFields({}, '', '');
eq(empty, { question: '', expected: '', accept: [], explanation: '', evidence: '', answer: '' }, 'an empty question gives empty strings and an empty accept list');

const none = gradePromptFields({ question: null, answer: undefined, explanation: null, accept: null }, undefined, undefined);
ok(none.question === '' && none.expected === '' && none.explanation === '' && none.answer === '', 'null and undefined fields become empty strings (not the text "null")');
eq(none.accept, [], 'a null accept list is empty');

eq(gradePromptFields({ accept: 'energy' }, '', '').accept, [], 'accept that is a string rather than a list is ignored');
eq(gradePromptFields({ accept: { 0: 'energy' } }, '', '').accept, [], 'accept that is an object rather than a list is ignored');

const spaced = gradePromptFields({ question: '  What   is\n\tATP?  ' }, '', '  a   molecule\n');
ok(spaced.question === 'What is ATP?', 'runs of whitespace and newlines in the question become single spaces');
ok(spaced.answer === 'a molecule', "the student's answer is trimmed and its whitespace collapsed");

const longEdge = gradePromptFields({ question: 'q'.repeat(300), answer: 'a'.repeat(200), explanation: 'e'.repeat(400) }, '', 'g'.repeat(200));
ok(longEdge.question.length === 300 && longEdge.expected.length === 200 && longEdge.explanation.length === 400 && longEdge.answer.length === 200, 'values exactly at the limits are kept whole');
const longOver = gradePromptFields({ question: 'q'.repeat(301), answer: 'a'.repeat(201), explanation: 'e'.repeat(401) }, '', 'g'.repeat(201));
ok(longOver.question.length === 300 && longOver.expected.length === 200 && longOver.explanation.length === 400 && longOver.answer.length === 200, 'one character over each limit is cut off');

const many = gradePromptFields({ accept: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'a10'] }, '', '');
eq(many.accept, ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'], 'only the first eight accepted answers are kept, in order');
ok(gradePromptFields({ accept: ['x'.repeat(500)] }, '', '').accept[0].length === 120, 'each accepted answer is cut to 120 characters');
eq(gradePromptFields({ accept: [1, null, 'ok'] }, '', '').accept, ['1', '', 'ok'], 'non-text accepted answers are turned into text and keep their position');

// evidence joins the stored evidence and the transcript lines, skipping whichever is empty
ok(gradePromptFields({ evidence: 'said it' }, 'line one', '').evidence === 'said it / line one', 'stored evidence and transcript lines are joined with " / "');
ok(gradePromptFields({ evidence: '' }, 'line one', '').evidence === 'line one', 'no stored evidence: just the transcript lines');
ok(gradePromptFields({ evidence: 'said it' }, '', '').evidence === 'said it', 'no transcript lines: just the stored evidence');
ok(gradePromptFields({ evidence: 'e'.repeat(1000) }, 'l'.repeat(1000), '').evidence.length === 1200, 'the combined evidence is cut to 1,200 characters');
ok(gradePromptFields({ question: 12345 }, '', '').question === '12345', 'a number in the question field is read as text');
console.log(`${pass} checks passed`);
