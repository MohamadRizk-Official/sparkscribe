// Study map text helpers in server/ai/studymap.js: lectureOverview, optionsLine, cautionFor, transcriptWordSet, unseenNames.
import assert from 'node:assert/strict';
const M = await import(new URL('../server/ai/studymap.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

// lectureOverview: one line per concept for the checker prompt
eq(M.lectureOverview({ concepts: [{ name: 'Inflation', held_by: 'Keynes', summary: 'Prices\n  rise' }, { name: 'Bonds', summary: null }] }), '- Inflation (Keynes): Prices rise\n- Bonds: ', 'one line per concept, with the holder in brackets and whitespace in the summary collapsed');
eq([M.lectureOverview(null), M.lectureOverview({ concepts: [] })], ['', ''], 'no map or no concepts give an empty overview');
eq(M.lectureOverview({ concepts: [{ name: 'A', summary: 'x'.repeat(10000) }] }).length, 9000, 'the overview is cut to 9000 characters');

// optionsLine: the options as the checker sees them
eq(M.optionsLine({ type: 'multiple_choice', options: ['red', 'blue', 'green'] }), 'Options: (A) red  (B) blue  (C) green\n', 'multiple choice options are lettered');
eq(M.optionsLine({ type: 'true_false' }), 'Options: (A) True  (B) False\n', 'a true/false item always shows True and False');
eq(M.optionsLine({ type: 'short_answer', options: ['a'] }), '', 'a short-answer item has no options line');
eq(M.optionsLine({ type: 'multiple_choice', options: [] }), '', 'a multiple-choice item with no options has no options line');

// cautionFor
eq(M.cautionFor(['Keynes']), 'Check the recording: “Keynes” may be misheard in the automatic transcript.', 'a caution names the term in curly quotes');
eq(M.cautionFor(['A', 'B']), 'Check the recording: “A”, “B” may be misheard in the automatic transcript.', 'several terms are separated by commas');

// transcriptWordSet / unseenNames
const words = M.transcriptWordSet([{ text: 'Keynesian al-Khaldun says Inflation, rises.' }, { text: 'Café déjà' }]);
eq([...words].sort(), ['al', 'cafe', 'deja', 'inflation', 'keynesian', 'khaldun', 'rises', 'says'], 'words are lower-cased, accents removed, hyphenated words kept in parts, punctuation dropped');
const seen = M.transcriptWordSet([{ text: 'keynes said the plan failed and smith agreed' }]);
eq(M.unseenNames('According to Keynes the Bretton Woods plan failed. Smith agreed.', seen), ['Bretton', 'Woods'], 'capitalised names the transcript never contains are listed; names it has are not');
eq(M.unseenNames('He met al-Khaldun and Keynesians.', M.transcriptWordSet([{ text: 'al-khaldun keynesian' }])), [], 'a close form of a transcript word (Keynesians ~ Keynesian) counts as seen');
eq([M.unseenNames('', new Set()), M.unseenNames(null, new Set())], [[], []], 'empty or null text has no unseen names');
eq(M.unseenNames('See Bretton and Bretton again.', new Set()), ['Bretton'], 'a name is listed once');
console.log(`\n${pass} checks passed`);
