// Repetition detection (src/engine/loops.js): tailRepetition, isLoopRun, cutTextLoop, wordKeys, tidy, tidyCut.
import assert from 'node:assert/strict';
import { tailRepetition, isLoopRun, cutTextLoop, wordKeys, tidy, tidyCut, LOOP_SINGLE_REPS, LOOP_UNIT_REPS } from '../src/engine/loops.js';

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

eq(tailRepetition(['a', 'b', 'b', 'b', 'b']), { unit: 1, reps: 4, start: 1 }, 'a repeated single token at the end');
eq(tailRepetition(['a', 'b', 'a', 'b', 'a', 'b']), { unit: 2, reps: 3, start: 0 }, 'a repeated pair covering the whole list');
eq(tailRepetition(['a', 'b', 'c']), null, 'no repetition gives null');
eq(tailRepetition([]), null, 'an empty list gives null');
eq(tailRepetition(['x', 'x']), { unit: 1, reps: 2, start: 0 }, 'two equal tokens are a run of 2');
eq(tailRepetition(['b', 'b', 'a']), null, 'a repeat that is not at the end is ignored');

eq([LOOP_SINGLE_REPS, LOOP_UNIT_REPS], [8, 6], 'thresholds: 8 for a single word, 6 for a phrase');
eq([isLoopRun(1, 7), isLoopRun(1, 8), isLoopRun(2, 5), isLoopRun(2, 6), isLoopRun(4, 6)], [false, true, false, true, true], 'isLoopRun applies the right threshold per unit length');

eq(cutTextLoop('you know? so so so so so so so so so'), { text: 'you know?', loop: { unit: 'so', repeats: 9, removedWords: 9 } }, 'a repeated single word is removed entirely');
eq(cutTextLoop('I hope so. I hope so. I hope so. I hope so. I hope so. I hope so.'), { text: 'I hope so.', loop: { unit: 'i hope so', repeats: 6, removedWords: 15 } }, 'a repeated phrase keeps one copy');
eq(cutTextLoop('hello there my friend'), null, 'normal text is untouched');
eq(cutTextLoop('so so so so so'), null, 'five repeats are below the single-word threshold');
eq(cutTextLoop('a b so so so', ['so']), { text: 'a b', loop: { unit: 'so', repeats: 3, removedWords: 3 } }, 'when the decoder already stopped on a unit, a short run is cut');
eq(cutTextLoop(''), null, 'empty text gives null');

eq(wordKeys("Hello, World's  ...  OK!"), ['hello', "world's", 'ok'], 'wordKeys lowercases and strips punctuation');
eq([tidy('a,, , b'), tidyCut('you know?, ')], ['a, b', 'you know?'], 'tidy collapses stray punctuation, tidyCut removes a dangling comma');

console.log(`\n${pass} checks passed`);
