// The reading-view cleaner (src/lib/clean.js cleanText) and the repetition cutter (src/engine/loops.js cutTextLoop) on generated lines: the cleaner
// never adds a word, never makes a line longer, never loses or reorders a number, always leaves something to read, and never leaves a hesitation
// sound it lists; the loop cutter only removes words from the end, only cuts real loops (not emphasis), and what it leaves has no loop in it.
// A fixed seed makes every run identical. (Stray punctuation after a removed closing filler and doubled stutters are a known gap: docs/FOUND-ISSUES.md #14.)
import assert from 'node:assert/strict';
import { cleanText } from '../src/lib/clean.js';
import { cutTextLoop, tailRepetition, isLoopRun, LOOP_SINGLE_REPS, LOOP_UNIT_REPS } from '../src/engine/loops.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 31337;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const bits = ['the', 'cell', 'um', 'uh,', 'I', 'think', 'think,', 'so', 'we', 'are', '2024', '42', 'not', 'Hmm.', 'er', 'you', 'know?', 'I-', 'w-', 'well,', 'okay.', 'Energy', 'is', 'and', 'no,', 'ähm', 'ça', 'va', '3.5'];
const line = () => Array.from({ length: 1 + Math.floor(rnd() * 14) }, () => pick(bits)).join(' ');
const keys = (s) => s.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) || [];
const nums = (s) => (s.match(/\d+(?:\.\d+)?/g) || []).join(',');

let bad = '';
const fail = (m) => { if (!bad) bad = m; };
for (let i = 0; i < 3000; i++) {
  const t = line(), c = cleanText(t);
  const have = new Set(keys(t));
  if (keys(c).some((w) => !have.has(w))) fail(`a word was added: ${JSON.stringify(t)} -> ${JSON.stringify(c)}`);
  if (c.length > t.length) fail(`longer: ${JSON.stringify(t)} -> ${JSON.stringify(c)}`);
  if (nums(c) !== nums(t)) fail(`numbers changed: ${JSON.stringify(t)} -> ${JSON.stringify(c)}`);
  if (!/[\p{L}\p{N}]/u.test(c)) fail(`nothing left: ${JSON.stringify(t)}`);
  if (c !== c.trim() || /\s{2,}/.test(c) && !/\s{2,}/.test(t)) fail(`white space: ${JSON.stringify(c)}`);
  if (/\s[,.;:!?…]/.test(c) && !/\s[,.;:!?…]/.test(t)) fail(`space before punctuation: ${JSON.stringify(c)}`);
}
ok(bad === '', `3000 generated lines: the cleaner adds no word, never gets longer, keeps every number in order, leaves text, and leaves tidy spacing${bad ? ' - ' + bad : ''}`);

bad = '';
for (let i = 0; i < 1500; i++) {
  const t = Array.from({ length: 2 + Math.floor(rnd() * 8) }, () => pick(['um', 'uh', 'hmm', 'er', 'cell', 'energy', 'is'])).join(' ');
  const c = cleanText(t);
  if (/[\p{L}]/u.test(t.replace(/\b(?:um|uh|hmm|er)\b/gi, '')) && /(^|\s)(?:um|uh|hmm|er)(?=[\s,.]|$)/i.test(c)) fail(`a listed filler is still there: ${JSON.stringify(t)} -> ${JSON.stringify(c)}`);
}
ok(bad === '', 'a hesitation sound the cleaner lists never survives in a line that has real words');
ok(cleanText('um uh er') === 'um uh er' && cleanText('Hmm.') === 'Hmm.', 'a line that is only hesitation stays as it was rather than becoming empty');
ok(cleanText('') === '' && cleanText(null) === '' && cleanText(undefined) === '', 'empty input comes back empty');
ok(cleanText('Um, we start.') === 'We start.', 'a filler at the start of a sentence goes and the next word gets a capital');
ok(cleanText('We, um, need it.') === 'We need it.', 'a filler between commas goes with them');
ok(cleanText('I- I think so') === 'I think so' && cleanText('the the plan') === 'the plan', 'a stutter and a repeated word are collapsed');
ok(cleanText('no, no, no') === 'no, no, no', 'emphasis with commas is kept');
ok(cleanText('call 2 2 now') === 'call 2 2 now', 'repeated numbers are left alone');
ok(cleanText('You know, I mean, like, so well') === 'You know, I mean, like, so well', 'words that can carry meaning are kept');
const once = ['I think, I think we should', 'so so so so', 'a b a b a b c'].map(cleanText);
ok(once[0] === 'I think we should' && once[2].startsWith('a b'), 'a repeated phrase of two words keeps one copy');

// ---- loops
bad = '';
for (let i = 0; i < 2000; i++) {
  const lead = Array.from({ length: Math.floor(rnd() * 8) }, () => pick(['the', 'cell', 'is', 'you', 'know?', 'a'])).join(' ');
  const unit = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => pick(['so', 'I hope', 'um', 'right?', 'go', 'now'])).join(' ');
  const reps = 1 + Math.floor(rnd() * 14);
  const text = `${lead} ${Array(reps).fill(unit).join(' ')}`.trim();
  const r = cutTextLoop(text);
  const nWords = text.split(/\s+/).filter(Boolean).length;
  if (r) {
    const out = r.text.split(/\s+/).filter(Boolean);
    if (out.length >= nWords) fail(`cut nothing: ${JSON.stringify(text)}`);
    if (r.loop.removedWords <= 0 || r.loop.repeats < 1) fail(`odd loop info ${JSON.stringify(r.loop)}`);
    const start = text.split(/\s+/).filter(Boolean).slice(0, 3).join(' ').replace(/[,;:]/g, '');
    if (out.length > 2 && !r.text.replace(/[,;:]/g, '').startsWith(start)) fail(`the start changed: ${JSON.stringify(text)} -> ${JSON.stringify(r.text)}`);
    const again = cutTextLoop(r.text);
    if (again) fail(`a second cut found another loop in ${JSON.stringify(r.text)}`);
  }
}
ok(bad === '', `2000 generated lines with a repeated ending: a cut always removes words, keeps the start, and leaves no loop to cut again${bad ? ' - ' + bad : ''}`);
ok(cutTextLoop('so so so so so so so') === null && cutTextLoop('so so so so so so so so') !== null, 'a single word is a loop from the 8th repeat, not before');
ok(cutTextLoop('I hope so. I hope so. I hope so. I hope so. I hope so.') === null && cutTextLoop(Array(6).fill('I hope so.').join(' ')) !== null, 'a phrase is a loop from the 6th repeat');
ok(cutTextLoop('you know? so so so so so so so so so').text === 'you know?', 'a repeated single word leaves none of the run behind');
ok(cutTextLoop(Array(7).fill('I hope so.').join(' ')).text === 'I hope so.', 'a repeated phrase keeps one copy');
ok(cutTextLoop('very, very important') === null && cutTextLoop('no, no, no, no') === null, 'ordinary emphasis is never cut');
ok(cutTextLoop('') === null && cutTextLoop('word') === null, 'empty and one-word text have no loop');
ok(cutTextLoop('so so so') === null && cutTextLoop('ok so so so', ['so']).text === 'ok', 'when the decoder already stopped on a unit, even a short run of it is cut');
ok(isLoopRun(1, LOOP_SINGLE_REPS) && !isLoopRun(1, LOOP_SINGLE_REPS - 1) && isLoopRun(2, LOOP_UNIT_REPS) && !isLoopRun(2, LOOP_UNIT_REPS - 1), 'the repeat limits are 8 for one token and 6 for a unit');
const t = tailRepetition(['a', 'b', 'x', 'y', 'x', 'y', 'x', 'y']);
ok(t.unit === 2 && t.reps === 3 && t.start === 2, 'tailRepetition finds the unit repeated at the end and where it starts');
ok(tailRepetition(['a', 'b', 'c']) === null && tailRepetition([]) === null, 'no repetition gives null');

console.log(`\n${pass} checks passed`);
