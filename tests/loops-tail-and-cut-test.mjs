// Loop helpers (src/engine/loops.js): isLoopRun thresholds, tailRepetition, wordKeys, cutTextLoop (including a given unit and rotated phrases) and the punctuation tidy-ups.
import assert from 'node:assert/strict';
const Lp = await import(new URL('../src/engine/loops.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const json = JSON.stringify;

ok(!Lp.isLoopRun(1, 7) && Lp.isLoopRun(1, 8), 'one word or token repeated 8 times is a loop, 7 is not');
ok(!Lp.isLoopRun(2, 5) && Lp.isLoopRun(2, 6) && Lp.isLoopRun(4, 6), 'a unit of 2 to 4 repeated 6 times is a loop');
ok(!Lp.isLoopRun(0, 100), 'a unit length of 0 is never a loop');
ok(Lp.LOOP_SINGLE_REPS === 8 && Lp.LOOP_UNIT_REPS === 6, 'the two thresholds are 8 and 6');

ok(Lp.tailRepetition([]) === null && Lp.tailRepetition([1]) === null && Lp.tailRepetition([1, 2, 3]) === null, 'a list with no repeated end gives null');
ok(json(Lp.tailRepetition([1, 1])) === '{"unit":1,"reps":2,"start":0}', 'two equal tokens are a run of 2');
ok(json(Lp.tailRepetition([5, 1, 2, 1, 2, 1, 2])) === '{"unit":2,"reps":3,"start":1}', 'a repeated pair at the end reports where the run begins');
ok(json(Lp.tailRepetition([1, 1, 1, 1])) === '{"unit":1,"reps":4,"start":0}', 'the longest run wins when the same tokens repeat');
ok(json(Lp.tailRepetition([9, 1, 2, 3, 1, 2, 3])) === '{"unit":3,"reps":2,"start":1}', 'units of up to 8 tokens are found');

ok(json(Lp.wordKeys("Hello, World! Don't  stop...")) === '["hello","world","don\'t","stop"]', 'wordKeys lower-cases and strips punctuation but keeps apostrophes');
ok(Lp.wordKeys('').length === 0 && Lp.wordKeys('  ...  ').length === 0, 'text without words has no keys');

const so = Lp.cutTextLoop('so so so so so so so so so');
ok(so.text === '' && so.loop.unit === 'so' && so.loop.repeats === 9, 'a single word repeated 9 times is removed completely');
const you = Lp.cutTextLoop('you know? so so so so so so so so so');
ok(you.text === 'you know?' && you.loop.removedWords === 9, 'the words before a single-word loop are kept');
ok(Lp.cutTextLoop('no, no, no') === null, 'ordinary emphasis is not touched');
const phrase = Lp.cutTextLoop('I hope so. I hope so. I hope so. I hope so. I hope so. I hope so.');
ok(phrase.text === 'I hope so.' && phrase.loop.unit === 'i hope so' && phrase.loop.removedWords === 15, 'a repeated phrase keeps one copy');
const forced = Lp.cutTextLoop('ok so so so', ['so']);
ok(forced.text === 'ok' && forced.loop.repeats === 3, 'when the decoder already stopped on a unit, a short run of it is cut too');
ok(Lp.cutTextLoop('', null) === null, 'empty text has no loop');
ok(Lp.cutTextLoop('hello there', ['there']).text === 'hello', 'a given unit is cut even when it appears once');

ok(Lp.tidy('a,,, b ,;: c') === 'a, b , c', 'tidy collapses runs of , ; : to the first one');
ok(Lp.tidy('  x  ') === 'x', 'tidy trims the text');
ok(Lp.tidyCut('you know?, ') === 'you know?' && Lp.tidyCut('Hello,') === 'Hello', 'tidyCut removes punctuation left dangling where a loop was cut');
ok(Lp.tidyCut('a. , b') === 'a. b', 'tidyCut drops a comma that follows a full stop');

console.log(`\n${pass} checks passed`);
