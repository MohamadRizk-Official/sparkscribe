// Mapping speakers to the lines of a transcript (src/engine/speaker-words.js): labelMap pairs each first-pass speaker with the final speaker it
// overlaps most, runsIn joins short stretches into a neighbour, and planLines gives each line its main speaker and its runs.
import assert from 'node:assert/strict';
import { labelMap, runsIn, planLines, wordsOf, MIN_RUN_S } from '../src/engine/speaker-words.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const seg = (speaker, start, end) => ({ speaker, start, end });

ok(wordsOf('  one  two\tthree\n').join('|') === 'one|two|three' && wordsOf(null).length === 0 && wordsOf('   ').length === 0, 'wordsOf splits on any white space and copes with empty input');

const first = [seg('A', 0, 10), seg('B', 10, 20), seg('Unknown', 20, 30)];
const final = [seg('X', 0, 9), seg('Y', 9, 21), seg('Z', 21, 30)];
const m = labelMap(first, final);
ok(m.get('A') === 'X' && m.get('B') === 'Y', 'each first-pass speaker maps to the final speaker it overlaps most');
ok(!m.has('Unknown'), 'unknown stretches of the first pass are never mapped');
ok(labelMap([seg('A', 0, 5)], [seg('Unknown', 0, 5)]).size === 0, 'a final stretch that is unknown is not a match');
ok(labelMap([], final).size === 0 && labelMap(first, []).size === 0, 'no stretches on either side gives an empty map');
ok(labelMap([seg('A', 0, 5)], [seg('X', 5, 9)]).size === 0, 'stretches that only touch do not overlap');
const split = labelMap([seg('A', 0, 10), seg('B', 10, 12)], [seg('X', 0, 11), seg('Y', 11, 12)]);
ok(split.get('A') === 'X' && split.get('B') === 'X', 'two first-pass speakers may map to the same final speaker');
ok(labelMap([seg('?', 0, 5)], [seg('Q', 0, 5)], '?').size === 0, 'the unknown label can be changed');

ok(runsIn([], 0, 10).length === 0, 'no final stretches gives no runs');
const two = runsIn([seg('X', 0, 4), seg('Y', 4, 9)], 0, 9);
ok(two.length === 2 && two[0].speaker === 'X' && two[1].speaker === 'Y', 'two long stretches stay two runs');
const clipped = runsIn([seg('X', 0, 20)], 5, 8);
ok(clipped.length === 1 && clipped[0].start === 5 && clipped[0].end === 8, 'a stretch is clipped to the span asked for');
ok(runsIn([seg('X', 0, 5)], 6, 9).length === 0 && runsIn([seg('X', 6, 9)], 0, 6).length === 0, 'stretches outside the span, or only touching it, are left out');
ok(runsIn([seg('Unknown', 0, 9)], 0, 9).length === 0, 'unknown stretches are skipped');
const same = runsIn([seg('X', 0, 3), seg('X', 3, 6)], 0, 6);
ok(same.length === 1 && same[0].end === 6, 'neighbouring stretches of one person are one run');
const blip = runsIn([seg('X', 0, 4), seg('Y', 4, 4.2), seg('X', 4.2, 8)], 0, 8);
ok(blip.length === 1 && blip[0].speaker === 'X' && blip[0].start === 0 && blip[0].end === 8, `a blip shorter than ${MIN_RUN_S} s is absorbed and its neighbours rejoin`);
const keep = runsIn([seg('X', 0, 4), seg('Y', 4, 4.2), seg('X', 4.2, 8)], 0, 8, { minRun: 0.1 });
ok(keep.length === 3, 'with a smaller minimum the same blip stays');
const only = runsIn([seg('X', 0, 0.2)], 0, 1);
ok(only.length === 1, 'a single short run is kept: there is no neighbour to join');
const longer = runsIn([seg('X', 0, 5), seg('Y', 5, 5.3), seg('Z', 5.3, 7)], 0, 7);
ok(longer.length === 2 && longer[0].speaker === 'X' && longer[0].end === 5.3, 'a short run joins the longer neighbour');
const unsorted = runsIn([seg('Y', 4, 8), seg('X', 0, 4)], 0, 8);
ok(unsorted[0].speaker === 'X', 'runs come out in time order');

const lines = [
  { start: 0, end: 4, speaker: 'A', text: 'hello there' },
  { start: 4, end: 10, speaker: 'B', text: 'one two three four' },
  { start: 40, end: 45, speaker: 'B', text: 'far away' },
];
const plan = planLines(lines, [seg('Y', 4, 5), seg('X', 5, 10), seg('X', 0, 4)], { map: new Map([['B', 'Q']]) });
ok(plan.length === 3, 'one plan entry per line');
ok(plan[0].speaker === 'X' && plan[0].runs.length === 1, 'a line inside one stretch gets that speaker');
ok(plan[1].speaker === 'X' && plan[1].runs.length === 2, 'a line takes the speaker who talks longest, and keeps all runs');
ok(plan[2].speaker === 'Q' && plan[2].runs.length === 0, 'with no stretch under it a line takes its mapped label');
ok(planLines([{ start: 0, end: 1, speaker: 'A', text: 'x' }], []).length === 1 && planLines([], final).length === 0, 'no lines gives no plan; no stretches leaves the line speaker');
ok(planLines([{ start: 0, end: 1, speaker: 'A', text: 'x' }], [])[0].speaker === 'A', 'an unmapped line keeps its own speaker');
const input = [seg('Y', 4, 5), seg('X', 0, 4)];
planLines(lines, input);
ok(input[0].speaker === 'Y', 'planLines does not reorder the stretches it is given');

console.log(`\n${pass} checks passed`);
