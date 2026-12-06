// forcedAlign, alignParagraph and refineStarts (src/lib/ctc-align.js) on tiny hand-built letter scores: where words land, words with no known letters, too few frames, and how a word start moves to an onset peak (latest peak or highest peak).
import assert from 'node:assert/strict';
const C = await import(new URL('../src/lib/ctc-align.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const near = (a, b) => Math.abs(a - b) < 1e-9;

// a five-token vocabulary: blank, word separator, A, B, C
const vocab = { '<pad>': 0, '|': 1, A: 2, B: 3, C: 4 };
const V = 5;
// one token per 20 ms frame, scored 0.96 for that token and 0.01 for the others
const scores = (seq) => {
  const a = new Float32Array(seq.length * V).fill(Math.log(0.01));
  seq.forEach((t, f) => { a[f * V + t] = Math.log(0.96); });
  return a;
};

const seq = [0, 0, 2, 2, 0, 1, 3, 3, 3, 0, 0]; // blank blank A A blank | B B B blank blank
const two = C.forcedAlign(scores(seq), seq.length, vocab, ['a', 'b']);
ok(two.length === 2 && two[0].w === 'a' && two[1].w === 'b', 'each word is given back with its text, in order');
ok(near(two[0].s, 0.04) && near(two[0].e, 0.1), 'the first word starts at the frame its letter is first heard (frame 2 = 0.04 s)');
ok(two[1].s > two[0].e && near(two[1].s, 0.12), 'the second word starts after the first one ends');
ok(two[1].e <= seq.length * 0.02 + 1e-9, 'no word ends after the audio does');

const withNumber = C.forcedAlign(scores(seq), seq.length, vocab, ['a', '42', 'b']);
ok(withNumber[1] === null && withNumber[0].w === 'a' && withNumber[2].w === 'b', 'a word with no letters the model knows gets null and does not move its neighbours');
ok(C.forcedAlign(scores(seq), seq.length, vocab, ['zzz'])[0] === null, 'a word of unknown letters only is null');
ok(C.forcedAlign(scores(seq), seq.length, vocab, []).length === 0, 'no words give an empty result');
ok(C.forcedAlign(scores([0, 2]), 2, vocab, ['abc'])[0] === null, 'fewer frames than letters cannot be aligned and gives null');

const sep = [0, 0, 0, 2, 2, 2, 0, 1, 0, 3, 3, 0];
const upper = C.forcedAlign(scores(sep), sep.length, vocab, ['A', 'B']);
ok(near(upper[0].s, 0.06) && near(upper[1].s, 0.18), 'upper-case and lower-case words are treated alike');

const p = C.alignParagraph(scores(seq), seq.length, vocab, [], ['a', 'b'], 0);
ok(p.words.length === 2 && p.prevEnd === null, 'with no context words there is no end for the speech before');
const withContext = C.alignParagraph(scores(seq), seq.length, vocab, ['a'], ['b'], null);
ok(withContext.words.length === 1 && withContext.words[0].w === 'b', 'only the paragraph\'s own words are returned');
ok(near(withContext.prevEnd, 0.1), 'the end of the last context word is reported as prevEnd');
ok(C.TAKEOVER_S === 0.5, 'the takeover limit is half a second');

const timed = [{ w: 'a', s: 0.2, e: 0.4 }, { w: 'b', s: 0.6, e: 0.8 }, null];
const onset = new Float32Array(50).fill(-5);
onset[5] = 5; onset[9] = 3; onset[28] = 1;
const latest = C.refineStarts(timed, onset, 0);
ok(near(latest[0].s, 0.18) && near(latest[1].s, 0.56), 'by default a word start moves to the latest clear onset before it');
ok(latest[2] === null, 'a missing word stays null');
ok(timed[0].s === 0.2 && timed[1].s === 0.6, 'the words passed in are not changed');
const highest = C.refineStarts(timed, onset, 0, { pick: 'max', back: 0.6 });
ok(near(highest[0].s, 0.1), 'with pick "max" the highest onset in the window is used');
ok(C.refineStarts(timed, new Float32Array(0), 0)[0].s === 0.2, 'with no onset scores the starts stay as aligned');
ok(C.refineStarts([], onset).length === 0, 'no words give no words');
ok(latest[0].e === 0.4 && latest[1].e === 0.8, 'word ends are never changed');
ok(C.ALIGN_SETTINGS.lead === 'wildcard' && C.ONSET_SETTINGS.pick === 'last', 'the tuned settings are the ones the aligner uses');

console.log(`\n${pass} checks passed`);
