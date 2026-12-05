// Ask retrieval basics (server/ai/retrieve.js): tokenize (stop words, stemming, accents) and buildChunks (grouping lines).
import assert from 'node:assert/strict';
const R = await import(new URL('../server/ai/retrieve.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

eq(R.tokenize('The running dogs, and 3 cities!'), ['runn', 'dogs', 'city'], 'stop words and one-character tokens are dropped; plurals and -ing are stemmed; "ies" becomes "y"');
eq(R.tokenize(''), [], 'empty text gives no tokens');
eq(R.tokenize('a I be'), [], 'text made only of stop words gives no tokens');
eq(R.tokenize('Café ÜBER x'), ['café', 'über'], 'accented letters are kept and lower-cased; stemming only touches plain a-z words');
eq(R.tokenize(null), ['null'], 'a null value is turned into the text "null" instead of throwing');

const segs = [
  { id: 1, start: 0, end: 30, text: 'one two three', speaker: 'S1' },
  { id: 2, start: 30, end: 60, text: 'four five', speaker: 's2' },
  { id: 3, start: 60, end: 100, text: 'six', speaker: 'S1' },
  { id: 4, start: 100, end: 110, text: 'seven', speaker: 'S1' },
];
const chunks = R.buildChunks(segs);
eq(chunks.map((c) => c.ids), [[1, 2], [3, 4]], 'lines are grouped until a chunk would span more than 75 seconds');
eq(chunks.map((c) => [c.start, c.end, c.words]), [[0, 60, 5], [60, 110, 2]], 'a chunk records its start, end and word count');
eq([...chunks[0].speakers].sort(), ['s1', 's2'], 'speaker names are lower-cased and de-duplicated per chunk');
eq(R.buildChunks([]), [], 'no lines give no chunks');

const long = [{ id: 1, start: 0, end: 5, text: Array(100).fill('w').join(' '), speaker: 'A' }, { id: 2, start: 5, end: 10, text: Array(80).fill('w').join(' '), speaker: 'A' }];
eq(R.buildChunks(long).map((c) => c.ids), [[1], [2]], 'a chunk is also closed when it would pass 170 words');
console.log(`\n${pass} checks passed`);
