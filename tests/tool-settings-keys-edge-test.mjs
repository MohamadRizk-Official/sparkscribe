// Cache keys from normalizeToolSettings (src/lib/tool-settings.js): defaults are left out, unknown values fall back,
// instructions are fingerprinted, and the study engines keep their own "g2" prefix.
import assert from 'node:assert/strict';
import { normalizeToolSettings, isEngine2Key, legacyKeyOf, MAX_INSTRUCTIONS } from '../src/lib/tool-settings.js';

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

eq(normalizeToolSettings('flashcards'), { settings: { size: 'standard', focus: 'balanced', explain: 'helpful' }, key: 'g2' }, 'default flashcards settings give just the engine key');
eq(normalizeToolSettings('flashcards', null).key, 'g2', 'null settings are treated as defaults');
eq(normalizeToolSettings('flashcards', { size: 'more', focus: 'bogus', explain: 'every' }),
  { settings: { size: 'more', focus: 'balanced', explain: 'every' }, key: 'g2;size=more;expl=every' }, 'an unknown value falls back to its default and stays out of the key');
eq(normalizeToolSettings('quiz', { types: 'true_false', difficulty: 'harder' }).key, 'g2;diff=harder;types=true_false', 'quiz keys follow the setting order, not the input order');
eq(normalizeToolSettings('study_guide', { focus: 'exam' }).key, 'g2;focus=exam', 'study guides use the engine key too');
eq(normalizeToolSettings('summary', { size: 'more' }), { settings: {}, key: '' }, 'a tool with no settings has the empty key');

const a = normalizeToolSettings('reply_draft', { instructions: '  Say   yes\n please ' });
eq(a.settings.instructions, 'Say yes please', 'instruction whitespace is collapsed');
eq(a.key, 'i=6212a747', 'the instructions fingerprint is pinned: changing it would orphan every saved draft');
eq(normalizeToolSettings('reply_draft', { instructions: 'Say yes please' }).key, a.key, 'the same words in other spacing give the same key');
eq(normalizeToolSettings('reply_draft', { instructions: 'Say no please' }).key === a.key, false, 'different instructions give a different key');
eq(normalizeToolSettings('reply_draft', {}).key, '', 'no instructions leaves the key empty');
eq(normalizeToolSettings('reply_draft', { instructions: 'x'.repeat(900) }).settings.instructions.length, MAX_INSTRUCTIONS, 'instructions are cut to the maximum length');
eq(normalizeToolSettings('followup_email', { instructions: 'hi' }).key.startsWith('i='), true, 'follow-up emails take instructions too');

eq([isEngine2Key('g2;size=more'), isEngine2Key('g2'), isEngine2Key('size=more'), isEngine2Key(null), isEngine2Key('g22')], [true, true, false, false, false], 'isEngine2Key matches the prefix exactly');
eq([legacyKeyOf('g2;size=more'), legacyKeyOf('g2'), legacyKeyOf('size=more')], ['size=more', '', 'size=more'], 'legacyKeyOf strips the engine prefix');

console.log(`\n${pass} checks passed`);
