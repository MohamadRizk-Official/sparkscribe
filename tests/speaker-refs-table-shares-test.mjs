// Speaker codes and line ranges (src/lib/speaker-refs.js): toRanges / fromRanges, speakerTable codes and talk shares, dominantSpeaker, hasTokens and renderSpeakers.
import assert from 'node:assert/strict';
const R = await import(new URL('../src/lib/speaker-refs.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const json = JSON.stringify;

ok(json(R.toRanges([3, 1, 2, 2, 7, 9, 8])) === '[[1,3],[7,9]]', 'toRanges sorts, removes duplicates and joins neighbouring lines');
ok(json(R.toRanges([])) === '[]', 'no lines give no ranges');
ok(json(R.fromRanges([[1, 3], [7, 7], 5])) === '[1,2,3,7,5]', 'fromRanges expands [a, b] pairs and accepts a single number');
ok(R.fromRanges(null).length === 0 && R.fromRanges([[3, 1]]).length === 0, 'fromRanges gives nothing for no ranges or a backwards range');
ok(json(R.fromRanges(R.toRanges([5, 6, 7, 20]))) === '[5,6,7,20]', 'toRanges then fromRanges gives back the same lines');
ok(R.fromRanges([[0, 10 ** 9]]).length === 100000, 'fromRanges stops at 100000 lines so a bad range cannot use all memory');

const t = R.speakerTable([
  { id: 0, speaker: 'A', text: 'a b c' }, { id: 1, speaker: 'Unknown', text: 'x' }, { id: 2, speaker: 'B', text: 'd' },
  { id: 3, speaker: 'A', text: 'e' }, { id: 4, speaker: '', text: 'q' },
]);
ok(json(Object.keys(t.table)) === '["S1","S2"]', 'codes follow the order in which speakers first speak');
ok(t.table.S1.name === 'A' && json(t.table.S1.lines) === '[[0,0],[3,3]]' && json(t.table.S2.lines) === '[[2,2]]', 'each code keeps the speaker name and their lines as ranges');
ok(t.codeOf.get('A') === 'S1' && t.codeOf.get('B') === 'S2' && !t.codeOf.has('Unknown'), 'Unknown (and a blank speaker) get no code');
ok(Math.abs(t.shares.S1 - 4 / 7) < 1e-9 && Math.abs(t.shares.S2 - 1 / 7) < 1e-9, 'shares are each speaker\'s words out of all words, Unknown included');
ok(Object.keys(R.speakerTable([]).table).length === 0 && Object.keys(R.speakerTable(null).table).length === 0, 'no segments give an empty table');

ok(R.dominantSpeaker({ S1: 0.85, S2: 0.15 }) === 'S1' && R.dominantSpeaker({ S1: 0.8 }) === 'S1', 'a speaker with 80% or more is dominant');
ok(R.dominantSpeaker({ S1: 0.5, S2: 0.5 }) === null && R.dominantSpeaker({}) === null && R.dominantSpeaker(null) === null, 'an even split, or no data, has no dominant speaker');
ok(R.dominantSpeaker({ S1: 0.7, S2: 0.3 }, 0.6) === 'S1', 'the threshold can be changed');

ok(R.hasTokens('{{S1}} hi') && R.hasTokens('{{ S12 }}'), 'tokens like {{S1}} and {{ S12 }} are found');
ok(!R.hasTokens('{{S}}') && !R.hasTokens(5), 'a token without a number, or a non-string, is not a token');
ok(R.renderSpeakers('{{S1}} said {{ S2 }}', (c) => c.toLowerCase()) === 's1 said s2', 'renderSpeakers replaces every token using the resolver');
ok(R.renderSpeakers(5, (x) => x) === 5, 'renderSpeakers leaves a non-string alone');

console.log(`\n${pass} checks passed`);
