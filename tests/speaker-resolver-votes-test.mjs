// Turning speaker codes in a stored result back into names (src/lib/speaker-refs.js speakerResolver, resolveContent): the name
// most of a speaker's lines carry now wins, "Unknown" lines never win over a real name, a restructured transcript falls back to
// the name the result was made with, and a name is looked up once per code.
import assert from 'node:assert/strict';
import * as R from '../src/lib/speaker-refs.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// the stored result says S1 spoke lines 0-4 (named "Dana" when made) and S2 lines 5-6 ("Lee")
const table = { S1: { name: 'Dana', lines: [[0, 4]] }, S2: { name: 'Lee', lines: [[5, 6]] } };
const segs = (names) => names.map((speaker, id) => ({ id, speaker, text: `line ${id}` }));

// majority
let resolve = R.speakerResolver(table, segs(['Dana', 'Dana', 'Dana', 'Priya', 'Priya', 'Lee', 'Lee']));
ok(resolve('S1') === 'Dana', 'three lines still named Dana beat two renamed to Priya');
resolve = R.speakerResolver(table, segs(['Priya', 'Priya', 'Priya', 'Dana', 'Dana', 'Lee', 'Lee']));
ok(resolve('S1') === 'Priya', 'when most of the lines now carry another name, that name is used');
resolve = R.speakerResolver(table, segs(['Priya', 'Priya', 'Priya', 'Priya', 'Priya', 'Lee', 'Lee']));
ok(resolve('S1') === 'Priya' && resolve('S2') === 'Lee', 'each code is resolved on its own lines');

// Unknown never wins over a real name
resolve = R.speakerResolver(table, segs(['Unknown', 'Unknown', 'Unknown', 'Unknown', 'Dana', 'Lee', 'Lee']));
ok(resolve('S1') === 'Dana', 'one real name beats four lines that went back to Unknown');
resolve = R.speakerResolver(table, segs(['Unknown', 'Unknown', 'Unknown', 'Unknown', 'Unknown', 'Lee', 'Lee']));
ok(resolve('S1') === 'an unidentified speaker', 'lines that are all Unknown now read as an unidentified speaker');

// the transcript no longer has those lines
resolve = R.speakerResolver(table, segs(['Dana', 'Dana']));
ok(resolve('S2') === 'Lee', 'lines that no longer exist fall back to the name the result was made with');
ok(R.speakerResolver(table, null)('S1') === 'Dana' && R.speakerResolver(table, [])('S2') === 'Lee', 'no transcript at all also falls back to the stored names');
ok(R.speakerResolver(null, segs(['Dana']))('S1') === 'a speaker', 'no table: every code is "a speaker"');
ok(resolve('S9') === 'a speaker', 'a code the table does not have is "a speaker"');

// a resolver reads the transcript as it was when the resolver was made, and looks each code up once
const live = segs(['Dana', 'Dana', 'Dana', 'Dana', 'Dana', 'Lee', 'Lee']);
const once = R.speakerResolver(table, live);
const before = once('S1');
live.forEach((s) => { s.speaker = 'Sam'; });
ok(once('S1') === before, 'a name already looked up does not change if the transcript is edited afterwards');
ok(once('S2') === 'Lee', 'a code not yet looked up still sees the transcript as it was when the resolver was made');
ok(R.speakerResolver(table, live)('S2') === 'Sam', 'a new resolver sees the edited names');

// resolveContent
const content = { summary: '{{S1}} opened and {{S2}} replied.', points: [{ text: '{{S1}} agreed', refs: [1] }], speakers: table, basis: { n: 7, text: '{{S1}}', parts: 'p' }, count: 3 };
const out = R.resolveContent(content, segs(['Dana', 'Dana', 'Dana', 'Dana', 'Dana', 'Lee', 'Lee']));
ok(out.summary === 'Dana opened and Lee replied.' && out.points[0].text === 'Dana agreed', 'every string in the result gets its codes replaced, including inside lists');
ok(out.speakers === table && out.basis.text === '{{S1}}', 'the speaker table and the basis are copied as they are, never rewritten');
ok(out.points[0].refs[0] === 1 && out.count === 3, 'numbers and line references are untouched');
ok(content.summary.includes('{{S1}}'), 'the stored result itself is not modified');
const old = { summary: '{{S1}} said' };
ok(R.resolveContent(old, segs(['Dana'])) === old, 'a result made before speaker tables existed is returned as it is');
console.log(`${pass} checks passed`);
