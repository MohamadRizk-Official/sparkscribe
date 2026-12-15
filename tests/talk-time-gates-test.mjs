// The two "how many people really talk" counts use the same rule (people with at least 5 s of speech): primaryCount and shouldCombine in
// src/engine/combine.js (the first engine's result decides whether to combine) and peopleIn and useCombined in src/engine/voice-guard.js (the
// guarded result decides whether to use the combined one). The limit is a private constant in combine.js and an exported one in voice-guard.js,
// so this test fails if they drift apart: a person at 4.99 s counts for neither, at exactly 5 s for both, Unknown is never a person, and the
// limits of 3 people (combine) and 4 people (guard) are applied at their boundaries.
import assert from 'node:assert/strict';
import { primaryCount, shouldCombine, COMBINE_MAX_SPEAKERS } from '../src/engine/combine.js';
import { peopleIn, useCombined, MIN_TALK_S, MAX_PEOPLE } from '../src/engine/voice-guard.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const talk = (speaker, seconds, at = 0) => ({ speaker, start: at, end: at + seconds });
const people = (n, seconds = 10) => Array.from({ length: n }, (_, i) => talk(`SPEAKER_0${i}`, seconds, i * 100));

ok(MIN_TALK_S === 5, 'the guard counts a person from 5 s of speech');
ok(primaryCount([talk('A', 4.99)]) === 0 && peopleIn([talk('A', 4.99)]) === 0, 'at 4.99 s nobody counts, in either module');
ok(primaryCount([talk('A', 5)]) === 1 && peopleIn([talk('A', 5)]) === 1, 'at exactly 5 s one person counts, in either module');
ok(primaryCount([talk('A', 3), talk('A', 2, 10)]) === 1 && peopleIn([talk('A', 3), talk('A', 2, 10)]) === 1, 'several short stretches of one person add up to their talking time');
ok(primaryCount([talk('A', 2.5), talk('B', 2.5)]) === 0 && peopleIn([talk('A', 2.5), talk('B', 2.5)]) === 0, 'two people of 2.5 s each are two people who barely spoke, so nobody counts');
ok(primaryCount([talk('Unknown', 60)]) === 1, 'combine.js counts any label, it does not know Unknown (its callers pass the first engine, which has none)');
ok(peopleIn([talk('Unknown', 60)]) === 0 && peopleIn([talk('Unknown', 60)], 'Nobody') === 1, 'the guard never counts Unknown, and the name of the unknown label can be changed');
for (let n = 0; n <= 6; n++) {
  ok(primaryCount(people(n)) === n && peopleIn(people(n)) === n, `${n} people who talk 10 s each are counted as ${n} by both`);
}
for (let n = 0; n <= 6; n++) {
  ok(shouldCombine(people(n)) === (n <= COMBINE_MAX_SPEAKERS), `combining with ${n} people: ${n <= COMBINE_MAX_SPEAKERS ? 'yes' : 'no'} (at most ${COMBINE_MAX_SPEAKERS})`);
  ok(useCombined(people(n)) === (n <= MAX_PEOPLE), `using the combined result with ${n} people: ${n <= MAX_PEOPLE ? 'yes' : 'no'} (at most ${MAX_PEOPLE})`);
}
ok(COMBINE_MAX_SPEAKERS === 3 && MAX_PEOPLE === 4, 'combining stops above three people, and the guard keeps the combined result up to four');
ok(shouldCombine(people(5), 2) === true && shouldCombine(people(1), 4) === false && shouldCombine(people(1), 3) === true, 'a number the student chose decides: up to three combine, four does not');
ok(useCombined(people(5), 2) === true && useCombined(people(1), 4) === true && useCombined(people(1), 5) === false && useCombined(people(1), 1) === false, 'for the guard a chosen number of two to four uses the combined result; one or five does not');
const few = [talk('A', 4.9), talk('B', 4.9, 50), talk('C', 4.9, 100), talk('D', 4.9, 150), talk('E', 4.9, 200)];
ok(shouldCombine(few) === true && useCombined(few) === true, 'many people who each said very little do not stop the combining');

console.log(`\n${pass} checks passed`);
