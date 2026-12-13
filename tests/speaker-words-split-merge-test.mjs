// splitLine (engine/speaker-words.js): pieces with fewer words than minWords join their neighbour, neighbours of one person rejoin, and the words and line edges never change.
import assert from 'node:assert/strict';
import { splitLine, wordsOf } from '../src/engine/speaker-words.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };

const line = { start: 0, end: 6, speaker: 'A', text: 'one two three four five six' };
const times = [0, 1, 2, 3, 4, 5].map((s) => ({ s, e: s + 0.9 }));
const AB = [{ speaker: 'A', start: 0, end: 2.9 }, { speaker: 'B', start: 3, end: 6 }];
const ABA = [{ speaker: 'A', start: 0, end: 1.9 }, { speaker: 'B', start: 2, end: 2.9 }, { speaker: 'A', start: 3, end: 6 }];
const text = (parts) => parts.map((p) => p.text).join(' ');

const two = splitLine(line, times, AB);
eq(two.map((p) => [p.speaker, p.text]), [['A', 'one two three'], ['B', 'four five six']], 'a change in the middle gives two pieces with the words in order');
eq([two[0].start, two[0].end, two[1].start, two[1].end], [0, 3, 3, 6], 'the pieces share the boundary and keep the line edges');
ok(text(two) === line.text, 'no word is added, lost or reordered');

const raised = splitLine(line, times, AB, { minWords: 4 });
eq(raised.length, 1, 'when both pieces are too short they merge into one');
eq(raised[0].speaker, 'B', 'on a tie the piece joins the one after it');
eq([raised[0].start, raised[0].end, raised[0].text], [0, 6, line.text], 'the merged line keeps the original edges and text');

const stray = splitLine(line, times, ABA, { minWords: 2 });
eq(stray.length, 1, 'a one-word stretch of another person is absorbed and the same speaker rejoins');
eq(stray[0].speaker, 'A', 'the person on both sides keeps the line');

const kept = splitLine(line, times, ABA, { minWords: 1 });
eq(kept.map((p) => p.speaker), ['A', 'B', 'A'], 'with minWords 1 the short stretch stays its own piece');
eq(kept.map((p) => p.text), ['one two', 'three', 'four five six'], '…cut at the word where the voice changes');

eq(splitLine(line, times, [AB[0]]), null, 'a single run means nothing to split');
eq(splitLine(line, times.slice(0, 3), AB), null, 'times that do not match the word count leave the line alone');
eq(splitLine(line, times.map(() => null), AB), null, 'no timed word at all leaves the line alone');
ok(wordsOf('  a  b\tc\n').length === 3 && wordsOf(null).length === 0, 'wordsOf splits on any whitespace and tolerates null');
eq(line, { start: 0, end: 6, speaker: 'A', text: 'one two three four five six' }, 'the input line is not modified');
console.log(`\n${pass} checks passed`);
