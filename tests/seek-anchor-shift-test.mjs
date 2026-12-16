// Where sentence playback starts (seekToSentence and sentenceAnchor in src/lib/seek.js): invariants when word times, bias, lead and prevEnd change.
// Shifting every word time shifts the answer the same; the start never passes the first word nor re-enters the previous word; missing words are reported.
import assert from 'node:assert/strict';
const { seekToSentence, sentenceAnchor, LEAD_S } = await import(new URL('../src/lib/seek.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

const text = 'We began late. Then the rain came down. It stopped at noon.';
const mkWords = (shift = 0) => [['We', 10, 10.2], ['began', 10.3, 10.7], ['late.', 10.8, 11.2], ['Then', 12, 12.2], ['the', 12.3, 12.4], ['rain', 12.5, 12.9], ['came', 13, 13.2], ['down.', 13.3, 13.8], ['It', 14.5, 14.6], ['stopped', 14.7, 15.1], ['at', 15.2, 15.3], ['noon.', 15.4, 15.9]].map(([w, s, e]) => [w, s + shift, e + shift]);

// ---- anchors of each sentence
const a1 = sentenceAnchor({ text, k: 1, words: mkWords() });
ok(near(a1.onset, 12) && a1.skipped === 0 && a1.word.w === 'Then', 'sentence 1 starts at the time of its first word "Then"');
ok(near(a1.floor, 11.2 + 0.02) && a1.prev.w === 'late.', 'its floor is just after the previous word ended');
const a0 = sentenceAnchor({ text, k: 0, words: mkWords() });
ok(a0.prev === null && a0.floor === -Infinity && near(a0.onset, 10), 'the very first sentence has no previous word and, without prevEnd, no floor');
ok(near(sentenceAnchor({ text, k: 0, words: mkWords(), prevEnd: 9.5 }).floor, 9.52), 'prevEnd gives the first sentence its floor');

// ---- every start is before the first word and after the previous one
for (const k of [0, 1, 2]) {
  const a = sentenceAnchor({ text, k, words: mkWords(), prevEnd: 9 });
  const t = seekToSentence({ text, k, words: mkWords(), prevEnd: 9 });
  ok(t <= a.onset + 1e-9 && t >= Math.min(a.floor, a.onset) - 1e-9 && near(t, Math.max(a.onset - LEAD_S, Math.min(a.floor, a.onset))), `sentence ${k}: start is the lead before the first word, never inside the previous word`);
}

// ---- shifting all word times shifts the start identically
for (const d of [0.5, 7, 100]) {
  const a = seekToSentence({ text, k: 2, words: mkWords() });
  const b = seekToSentence({ text, k: 2, words: mkWords(d) });
  ok(near(b - a, d, 1e-9), `shifting every word time by ${d} s moves the start by exactly ${d} s`);
}

// ---- bias: late-running word times are pulled earlier
{
  const plain = sentenceAnchor({ text, k: 1, words: mkWords() });
  const biased = sentenceAnchor({ text, k: 1, words: mkWords(), bias: 0.15 });
  ok(near(plain.onset - biased.onset, 0.15), 'a 0.15 s bias moves the onset 0.15 s earlier');
  ok(biased.floor < plain.floor + 1e-9 && near(biased.floor, Math.min(11.2, 10.8 + 0.3) - 0.15 + 0.02), 'with a bias the previous word counts as ending at most 0.3 s after it started');
}

// ---- lead override and the never-negative rule
{
  ok(near(seekToSentence({ text, k: 1, words: mkWords(), lead: 0.01 }) - seekToSentence({ text, k: 1, words: mkWords() }), LEAD_S - 0.01), 'a shorter lead starts later by the difference');
  const early = [['Hi.', 0.01, 0.2], ['Yes.', 0.5, 0.8]];
  ok(seekToSentence({ text: 'Hi. Yes.', k: 0, words: early }) === 0, 'a start before the beginning of the recording is clamped to 0');
}

// ---- words not found, k out of range
{
  const words = mkWords().filter(([w]) => w !== 'Then' && w !== 'the');
  const a = sentenceAnchor({ text, k: 1, words });
  ok(a && a.skipped === 2 && a.word.w === 'rain', 'two missing leading words are skipped and counted');
  ok(near(a.onset, 12.5 - 0.5), 'each skipped word moves the onset a quarter second earlier');
  ok(sentenceAnchor({ text, k: 7, words: mkWords() }) === null && seekToSentence({ text, k: 7, words: mkWords() }) === null, 'a sentence number beyond the text gives null');
  ok(sentenceAnchor({ text, k: 1, words: [] }) === null && sentenceAnchor({ text, k: 1 }) === null, 'no word times give null');
  ok(sentenceAnchor({ text: 'Alpha beta. Gamma delta.', k: 1, words: [['zzz', 1, 2], ['qqq', 3, 4]] }) === null, 'a sentence none of whose words were timed gives null');
}

console.log(`\n${pass} checks passed`);
