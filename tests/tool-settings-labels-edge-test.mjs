// quizQuestionCount and describeSettings (src/lib/tool-settings.js): the numbers and labels the setup shows.
import assert from 'node:assert/strict';
import { quizQuestionCount, describeSettings, TOOL_SETTINGS } from '../src/lib/tool-settings.js';

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

eq([2, 4.9].map((m) => ['fewer', 'standard', 'more'].map((s) => quizQuestionCount(m, s))), [[3, 5, 8], [3, 5, 8]], 'under 5 minutes: 3 / 5 / 8 questions');
eq([5, 10, 90].map((m) => ['fewer', 'standard', 'more'].map((s) => quizQuestionCount(m, s))), [[5, 10, 15], [5, 10, 15], [5, 10, 15]], 'from 5 minutes: 5 / 10 / 15 questions');
eq(quizQuestionCount(10, 'nonsense'), 10, 'an unknown size is the standard length');
eq(quizQuestionCount(10, undefined), 10, 'a missing size is the standard length');

eq(describeSettings('quiz', { size: 'more', difficulty: 'standard', types: 'true_false' }), 'Long · True / False', 'only non-default choices are named');
eq(describeSettings('quiz', {}), '', 'defaults describe as nothing');
eq(describeSettings('quiz'), '', 'missing settings describe as nothing');
eq(describeSettings('reply_draft', { instructions: 'x' }), 'with your instructions', 'instructions are mentioned, never quoted');
eq(describeSettings('nope', { size: 'more' }), '', 'an unknown tool describes as nothing');
eq(describeSettings('flashcards', { size: 'bogus' }) === undefined, false, 'an unknown option does not throw');

for (const [kind, spec] of Object.entries(TOOL_SETTINGS)) {
  for (const [name, s] of Object.entries(spec)) {
    eq(Object.hasOwn(s.options, s.def), true, `${kind}.${name}: the default is one of its options`);
  }
}

console.log(`\n${pass} checks passed`);
