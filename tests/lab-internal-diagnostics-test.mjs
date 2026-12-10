// internalDiagnostics (accuracy/lab/diagnostics.mjs): SparkScribe's own 10 ms-frame accounting. Small hand-built
// scenarios where the right answer is obvious; these are NOT standard DER numbers (see accuracy/lab/metrics.mjs).
import assert from 'node:assert/strict';
const D = await import(new URL('../accuracy/lab/diagnostics.mjs', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const sp = (start, end, speaker, extra = {}) => ({ start, end, speaker, ...extra });
const REF = [sp(0, 10, 'A'), sp(10, 20, 'B')];
const diag = (segs, ref = REF, dur = 20) => D.internalDiagnostics(segs, ref, dur, 'Unknown');

// ---- a clean run
let d = diag([sp(0, 10, 'S1'), sp(10, 20, 'S2')]);
ok(d.referenceSpeakers === 2 && d.speakerCountCorrect === true, 'two people found for two people');
ok(d.mapping.S1 === 'A' && d.mapping.S2 === 'B', 'each label is mapped to the person it overlaps most');
ok(d.singleSpeakerSpeechS === 20 && d.overlapS === 0, 'twenty seconds of single-speaker reference speech');
ok(d.missedPct === 0 && d.confusionPct === 0 && d.falseAlarmPct === 0 && d.unknownPct === 0 && d.derPct === 0, 'every error rate is zero');
ok(d.turnsScored === 2 && d.wrongIdentityTurns === 0 && d.identitySwaps === 0, 'both turns are scored and both keep their identity');

// ---- speech left out, speech called Unknown, speech with no reference
d = diag([sp(0, 10, 'S1'), sp(10, 15, 'S2')]);
ok(d.missedPct === 25 && d.derPct === 25, 'a quarter of the speech has no label: missed 25 %');
d = diag([sp(0, 10, 'S1'), sp(10, 15, 'S2'), sp(15, 20, 'Unknown')]);
ok(d.unknownPct === 25 && d.missedPct === 0, 'time labelled Unknown is counted as unknown, not missed');
d = diag([sp(0, 10, 'S1'), sp(10, 20, 'S2'), sp(20, 25, 'S2')], REF, 25);
ok(d.falseAlarmPct === 25 && d.confusionPct === 0, 'a label where the reference has nobody is a false alarm, not a confusion');

// ---- one label for two people
d = diag([sp(0, 20, 'S1')]);
ok(d.speakerCountCorrect === false, 'one label for two people: the speaker count is wrong');
ok(d.confusionPct === 50 && d.derPct === 50, 'half the speech is attributed to the wrong person');
ok(d.wrongIdentityTurns === 1 && d.wrongIdentityPct === 50, 'one of the two turns carries the wrong identity');
ok(d.speakerChanges.reference === 1 && d.speakerChanges.detected === 0 && d.speakerChanges.missed === 1, 'the change from A to B is missed');

// ---- reference overlap is reported separately and not scored as an error
d = diag([sp(0, 10, 'S1'), sp(10, 20, 'S2')], [sp(0, 10, 'A'), sp(5, 10, 'B'), sp(10, 20, 'B')]);
ok(d.overlapS === 5 && d.singleSpeakerSpeechS === 15, 'five seconds of reference overlap are set aside from the 15 s of single-speaker speech');
ok(d.derPct === 0, '…and the error rate is over single-speaker speech only');

// ---- the shape of the result
for (const k of ['perPerson', 'speakerChanges', 'swapExamples', 'shortReplies', 'standaloneReplies', 'saidOverReplies', 'overlap', 'falseSplits', 'falseMerges', 'falseExtraSpeakers']) {
  ok(k in d, `the result has "${k}"`);
}
ok(d.perPerson.A.turns === 1 && d.perPerson.B.turns === 1, 'turns are counted per reference person');

console.log(`\n${pass} checks passed`);
