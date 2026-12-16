// cleanText (src/lib/clean.js) on seeded random lines built from filler, repeats, stutters and ordinary words: it only ever deletes.
// The words left are a subsequence of the words put in (case aside), a second pass changes nothing, and a line is never emptied.
import assert from 'node:assert/strict';
const { cleanText } = await import(new URL('../src/lib/clean.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

let seed = 20261216;
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
const POOL = ['um', 'uh', 'erm', 'hmm', 'the', 'the', 'I', 'think', 'we', 'need', 'to', 'go', 'like', 'you', 'know', 'so', 'well', 'no', 'not', '2', '3', 'w-', 'we', 'Berlin', 'because', 'it', 'is', 'قال', 'مرحبا'];
const END = ['', '', '.', ',', '?', '!'];
const make = () => {
  const n = 1 + rnd(14);
  let s = '';
  for (let i = 0; i < n; i++) s += (i ? ' ' : '') + POOL[rnd(POOL.length)] + END[rnd(END.length)];
  return s;
};
const toks = (s) => (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []);
const isSubsequence = (small, big) => { let j = 0; for (const t of big) if (j < small.length && small[j] === t) j++; return j === small.length; };

let lines = 0, changed = 0, subseq = 0, idem = 0, nonEmpty = 0, noNewTokens = 0;
for (let k = 0; k < 400; k++) {
  const line = make();
  const out = cleanText(line);
  lines++;
  if (out !== line) changed++;
  if (isSubsequence(toks(out), toks(line))) subseq++;
  if (cleanText(out) === out) idem++;
  if (/[\p{L}\p{N}]/u.test(out) === /[\p{L}\p{N}]/u.test(line)) nonEmpty++;
  if (toks(out).every((t) => toks(line).includes(t))) noNewTokens++;
}
ok(lines === 400 && changed > 100, 'the generated lines are varied enough that many of them are actually cleaned');
ok(subseq === lines, 'the words of the clean line are always a subsequence of the original words: nothing added, nothing reordered');
ok(noNewTokens === lines, 'no word appears in the output that was not in the input');
ok(idem === lines, 'cleaning an already clean line changes nothing (idempotent)');
ok(nonEmpty === lines, 'a line with words in it is never reduced to nothing, and one without stays without');

// ---- fixed cases that pin the rules the fuzz relies on
ok(cleanText('um') === 'um' && cleanText('Uh, hmm...') === 'Uh, hmm...', 'a line that is only hesitation stays visible, exactly as written');
ok(cleanText('') === '' && cleanText(null) === '' && cleanText(undefined) === '', 'empty and missing input give an empty string');
ok(cleanText('   ') === '   ', 'whitespace-only input is returned untouched');
ok(cleanText(42) === '42', 'a number is read as its text');
ok(cleanText('Um, the the plan is fine.') === 'The plan is fine.', 'a leading filler goes, the next word is capitalised and a doubled word collapses');
ok(cleanText('no, no, no, I mean it') === 'no, no, no, I mean it', 'emphasis with commas ("no, no, no") is kept');
ok(cleanText('We need 2 2 seats') === 'We need 2 2 seats', 'repeated numbers are never merged');
ok(cleanText('I- I think so') === 'I think so' && cleanText('w- we left') === 'we left', 'stutter fragments are dropped');
ok(cleanText('Like, you know, it is fine') === 'Like, you know, it is fine', 'words that can carry meaning (like, you know) are kept');

console.log(`\n${pass} checks passed`);
