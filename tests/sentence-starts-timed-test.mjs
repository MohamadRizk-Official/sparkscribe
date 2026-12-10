// sentenceStartsTimed (src/lib/breath.js): where each sentence of a paragraph starts playing, from the words' own
// times. A flat (silent) loudness envelope is used, so no breath is found and every result comes from the word times:
// the tests check the properties that must always hold, not a tuned number.
import assert from 'node:assert/strict';
import { envelopeFromSamples, sentenceStarts, sentenceStartsTimed } from '../src/lib/breath.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const env = envelopeFromSamples(new Float32Array(16000 * 12), 16000);
const segs = [{ start: 0, end: 10, text: 'Hello there friend. How are you today? Fine thanks.' }];
const words = [['Hello', 0.5, 0.8], ['there', 0.9, 1.2], ['friend', 1.3, 1.8], ['How', 3.0, 3.2], ['are', 3.3, 3.5], ['you', 3.6, 3.8], ['today', 3.9, 4.4], ['Fine', 6.0, 6.3], ['thanks', 6.4, 6.9]];

// ---- with all words timed
const t = sentenceStartsTimed(segs, 0, env, words);
ok(t.length === 3 && t[0] === 0, 'one start per sentence; the first sentence starts at the paragraph start');
ok(t[1] < 3.0 && t[2] < 6.0, 'a sentence starts before its first word, so the first sound is not clipped');
ok(t[1] > 1.8 && t[2] > 4.4, '…but not before the previous sentence\'s last word has ended');
ok(t[1] > t[0] && t[2] > t[1], 'the starts increase');
ok(t[1] >= 3.0 - 1, 'the start is close to the word (within a second, not seconds early)');

// ---- fallbacks
const plain = sentenceStarts(segs, 0, env);
ok(JSON.stringify(sentenceStartsTimed(segs, 0, env, [])) === JSON.stringify(plain), 'no words: the same as the estimate from the envelope alone');
ok(JSON.stringify(sentenceStartsTimed(segs, 0, env, null)) === JSON.stringify(plain), '…and null words too');
ok(sentenceStartsTimed(segs, 5, env, words).length === 0, 'a paragraph that does not exist has no sentences');
const one = sentenceStartsTimed([{ start: 2, end: 5, text: 'One sentence only' }], 0, env, words);
ok(one.length === 1, 'a one-sentence paragraph has one start');
ok(one[0] >= 0 && one[0] <= 2, 'a one-sentence paragraph starts at or just before its own start, never after');

// ---- words that cannot be matched keep the estimate for that sentence
const partial = sentenceStartsTimed(segs, 0, env, [['Hello', 0.5, 0.8], ['Fine', 6.0, 6.3]]);
ok(partial.length === 3 && partial[1] === plain[1], 'a sentence none of whose words were timed keeps the estimate from the envelope');
ok(partial[2] < 6.0 && partial[2] !== plain[2], 'a sentence whose first word was timed uses it');

// ---- never negative, never mutated
const early = sentenceStartsTimed([{ start: 0, end: 4, text: 'Go. Now.' }], 0, env, [['Go', 0.0, 0.2], ['Now', 0.3, 0.5]]);
ok(early.every((x) => x >= 0), 'a start is never before 0');
ok(words.length === 9 && words[3][0] === 'How', 'the word list is not modified');
console.log(`\n${pass} checks passed`);
