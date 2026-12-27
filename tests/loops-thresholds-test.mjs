// Loop thresholds (src/engine/loops.js): where emphasis ends and a runaway loop begins.
import assert from 'node:assert/strict';
import { LOOP_SINGLE_REPS, LOOP_UNIT_REPS, isLoopRun, tailRepetition, cutTextLoop, tidy, tidyCut } from '../src/engine/loops.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(LOOP_SINGLE_REPS === 8 && LOOP_UNIT_REPS === 6, 'thresholds are 8 single-token repeats and 6 unit repeats');
ok(!isLoopRun(1, 7) && isLoopRun(1, 8), 'a single word repeated 7 times is emphasis, 8 is a loop');
ok(!isLoopRun(2, 5) && isLoopRun(2, 6), 'a two-word unit repeated 5 times is emphasis, 6 is a loop');
ok(!isLoopRun(4, 5) && isLoopRun(4, 6), 'the unit threshold is the same for longer units');

assert.equal(tailRepetition([1, 2, 3]), null); pass++; console.log('ok - no repetition gives null');
assert.equal(tailRepetition([]), null); pass++; console.log('ok - an empty list gives null');
assert.deepEqual(tailRepetition([9, 1, 1, 1]), { unit: 1, reps: 3, start: 1 }); pass++; console.log('ok - a single repeated token reports where the run starts');
assert.deepEqual(tailRepetition([5, 1, 2, 1, 2, 1, 2]), { unit: 2, reps: 3, start: 1 }); pass++; console.log('ok - a repeated pair reports unit, reps and start');
ok(tailRepetition([1, 1, 2]) === null, 'a repeat that is not at the end is ignored');

const emphasis = 'It was very very very important';
assert.equal(cutTextLoop(emphasis), null); pass++; console.log('ok - ordinary emphasis is left alone');
assert.equal(cutTextLoop(''), null); pass++; console.log('ok - empty text has nothing to cut');
const so = cutTextLoop('you know? ' + 'so '.repeat(9).trim());
ok(so && so.text === 'you know?', 'a looping single word is removed entirely');
ok(so.loop.unit === 'so' && so.loop.repeats === 9 && so.loop.removedWords === 9, 'the loop report counts the removed words');
const phrase = cutTextLoop('Well. ' + 'I hope so. '.repeat(7).trim());
ok(phrase && phrase.text === 'Well. I hope so.', 'a looping phrase keeps one copy');

ok(tidy(' a,, , b ') === 'a, b', 'tidy collapses runs of punctuation debris');
ok(tidy('plain text') === 'plain text', 'tidy leaves normal text as it is');
ok(tidyCut('you know?, ') === 'you know?', 'tidyCut drops punctuation left after a sentence end');
ok(tidyCut('and then,') === 'and then', 'tidyCut drops a dangling comma at the end');

console.log(`\n${pass} checks passed`);
