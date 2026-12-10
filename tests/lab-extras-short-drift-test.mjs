// labExtras: short utterances by duration, speaker-change tolerances and identity drift (accuracy/lab/extras.mjs).
import assert from 'node:assert/strict';
const X = await import(new URL('../accuracy/lab/extras.mjs', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const ref = (start, end, label) => ({ start, end, label });
const seg = (start, end, speaker) => ({ start, end, speaker });
const hypOf = (segs) => segs.map((s) => ({ start: s.start, end: s.end, label: s.speaker }));

// A talks a long time; B says a 0.8 s "yes" inside it, then a standalone 1.5 s reply later. The hypothesis has B's
// "yes" right but gives the later reply to A's label.
const R = [ref(0, 30, 'A'), ref(10, 10.8, 'B'), ref(31, 39, 'A'), ref(40, 41.5, 'B')];
const S = [seg(0, 30, 'S1'), seg(10, 10.8, 'S2'), seg(31, 39, 'S1'), seg(40, 41.5, 'S1')];
const r = X.labExtras(S, R, hypOf(S));

const bucket = r.shortUtterances['0.5-1s'];
ok(bucket.saidOver.total === 1 && bucket.saidOver.own === 1, 'a short reply said over another person and labelled right counts as "own"');
ok(bucket.standalone.total === 0, 'nothing standalone in the 0.5–1 s bucket');
const longer = r.shortUtterances['1-2s'];
ok(longer.standalone.total === 1 && longer.standalone.otherPerson === 1, 'a standalone 1.5 s reply given to someone else counts as "otherPerson"');
ok(Object.keys(r.shortUtterances).join() === '0-0.5s,0.5-1s,1-2s,2-3s', 'the buckets are the four defined ones, in order');
ok(r.shortUtterances['2-3s'].standalone.total === 0 && r.shortUtterances['0-0.5s'].saidOver.total === 0, 'empty buckets are all zero, not missing');

// speaker changes: three in the reference, the hypothesis finds the first two
ok(r.changes['within0.5s'].reference === 3, 'the reference has three speaker changes');
ok(r.changes['within0.5s'].detected === 2 && r.changes['within0.5s'].missed === 1 && r.changes['within0.5s'].false === 0, 'one reference change is missed, none invented');
ok(r.changes['within1s'].reference === 3, 'both tolerances are always reported');

// a change found 0.7 s late is a miss at 0.5 s and a hit at 1 s
const late = X.labExtras([seg(0, 10.7, 'S1'), seg(10.7, 20, 'S2')], [ref(0, 10, 'A'), ref(10, 20, 'B')], hypOf([seg(0, 10.7, 'S1'), seg(10.7, 20, 'S2')]));
ok(late.changes['within0.5s'].missed === 1 && late.changes['within0.5s'].false === 1, 'a change 0.7 s late: missed and falsely detected at 0.5 s');
ok(late.changes['within1s'].missed === 0 && late.changes['within1s'].false === 0, '…and fine at 1 s');

// identity drift needs a recording of at least twenty minutes
const RL = [ref(0, 700, 'A'), ref(700, 1400, 'B')];
const SL = [seg(0, 700, 'S1'), seg(700, 1400, 'S1')];
const drift = X.labExtras(SL, RL, hypOf(SL)).drift;
ok(drift.firstWindowWrongPct === 0 && drift.lastWindowWrongPct === 100, 'a label that takes over late shows up as drift: 0 % wrong at the start, 100 % at the end');
ok(!('note' in drift), 'a long recording gets numbers, not a note');

console.log(`\n${pass} checks passed`);
