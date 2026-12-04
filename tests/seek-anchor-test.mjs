// Where a sentence starts in the word times (src/lib/seek.js sentenceAnchor / seekToSentence): the onset of its first word, the floor
// that keeps out the speech before it, bias handling, and the null answers for missing word times.
import assert from 'node:assert/strict';
import { sentenceAnchor, seekToSentence, LEAD_S } from '../src/lib/seek.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const text = 'Hello there. How are you?';
const words = [['Hello', 1, 1.3], ['there.', 1.4, 1.8], ['How', 2.5, 2.7], ['are', 2.8, 2.9], ['you?', 3, 3.4]];

const second = sentenceAnchor({ text, k: 1, words });
ok(second.onset === 2.5 && second.skipped === 0 && second.word.w === 'How', 'the second sentence starts at the time of its first word');
ok(second.prev.w === 'there.' && near(second.floor, 1.82), 'its floor is just after the previous word ended (end + 0.02 s)');

const first = sentenceAnchor({ text, k: 0, words, prevEnd: 0.5 });
ok(first.onset === 1 && first.prev === null, 'the first sentence has no previous word');
ok(near(first.floor, 0.52), 'without a previous word the floor comes from prevEnd (+ 0.02 s)');

const late = sentenceAnchor({ text, k: 1, words, bias: 0.15 });
ok(near(late.onset, 2.35), 'a bias moves the onset earlier (the word times run late)');
ok(near(late.floor, 1.57), 'a bias moves the floor earlier too');

ok(sentenceAnchor({ text, k: 1, words: [] }) === null, 'no word times: no anchor');
ok(sentenceAnchor({ text, k: 1, words: null }) === null, 'missing word times: no anchor');

ok(near(seekToSentence({ text, k: 1, words }), 2.45), 'playback starts LEAD_S (0.05 s) before the first word');
ok(LEAD_S === 0.05, 'LEAD_S is 0.05 s');
ok(near(seekToSentence({ text, k: 1, words, lead: 0.2 }), 2.3), 'a different lead can be asked for');
ok(near(seekToSentence({ text, k: 0, words }), 0.95), 'the first sentence starts just before its first word');
ok(seekToSentence({ text: 'a', k: 0, words: null }) === null, 'no word times: seekToSentence gives null');

const tight = [['Hello', 0.01, 0.2], ['there.', 0.3, 0.9], ['How', 0.92, 1.1], ['are', 1.2, 1.3], ['you?', 1.4, 1.6]];
ok(near(seekToSentence({ text, k: 1, words: tight }), 0.92), 'it never starts back inside the previous word (floor 0.92 beats onset - lead 0.87)');
ok(seekToSentence({ text, k: 0, words: [['Hello', 0.01, 0.2], ['there.', 0.3, 0.9]] }) === 0, 'the start is never negative');

console.log(`\n${pass} checks passed`);
