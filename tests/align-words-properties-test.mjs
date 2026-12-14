// alignWords (lib/align-words.js) as properties over many generated word lists: identical lists map to themselves, matches only go forward and always join equal words, and deleting or adding a few words never moves the others.
import assert from 'node:assert/strict';
import { alignWords } from '../src/lib/align-words.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

let seed = 987;
const rand = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
const word = (i) => `w${i}${'abcdefghij'[i % 10]}`;
const timed = (ws) => ws.map((w, i) => ({ w, s: i * 0.4 }));

let identity = 0, forward = 0, equalWords = 0, deletions = 0, insertions = 0;
const T = 150;
for (let t = 0; t < T; t++) {
  const n = 5 + rand(40);
  const text = Array.from({ length: n }, (_, i) => word(i));
  const map = alignWords(text, timed(text));
  if (map.every((v, i) => v === i)) identity++;

  // the timed words: some deleted, some extra ones inserted
  const keep = text.map((_, i) => i).filter(() => rand(5) !== 0);
  const heard = [];
  keep.forEach((i) => { if (rand(6) === 0) heard.push(`extra${i}`); heard.push(text[i]); });
  const m = alignWords(text, timed(heard));
  const found = m.filter((v) => v >= 0);
  if (found.every((v, i) => i === 0 || v > found[i - 1])) forward++;
  if (m.every((v, i) => v < 0 || norm(heard[v]) === norm(text[i]))) equalWords++;
  // every word that is in both lists (and unique) must be found
  const missed = keep.filter((i) => m[i] < 0);
  if (missed.length === 0) deletions++;
  if (m.every((v, i) => keep.includes(i) || v < 0)) insertions++;
}
ok(identity === T, `identical lists map every word to itself (${T} lists)`);
ok(forward === T, 'matched positions only ever increase');
ok(equalWords === T, 'every match joins two words that read the same');
ok(deletions === T, 'every word that was heard is found, whatever was dropped or added around it');
ok(insertions === T, 'a word that was not heard is never matched to something else');
console.log(`\n${pass} checks passed`);
