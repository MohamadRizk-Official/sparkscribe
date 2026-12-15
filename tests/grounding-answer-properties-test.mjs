// groundAnswer (server/ai/grounding.js) on generated model answers: a citation of a line the model was not given never survives, the cited lines
// are exactly the ones in the answer, the invalid count is the number of different wrong lines, the found and unsupported flags agree with the
// citations, running it twice changes nothing, and the words of the answer are kept. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
import { groundAnswer } from '../server/ai/grounding.js';
import { citedIds } from '../src/lib/segments.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 5150;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const words = ['The', 'deadline', 'is', 'Friday', 'and', 'the', 'budget', 'was', 'approved', 'later', 'No', 'date', 'was', 'mentioned', 'so', 'plan', 'ahead', 'Also', 'the', 'exam', 'covers', 'chapters'];
const make = () => {
  const out = [];
  for (let i = 0, n = 2 + Math.floor(rnd() * 16); i < n; i++) {
    out.push(pick(words) + (rnd() < 0.15 ? pick(['.', ',', '!']) : ''));
    if (rnd() < 0.35) { const ids = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => Math.floor(rnd() * 25)); out.push(rnd() < 0.5 ? `[${ids.join(', ')}]` : ids.map((x) => `[${x}]`).join('')); }
  }
  return out.join(' ');
};

let bad = '', cited = 0, foundCount = 0, unsupportedCount = 0;
const fail = (m) => { if (!bad) bad = m; };
for (let i = 0; i < 2000; i++) {
  const text = make();
  const allowedIds = Array.from({ length: 25 }, (_, k) => k).filter(() => rnd() < 0.5);
  const allowed = new Set(allowedIds);
  const g = groundAnswer(text, allowedIds);
  const fromText = citedIds(g.answer);
  if (fromText.some((n) => !allowed.has(n))) fail(`a citation of a line that was not given survived: ${text}`);
  if (JSON.stringify(g.refs) !== JSON.stringify(fromText)) fail(`refs differ from the citations in the answer: ${text}`);
  const rawInvalid = new Set(citedIds(text).filter((n) => !allowed.has(n)));
  if (g.invalidCitations !== rawInvalid.size) fail(`invalidCitations ${g.invalidCitations} vs ${rawInvalid.size}: ${text}`);
  for (const n of citedIds(text)) if (allowed.has(n) && !g.refs.includes(n)) fail(`a valid citation was lost: ${text}`);
  if (g.unsupported !== (g.found && g.refs.length === 0)) fail(`unsupported flag wrong: ${text}`);
  if (g.refs.length && !g.found) fail('cited but not found');
  if (!g.found && g.refs.length) fail('not found with refs');
  const again = groundAnswer(g.answer, allowedIds);
  if (again.answer !== g.answer || JSON.stringify(again.refs) !== JSON.stringify(g.refs) || again.invalidCitations !== 0) fail(`not stable on a second run: ${JSON.stringify(g.answer)} -> ${JSON.stringify(again.answer)}`);
  const wordsOf = (s) => s.replace(/\[\d+(?:\s*,\s*\d+)*\]/g, ' ').split(/\s+/).filter(Boolean).join(' ').replace(/\s+([.,;:!?])/g, '$1');
  if (wordsOf(g.answer) !== wordsOf(text.trim())) fail(`words changed: ${JSON.stringify(text)} -> ${JSON.stringify(g.answer)}`);
  if (g.answer !== g.answer.trim()) fail('answer has white space at the ends');
  cited += g.refs.length; foundCount += g.found ? 1 : 0; unsupportedCount += g.unsupported ? 1 : 0;
}
ok(bad === '', `2000 generated answers: no wrong citation survives, refs match the answer, the invalid count is right, flags agree, a second run changes nothing, words are kept${bad ? ' - ' + bad : ''}`);
ok(cited > 500 && foundCount > 500 && unsupportedCount > 100, `the run covered cited, found and unsupported answers (${cited} refs, ${foundCount} found, ${unsupportedCount} unsupported)`);

const g = groundAnswer('Due Friday [3][99].', [3]);
ok(g.answer === 'Due Friday [3].' && g.refs.join() === '3' && g.invalidCitations === 1 && g.found && !g.unsupported, 'one good and one wrong citation: the wrong one is removed and counted');
ok(groundAnswer('Due Friday [3, 4].', [3]).answer === 'Due Friday [3].', 'a group keeps only the lines that were given');
ok(groundAnswer('Due Friday [3] and [3].', [3]).refs.join() === '3', 'a line cited twice is listed once');
ok(groundAnswer('Due Friday.', [3]).unsupported === true && groundAnswer('Due Friday.', [3]).found === true, 'a claim with no citation is found but unsupported');
ok(groundAnswer('No deadline was mentioned.', [3]).found === false && groundAnswer('No deadline was mentioned.', [3]).unsupported === false, 'an answer that says it was not mentioned is a valid "not in the recording" answer');
ok(groundAnswer("I couldn't find that in this recording.", []).found === false, 'the standard not-found sentence is not found');
ok(groundAnswer('', [1]).answer === '' && groundAnswer(null, [1]).answer === '' && groundAnswer(undefined, []).refs.length === 0, 'empty, null and undefined give an empty answer');
ok(!groundAnswer('See [1].', []).answer.includes('[') && groundAnswer('See [1].', []).invalidCitations === 1, 'with no lines given every citation is removed (the space left before the full stop is a known gap: docs/FOUND-ISSUES.md #1)');
ok(groundAnswer('See [7].', new Set([7])).refs.join() === '7' && groundAnswer('See [7].', [7, 7, 7]).refs.join() === '7', 'the allowed lines may be a set or a list with repeats');

console.log(`\n${pass} checks passed`);
