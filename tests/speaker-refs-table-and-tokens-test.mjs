// speakerTable, codedLine, tokenizeSpeakers, speakerResolver, renderSpeakers (src/lib/speaker-refs.js).
import assert from 'node:assert/strict';
import { speakerTable, codedLine, tokenizeSpeakers, speakerResolver, renderSpeakers } from '../src/lib/speaker-refs.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

const segs = [
  { id: 0, speaker: 'Ann', text: 'a b c' }, { id: 1, speaker: 'Unknown', text: 'x' },
  { id: 2, speaker: 'Bo', text: 'd' }, { id: 3, speaker: 'Ann', text: 'e f' },
];
const { table, codeOf, shares } = speakerTable(segs);
same(table, { S1: { name: 'Ann', lines: [[0, 0], [3, 3]] }, S2: { name: 'Bo', lines: [[2, 2]] } }, 'codes follow first appearance and Unknown gets none');
same([...codeOf], [['Ann', 'S1'], ['Bo', 'S2']], 'codeOf maps names to codes');
assert.ok(Math.abs(shares.S1 - 5 / 7) < 1e-9 && Math.abs(shares.S2 - 1 / 7) < 1e-9); pass++; console.log('ok - shares are word counts over all words, Unknown included');
same(speakerTable([]), { table: {}, codeOf: new Map(), shares: {} }, 'no segments gives an empty table');
same(speakerTable(null).table, {}, 'null segments are safe');

assert.equal(codedLine(segs[0], codeOf, () => '0:00'), '[0] 0:00 S1: a b c'); pass++; console.log('ok - a coded line uses the speaker code');
assert.equal(codedLine(segs[1], codeOf, () => '0:05'), '[1] 0:05 Unknown: x'); pass++; console.log('ok - an Unknown line keeps "Unknown"');

const resolve = speakerResolver(table, segs);
same([resolve('S1'), resolve('S2'), resolve('S9')], ['Ann', 'Bo', 'a speaker'], 'codes resolve to names and an unknown code to "a speaker"');
assert.equal(renderSpeakers('{{S1}} met {{ S2 }} and {{S9}}', resolve), 'Ann met Bo and a speaker'); pass++; console.log('ok - tokens in text are replaced');
assert.equal(renderSpeakers(5, resolve), 5); pass++; console.log('ok - non-strings pass through');
const renamed = speakerResolver(table, segs.map((s) => (s.speaker === 'Ann' ? { ...s, speaker: 'Anna' } : s)));
assert.equal(renamed('S1'), 'Anna'); pass++; console.log('ok - a rename shows the current name');
const gone = speakerResolver(table, segs.map((s) => (s.speaker === 'Bo' ? { ...s, speaker: 'Unknown' } : s)));
assert.equal(gone('S2'), 'an unidentified speaker'); pass++; console.log('ok - lines moved to Unknown give an unidentified speaker');
assert.equal(speakerResolver(table, [])('S1'), 'Ann'); pass++; console.log('ok - lines no longer present fall back to the stored name');

const codes = new Map([['Speaker 1', 'S1'], ['Speaker 2', 'S2']]);
same(tokenizeSpeakers({ summary: 'S1 said hi to Speaker 2', quote: 'Speaker 1 said' }, codes), { summary: '{{S1}} said hi to {{S2}}', quote: 'Speaker 1 said' }, 'quotes are left verbatim, other fields are tokenized');
assert.equal(tokenizeSpeakers('the S1 heart sound', codes), 'the S1 heart sound'); pass++; console.log('ok - a bare S1 that is a real term stays');
assert.equal(tokenizeSpeakers('by S1 and {S2} and [[S9]]', codes), 'by {{S1}} and {{S2}} and a speaker'); pass++; console.log('ok - spellings are normalised and unknown codes become "a speaker"');
assert.equal(tokenizeSpeakers('Grace Hopper', new Map([['Grace', 'S1']])), 'Grace Hopper'); pass++; console.log('ok - user-given names are never searched for');
same(tokenizeSpeakers(['Speaker 1 spoke', 3, null], codes), ['{{S1}} spoke', 3, null], 'arrays and non-strings are walked safely');

console.log(`\n${pass} checks passed`);
