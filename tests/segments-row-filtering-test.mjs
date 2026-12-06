// segmentsFromRow and toStoredSegments (src/lib/segments.js): which saved lines are kept, how missing fields are filled in, the older text-only format, and the stored short field names.
import assert from 'node:assert/strict';
const G = await import(new URL('../src/lib/segments.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const r = G.segmentsFromRow({ segments: [{ s: 1, e: 2, sp: 'A', t: ' hi ' }, { t: 5 }, null, { s: 'x', t: 'ok', o: 'Speaker 1', sp: 'Hadi' }] });
ok(r.coarse === false && r.segments.length === 2, 'lines that are missing or have no text are dropped');
ok(r.segments[0].text === 'hi' && r.segments[0].orig === 'A', 'text is trimmed and the original label defaults to the speaker');
ok(r.segments.map((x) => x.id).join() === '0,1', 'ids count the lines that are kept, from 0');
ok(r.segments[1].start === 0 && r.segments[1].end === 0, 'a start that is not a number counts as 0, and the end falls back to the start');
ok(r.segments[1].speaker === 'Hadi' && r.segments[1].orig === 'Speaker 1', 'the original label is kept next to the current name');
ok(G.segmentsFromRow({ segments: [{ t: 'x' }] }).segments[0].speaker === 'Unknown', 'a line with no speaker is Unknown');

const old = G.segmentsFromRow({ transcript_text: '[0:00] A:\nhello\nthere\n\n[0:30] B:\nbye', duration_seconds: 60 });
ok(old.coarse === true && old.segments.length === 2, 'the older text format gives one line per paragraph and is marked coarse');
ok(old.segments[0].text === 'hello there' && old.segments[0].end === 30 && old.segments[1].end === 60, 'paragraph lines are joined and each ends where the next starts, the last at the duration');
ok(G.segmentsFromRow(null).segments.length === 0 && G.segmentsFromRow({ segments: [] }).coarse === true, 'no row, or an empty list of lines, gives no lines');

const stored = G.toStoredSegments([{ start: 1.234, end: 2.5, speaker: 's1', text: 'x' }], (x) => (x === 's1' ? 'Hadi' : x), () => 'Speaker 1');
ok(JSON.stringify(stored) === '[{"s":1.23,"e":2.5,"sp":"Hadi","t":"x","o":"Speaker 1"}]', 'stored lines use short names, round times to 2 decimals and keep the original label when it differs');
ok(!('o' in G.toStoredSegments([{ start: 0, end: 1, speaker: 's1', text: 'x' }], () => 'A')[0]), 'no original label is stored when none is given');
ok(!('o' in G.segmentsToStored([{ start: 0, end: 1, speaker: 'A', text: 'x', orig: 'A' }])[0]), 'an original label equal to the current name is not stored');

console.log(`\n${pass} checks passed`);
