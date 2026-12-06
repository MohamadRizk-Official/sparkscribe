// quizQuestionCount, isEngine2Key and legacyKeyOf (src/lib/tool-settings.js): how many questions a quiz asks for by length and recording time, and how stored result keys map between the older and newer study engine.
import assert from 'node:assert/strict';
const T = await import(new URL('../src/lib/tool-settings.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(T.quizQuestionCount(30, 'fewer') === 5 && T.quizQuestionCount(30, 'standard') === 10 && T.quizQuestionCount(30, 'more') === 15, 'a normal recording gives 5 / 10 / 15 questions');
ok(T.quizQuestionCount(3, 'fewer') === 3 && T.quizQuestionCount(3, 'standard') === 5 && T.quizQuestionCount(3, 'more') === 8, 'a recording under 5 minutes gives 3 / 5 / 8 questions');
ok(T.quizQuestionCount(5, 'more') === 15 && T.quizQuestionCount(4.99, 'more') === 8, 'exactly 5 minutes counts as a normal recording');
ok(T.quizQuestionCount(30, undefined) === 10 && T.quizQuestionCount(30, 'weird') === 10, 'an unknown length gives the standard number');

ok(T.isEngine2Key('g2') && T.isEngine2Key('g2;size=more'), 'keys starting with g2 belong to the newer study engine');
ok(!T.isEngine2Key('g22') && !T.isEngine2Key('') && !T.isEngine2Key(null) && !T.isEngine2Key('size=more'), 'g22, empty, null and plain keys do not');
ok(T.legacyKeyOf('g2;size=more;diff=harder') === 'size=more;diff=harder', 'legacyKeyOf drops the g2 prefix');
ok(T.legacyKeyOf('g2') === '', 'a bare g2 key maps to the empty (default) key');
ok(T.legacyKeyOf('size=more') === 'size=more', 'a key without g2 is returned as it is');

const flash = T.normalizeToolSettings('flashcards', {});
ok(flash.key === 'g2' && T.legacyKeyOf(flash.key) === '', 'default flashcard settings give the g2 key, whose legacy key is empty');
const more = T.normalizeToolSettings('quiz', { size: 'more', difficulty: 'harder' });
ok(more.key === 'g2;size=more;diff=harder', 'non-default quiz choices are listed after g2 in a fixed order');
ok(T.legacyKeyOf(more.key) === 'size=more;diff=harder', 'and the legacy key is the same choices without g2');

console.log(`\n${pass} checks passed`);
