// The passage shown under a cited source (src/insights/answer-format.js bestExcerpt): which sentence of a long transcript line is
// picked for a claim, how the window grows around it, where "…" marks the cuts, and the word-boundary cut for one very long sentence.
import assert from 'node:assert/strict';
import { bestExcerpt } from '../src/insights/answer-format.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const s1 = 'First we talked about lunch plans and the weather.';
const s2 = 'Then the budget was approved by the board on Tuesday.';
const s3 = 'After that the chair thanked everybody for coming today.';
const s4 = 'Finally the meeting closed with a short prayer.';
const line = [s1, s2, s3, s4].join(' ');

// which sentence is the centre of the excerpt
const budget = bestExcerpt(line, 'budget approved board', 60);
ok(budget.includes(s2) && !budget.includes(s1) && !budget.includes(s3), 'with room for one sentence, the sentence that shares the most words with the claim is chosen');
ok(budget.startsWith('… ') && budget.endsWith(' …'), 'text cut away on both sides is marked at both ends');

// the ends of the line
const last = bestExcerpt(line, 'prayer closed meeting', 100);
ok(last.includes(s4) && last.startsWith('… ') && !last.endsWith('…'), 'the last sentence has a leading mark and no trailing one (nothing follows it)');
const first = bestExcerpt(line, 'lunch weather', 60);
ok(first === `${s1} …`, 'the first sentence has no leading mark, only a trailing one');
ok(bestExcerpt(line, 'zebra giraffe', 60) === `${s1} …`, 'a claim that matches nothing falls back to the first sentence');

// growing the window
const wide = bestExcerpt(line, 'budget approved board', 120);
ok(wide.includes(s1) && wide.includes(s2) && !wide.includes(s3), 'a longer limit adds the neighbouring sentence that fits, shorter one first');
ok(bestExcerpt(line, 'budget', line.length) === line, 'a limit as long as the line returns the whole line');
ok(bestExcerpt(line, 'budget', 55).length <= 55 + 4, 'the excerpt never runs more than the limit plus the marks');

// stop words and very short words do not count towards the match
const noisy = 'The the the and and. A cat sat on the old wooden fence all afternoon long today. Nothing else happened.';
ok(bestExcerpt(noisy, 'the and of to cat fence', 60).includes('cat sat on the old wooden fence'), 'only content words decide the match, not "the" and "and"');

// a single sentence longer than the limit is cut at a word boundary
const one = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega';
const cut = bestExcerpt(one, 'alpha', 50);
ok(cut.endsWith(' …') && cut.length <= 52, 'one sentence over the limit is cut and marked');
ok(cut.slice(0, -2).trim().split(' ').every((w) => one.split(' ').includes(w)), 'the cut falls between words, never inside one');
ok(bestExcerpt('  padded line  ', 'x') === 'padded line', 'surrounding spaces are trimmed from a short line');
ok(bestExcerpt(12345, 'x') === '12345', 'a number is read as text');
console.log(`${pass} checks passed`);
