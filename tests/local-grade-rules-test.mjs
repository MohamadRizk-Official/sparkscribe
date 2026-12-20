// Instant short-answer check without AI (localGrade in src/insights/tools.js): the 75% rule, accepted alternatives, typo limits by word length, and what is never accepted.
// The module imports the Supabase client, so it is loaded through tests/vite-env-hook.mjs (no keys: "not configured").
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const { localGrade } = await import(new URL('../src/insights/tools.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const grade = (given, q) => localGrade(given, q);

// ---- nothing to check
ok(grade('', { answer: 'mitosis' }) === null && grade('   ', { answer: 'mitosis' }) === null, 'an empty or blank answer is never marked right');
ok(grade('?!', { answer: 'mitosis' }) === null, 'an answer with no words in it is never marked right');
ok(grade('x', { answer: '' }) === null, 'a question with no expected answer matches nothing');

// ---- same words, however they are written
ok(grade('Mitosis!', { answer: 'mitosis' }).typo === false, 'case and punctuation are ignored and it is not called a typo');
ok(grade('the cell membrane', { answer: 'cell membrane' }).verdict === 'correct', 'filler words such as "the" are ignored');
ok(grade('door dash', { answer: 'doordash' }).typo === false && grade('DoorDash', { answer: 'door dash' }).typo === false, 'a spaced and a joined spelling are the same answer');
ok(grade('photosynthesis in leaves', { answer: 'photosynthesis' }).verdict === 'correct', 'extra words around the right answer are fine');

// ---- the 75% rule
ok(grade('one two three', { answer: 'one two three four' }) !== null, 'three of four expected words (75%) is accepted');
ok(grade('one two', { answer: 'one two three four' }) === null, 'two of four expected words (50%) is not');
ok(grade('membrane', { answer: 'cell membrane' }) === null, 'half of a two-word answer is not enough');
ok(grade('cell wall', { answer: 'cell membrane' }) === null, 'a wrong second word is not accepted');

// ---- accepted alternatives
const q = { answer: 'cell membrane', accept: ['plasma membrane'] };
ok(grade('plasma membrane', q).verdict === 'correct', 'a listed alternative is accepted');
ok(grade('cell membrane', q).verdict === 'correct', 'the main answer still works when alternatives exist');
ok(grade('plasma', q) === null, 'half of an alternative is not accepted either');
ok(grade('hello', { answer: '', accept: ['hello'] }).verdict === 'correct', 'an empty main answer does not stop the alternatives being checked');

// ---- typo limits depend on the word length
ok(grade('cat', { answer: 'cut' }) === null, 'a three-letter word must be exact');
ok(grade('osmsis', { answer: 'osmosis' }).typo === true, 'a seven-letter word may miss one letter and is flagged as a typo');
ok(grade('endoplasmic reticulim', { answer: 'endoplasmic reticulum' }).typo === true, 'one slip in a long phrase is accepted and flagged');

// ---- the result shape
const r = grade('mitosis', { answer: 'mitosis' });
ok(Object.keys(r).sort().join() === 'typo,verdict', 'a result has exactly a verdict and a typo flag');

console.log(`\n${pass} checks passed`);
