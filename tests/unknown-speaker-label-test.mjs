// The "Unknown" speaker label means the same thing in every module that writes or reads it: the diarizer's constant, the stored-line
// reader, the coded transcript lines and the rename map. A change to one spelling would silently split "unattributed" from the rest.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const base = (f) => import(new URL(`../src/${f}`, import.meta.url).href);
const D = await base('engine/diarize.js');
const R = await base('lib/speaker-refs.js');
const S = await base('lib/segments.js');
const N = await base('lib/speaker-names.js');
const M = await base('lib/metrics.js');

ok(D.UNKNOWN === 'Unknown' && R.UNKNOWN === 'Unknown' && D.UNKNOWN === R.UNKNOWN, 'the diarizer and the speaker-code module spell the label the same way: "Unknown"');

// a stored line with no speaker (missing, empty or null) is read back as Unknown, with Unknown as its original label
const { segments } = S.segmentsFromRow({ segments: [{ s: 1, e: 2, t: 'hi' }, { s: 2, e: 3, sp: '', t: 'x' }, { s: 3, e: 4, sp: null, t: 'y' }] });
ok(segments.length === 3 && segments.every((x) => x.speaker === D.UNKNOWN && x.orig === D.UNKNOWN), 'a stored line with no speaker reads back as Unknown, original label included');

// a coded transcript line for a speaker that has no code says Unknown rather than "undefined"
const line = R.codedLine({ id: 4, start: 12, end: 14, speaker: 'Nobody', text: 'hello' }, new Map([['Hadi', 'S1']]), (t) => `0:${t}`);
ok(line === '[4] 0:12 Unknown: hello', 'a line from a speaker with no code is written as "Unknown:"');

// renaming: Unknown is never a name to carry over, in either direction
const map = N.nameMapFromSegments([
  { orig: 'Unknown', speaker: 'Hadi' }, { orig: 'Unknown', speaker: 'Hadi' },
  { orig: 'Speaker 1', speaker: 'Unknown' }, { orig: 'Speaker 1', speaker: 'Unknown' },
  { orig: 'Speaker 2', speaker: 'Maya' }, { orig: 'Speaker 2', speaker: 'Maya' },
]);
ok(map.size === 1 && map.get('Speaker 2') === 'Maya', 'only the real rename (Speaker 2 to Maya) is carried into results; Unknown is neither renamed nor a new name');

// scoring: words the transcript left as Unknown count as not attributed, and Unknown is not a speaker
const a = M.speakerAttribution([{ speaker: 'A', text: 'one two three four' }], [{ speaker: 'S1', text: 'one two' }, { speaker: D.UNKNOWN, text: 'three four' }]);
ok(a.unknownWords === 2 && a.errors === 2 && a.hypSpeakers === 1, 'two Unknown words are two errors and are not counted as a speaker');

console.log(`${pass} checks passed`);
