// Question/answer heuristics in src/lib/segments.js.
import assert from 'node:assert/strict';
import { isNotFound, isNegativeAnswer, refersToPlayback, isFollowUp, normalizeRecordingType, RECORDING_TYPES, NOT_FOUND } from '../src/lib/segments.js';

let pass = 0;
const t = (v, msg) => { assert.equal(!!v, true, msg); pass++; console.log('ok -', msg); };
const f = (v, msg) => { assert.equal(!!v, false, msg); pass++; console.log('ok -', msg); };

t(isNotFound(NOT_FOUND), 'the NOT_FOUND sentence is recognised');
t(isNotFound("  I couldn’t find that in this recording, sorry"), 'curly apostrophe and leading space still match');
f(isNotFound('The speaker found it.'), 'ordinary text is not a not-found answer');
t(isNegativeAnswer('No deadline was mentioned.'), '"No deadline was mentioned" is a negative answer');
t(isNegativeAnswer("They didn't say who owns it."), "n't + say counts as negative");
t(isNegativeAnswer(NOT_FOUND), 'not-found counts as negative');
f(isNegativeAnswer('The deadline is Friday [3].'), 'a positive answer is not negative');
t(refersToPlayback('Explain this part'), '"this part" refers to playback');
t(refersToPlayback('what did he just say?'), '"just say" refers to playback');
t(refersToPlayback('what happens right now'), '"right now" refers to playback');
f(refersToPlayback('Summarise the meeting'), 'a general question does not refer to playback');
t(isFollowUp('Why?'), 'a one-word question is a follow-up');
t(isFollowUp('What about shipping costs for Europe'), '"what about" opener is a follow-up');
f(isFollowUp('What did they decide about the budget?'), 'a full question is not a follow-up');
assert.equal(normalizeRecordingType('lecture'), 'lecture'); pass++; console.log('ok - known type kept');
assert.equal(normalizeRecordingType('nonsense'), 'general'); pass++; console.log('ok - unknown type falls back to general');
assert.equal(normalizeRecordingType(undefined), 'general'); pass++; console.log('ok - undefined type falls back to general');
assert.ok(RECORDING_TYPES.every((x) => normalizeRecordingType(x) === x)); pass++; console.log('ok - every listed type is its own normal form');

console.log(`\n${pass} checks passed`);
