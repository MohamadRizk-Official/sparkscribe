// Create-tool settings (src/lib/tool-settings.js): unknown values and unknown tools fall back safely, the cache key only names non-default
// choices, instructions are trimmed and capped, legacy keys map back, and the quiz length table covers short and long recordings.
import assert from 'node:assert/strict';
import { normalizeToolSettings, legacyKeyOf, isEngine2Key, describeSettings, quizQuestionCount, MAX_INSTRUCTIONS } from '../src/lib/tool-settings.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const same = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };

same(normalizeToolSettings('flashcards', {}).key, 'g2', 'defaults give only the engine key');
same(normalizeToolSettings('flashcards', null).settings, { size: 'standard', focus: 'balanced', explain: 'helpful' }, 'null settings fall back to the defaults');
same(normalizeToolSettings('flashcards', { size: 'more', focus: 'bogus' }), { settings: { size: 'more', focus: 'balanced', explain: 'helpful' }, key: 'g2;size=more' }, 'an unknown value is replaced by its default and left out of the key');
same(normalizeToolSettings('quiz', { difficulty: 'harder', types: 'true_false' }).key, 'g2;diff=harder;types=true_false', 'quiz keys use the short names diff and types');
same(normalizeToolSettings('summary', {}), { settings: {}, key: '' }, 'a tool without settings has an empty key');
same(normalizeToolSettings('nope', { size: 'more' }), { settings: {}, key: '' }, 'an unknown tool ignores whatever it is given');

const a = normalizeToolSettings('reply_draft', { instructions: '  hi   there  ' });
same(a.settings.instructions, 'hi there', 'instructions are trimmed and whitespace is collapsed');
ok(/^i=[0-9a-f]{8}$/.test(a.key), 'a draft with instructions gets an i=<8 hex> fingerprint');
ok(normalizeToolSettings('reply_draft', { instructions: 'a' }).key === normalizeToolSettings('reply_draft', { instructions: ' a ' }).key, 'the same instructions with extra spaces give the same key');
ok(normalizeToolSettings('reply_draft', { instructions: 'a' }).key !== normalizeToolSettings('reply_draft', { instructions: 'b' }).key, 'different instructions give different keys');
ok(normalizeToolSettings('followup_email', { instructions: 'x'.repeat(MAX_INSTRUCTIONS + 100) }).settings.instructions.length === MAX_INSTRUCTIONS, `instructions are capped at ${MAX_INSTRUCTIONS} characters`);
same(normalizeToolSettings('reply_draft', {}).key, '', 'a draft without instructions has the empty key');

same(legacyKeyOf('g2;size=more'), 'size=more', 'a g2 key maps back to the earlier key');
same(legacyKeyOf('g2'), '', 'the bare g2 key maps back to the empty key');
same(legacyKeyOf('size=more'), 'size=more', 'a key without g2 is returned unchanged');
ok(legacyKeyOf(null) === null, 'null stays null');
ok(isEngine2Key('g2;x') && isEngine2Key('g2'), 'g2 keys are recognised');
ok(!isEngine2Key('g22') && !isEngine2Key(undefined) && !isEngine2Key(''), 'g22, undefined and empty are not g2 keys');

same(describeSettings('quiz', { size: 'more', difficulty: 'harder', types: 'mixed' }), 'Long · Challenge', 'only non-default choices are described');
same(describeSettings('flashcards'), '', 'no settings: nothing to describe');
same(describeSettings('nope', { a: 1 }), '', 'an unknown tool describes nothing');
same(describeSettings('reply_draft', { instructions: 'x' }), 'with your instructions', 'instructions are mentioned, not quoted');

same([0, 4.9, 5, 100].map((m) => ['fewer', 'standard', 'more', undefined].map((s) => quizQuestionCount(m, s))),
  [[3, 5, 8, 5], [3, 5, 8, 5], [5, 10, 15, 10], [5, 10, 15, 10]], 'quiz lengths: 3/5/8 under five minutes, 5/10/15 from five minutes up');

console.log(`\n${pass} checks passed`);
