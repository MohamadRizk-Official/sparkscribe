// Clock text and citations in src/lib/segments.js on generated input: fmtClock and parseClock agree for every whole second up to 99 hours,
// the clock text always has the m:ss or h:mm:ss shape, and for model text with citations, citedIds and splitCitations agree with each
// other: every kept id was valid and cited, every cited valid id is kept, the plain parts hold no citation, and the words of the text are kept
// in order. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
import { fmtClock, parseClock, citedIds, splitCitations, modelLine, estimateTokens } from '../src/lib/segments.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

let bad = '';
const fail = (m) => { if (!bad) bad = m; };
for (let i = 0; i < 5000; i++) {
  const s = Math.floor(rnd() * 99 * 3600);
  const c = fmtClock(s);
  if (!/^(?:\d{1,2}:\d{2}:\d{2}|\d{1,2}:\d{2})$/.test(c)) fail(`shape of ${c}`);
  if (parseClock(c) !== s) fail(`${s} -> ${c} -> ${parseClock(c)}`);
  if (s < 3600 && c.split(':').length !== 2) fail(`${c} has hours for ${s}`);
  if (s >= 3600 && c.split(':').length !== 3) fail(`${c} has no hours for ${s}`);
}
ok(bad === '', 'for 5000 times up to 99 hours the clock text has the right shape and reads back to the same second');
ok(fmtClock(59.99) === '0:59' && fmtClock(60) === '1:00' && fmtClock(3599) === '59:59' && fmtClock(3600) === '1:00:00', 'the clock rolls over at 60 seconds and 60 minutes, flooring fractions');
ok(fmtClock(-5) === '0:00' && fmtClock(NaN) === '0:00' && fmtClock(undefined) === '0:00' && fmtClock(null) === '0:00', 'a negative, missing or non-number time is 0:00');
ok(parseClock('1:02:03') === 3723 && parseClock('2:03') === 123 && parseClock('45') === 45 && parseClock('') === 0, 'clock text of one, two or three parts is read');
ok(parseClock('a:b') === 0 && parseClock('1:xx') === 0 && parseClock(undefined) === 0, 'text that is not a clock reads as 0');
const times = Array.from({ length: 200 }, () => rnd() * 20000).sort((a, b) => a - b);
ok(times.every((t, i) => i === 0 || parseClock(fmtClock(t)) >= parseClock(fmtClock(times[i - 1]))), 'later times never read as earlier');
ok(modelLine({ id: 7, start: 75.4, speaker: 'Speaker 1', text: 'hello there' }) === '[7] 1:15 Speaker 1: hello there', 'a line for the model is [id] clock speaker: text');
ok(estimateTokens('') === 0 && estimateTokens('abcd') === 2 && estimateTokens('a'.repeat(32)) === 10, 'tokens are estimated at 3.2 characters each, rounded up');
ok(estimateTokens('x'.repeat(1000)) >= 1000 / 4, 'the estimate errs high compared with four characters per token');

const words = ['The', 'deadline', 'is', 'Friday', 'and', 'the', 'budget', 'was', 'agreed', 'later,', 'so', 'plan', 'ahead.', 'Also', 'remember', 'the', 'exam!'];
const makeText = () => {
  const out = []; const n = 3 + Math.floor(rnd() * 20);
  for (let i = 0; i < n; i++) {
    out.push(pick(words));
    if (rnd() < 0.4) { const ids = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => Math.floor(rnd() * 30)); out.push(rnd() < 0.5 ? `[${ids.join(', ')}]` : ids.map((x) => `[${x}]`).join('')); }
  }
  return out.join(' ');
};
bad = '';
for (let i = 0; i < 1500; i++) {
  const text = makeText();
  const valid = new Set(Array.from({ length: 30 }, (_, k) => k).filter(() => rnd() < 0.5));
  const isValid = (n) => valid.has(n);
  const cited = citedIds(text);
  if (new Set(cited).size !== cited.length) fail('citedIds repeats an id');
  const parts = splitCitations(text, isValid);
  const kept = parts.flatMap((p) => p.refs || []);
  if (kept.some((n) => !valid.has(n) || !cited.includes(n))) fail(`a kept id was not valid or not cited: ${text}`);
  for (const n of cited) if (valid.has(n) && !kept.includes(n)) fail(`cited valid id ${n} was lost: ${text}`);
  if (parts.some((p) => p.text != null && /\[\d/.test(p.text))) fail(`a citation is left in plain text: ${p0(parts)}`);
  if (parts.some((p) => p.refs && !p.refs.length)) fail('an empty citation group');
  if (parts.some((p) => p.text === '')) fail('an empty text part');
  const plainWords = parts.filter((p) => p.text != null).map((p) => p.text).join(' ').split(/\s+/).filter(Boolean);
  const expected = text.replace(/\[\d+(?:\s*,\s*\d+)*\]/g, ' ').split(/\s+/).filter(Boolean);
  if (plainWords.join(' ').replace(/\s+([.,;:!?])/g, '$1') !== expected.join(' ').replace(/\s+([.,;:!?])/g, '$1')) fail(`words changed: ${text}`);
  if (splitCitations(text, () => true).flatMap((p) => p.refs || []).length !== (text.match(/\d+(?=[\],])/g) || []).length) fail(`not every id kept when all are valid: ${text}`);
  if (splitCitations(text, () => false).some((p) => p.refs)) fail('a citation survived with no valid ids');
}
function p0(parts) { return JSON.stringify(parts); }
ok(bad === '', `1500 generated answers: ids kept are exactly the valid cited ones, none left in plain text, no empty parts, the words are unchanged${bad ? ' - ' + bad : ''}`);
ok(citedIds('see [3], [3, 4][5] and [3]').join() === '3,4,5', 'citedIds lists distinct ids in order of appearance');
ok(citedIds('no citations [x] [] [1 2]').length === 0, 'brackets that are not citations are ignored');
ok(JSON.stringify(splitCitations('a [1, 2] b', (n) => n === 2)) === '[{"text":"a "},{"refs":[2]},{"text":" b"}]', 'a group keeps only its valid ids, in order');
ok(splitCitations('', () => true).length === 0, 'empty text gives no parts');

console.log(`\n${pass} checks passed`);
