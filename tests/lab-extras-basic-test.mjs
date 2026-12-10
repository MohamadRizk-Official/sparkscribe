// labExtras (accuracy/lab/extras.mjs): the exact-time diagnostics next to the standard metrics. Hand-built reference and
// hypothesis lists, so every number can be checked by eye. No audio, no models.
import assert from 'node:assert/strict';
const X = await import(new URL('../accuracy/lab/extras.mjs', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const ref = (start, end, label) => ({ start, end, label });
const seg = (start, end, speaker, extra = {}) => ({ start, end, speaker, ...extra });
const hypOf = (segs) => segs.filter((s) => !s.overlap && s.speaker !== 'Unknown').map((s) => ({ start: s.start, end: s.end, label: s.speaker }));
const run = (segs, r) => X.labExtras(segs, r, hypOf(segs));

// ---- the definitions are part of every result
ok(X.EXTRAS_DEF.changeTolerancesS.join() === '0.5,1' && X.EXTRAS_DEF.minPersonS === 5, 'the thresholds are the documented ones');
const R2 = [ref(0, 10, 'A'), ref(10, 20, 'B')];

// ---- a perfect two-person run
let r = run([seg(0, 10, 'S1'), seg(10, 20, 'S2')], R2);
ok(r.definitions === X.EXTRAS_DEF, 'the result carries the definitions it used');
ok(r.mapping.S1 === 'A' && r.mapping.S2 === 'B', 'labels are mapped one-to-one to the reference people');
ok(r.singleSpeech.seconds === 20 && r.singleSpeech.correctPersonPct === 100 && r.singleSpeech.wrongPersonPct === 0, 'all single-speaker time is attributed to the right person');
ok(r.speakerCount.reference === 2 && r.speakerCount.detected === 2 && r.speakerCount.lostPeople.length === 0, 'speaker counts agree and nobody is lost');
ok(r.splits.length === 0 && r.merges.length === 0, 'no splits and no merges');
ok(r.changes['within0.5s'].reference === 1 && r.changes['within0.5s'].missed === 0 && r.changes['within0.5s'].false === 0, 'the one speaker change is found at both tolerances');
ok(r.drift.note && /shorter than 20 min/.test(r.drift.note), 'a short recording gets a note instead of drift numbers');

// ---- Unknown time is reported, not counted as wrong
r = run([seg(0, 10, 'S1'), seg(10, 15, 'S2'), seg(15, 20, 'Unknown')], R2);
ok(r.singleSpeech.correctPersonPct === 75 && r.singleSpeech.noNamedLabelPct === 25 && r.singleSpeech.wrongPersonPct === 0, 'time marked Unknown is "no named label", not a wrong person');
ok(r.unknownS.single === 5 && r.unknownS.overlap === 0 && r.unknownS.nonSpeech === 0, 'the Unknown time is split by what the reference says was there');

// ---- a person split across two labels
r = run([seg(0, 6, 'S1'), seg(6, 10, 'S3'), seg(10, 20, 'S2')], R2);
ok(r.splits.length === 1 && r.splits[0].person === 'A', 'person A is reported as split');
ok(r.splits[0].intoLabels.some((l) => l.label === 'S3' && l.share === 0.4), 'the second label carries 40 % of A');
ok(r.speakerCount.detected === 3, 'three labels were detected for two people');

// ---- two people under one label
r = run([seg(0, 20, 'S1')], R2);
ok(r.merges.length === 1 && r.merges[0].label === 'S1' && r.merges[0].people.length === 2, 'one label covering both people is reported as a merge');
ok(r.speakerCount.lostPeople.length === 1, 'the person without a label of their own is listed as lost');
ok(r.singleSpeech.wrongPersonPct === 50, 'half of the single-speaker time lands on the wrong person');

// ---- people with almost no speech are not judged
r = run([seg(0, 10, 'S1'), seg(10, 12, 'S2'), seg(12, 14, 'S1')], [ref(0, 10, 'A'), ref(10, 12, 'B'), ref(12, 14, 'B')]);
ok(r.splits.length === 0, 'a person with less than 5 s of speech is not judged for splits');

console.log(`\n${pass} checks passed`);
