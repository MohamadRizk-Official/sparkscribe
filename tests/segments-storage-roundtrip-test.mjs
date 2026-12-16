// Saving and re-reading transcript lines (src/lib/segments.js): stored form and segmentsFromRow keep text, speakers, order and original labels.
// Also the .txt fallback for older saves: "[m:ss] Name:" paragraphs read back with the same clock times.
import assert from 'node:assert/strict';
const S = await import(new URL('../src/lib/segments.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const lines = [
  { start: 0.004, end: 3.456, speaker: 'sp0', text: 'Welcome everyone.' },
  { start: 3.456, end: 9.999, speaker: 'sp1', text: '  Thanks for having me.  ' },
  { start: 10, end: 12.5, speaker: 'sp0', text: 'Shall we begin?' },
];
const names = { sp0: 'Professor Ahmad', sp1: 'Speaker 2' };
const firstLabels = { sp0: 'Speaker 1', sp1: 'Speaker 2' };
const stored = S.toStoredSegments(lines, (id) => names[id], (id) => firstLabels[id]);

ok(stored[0].s === 0 && stored[0].e === 3.46 && stored[2].e === 12.5, 'times are stored to two decimals (0.004 -> 0, 3.456 -> 3.46)');
ok(stored[0].o === 'Speaker 1' && !('o' in stored[1]), 'the first label is kept only for a renamed speaker');
ok(JSON.stringify(stored).length < 300, 'the stored form stays compact (short keys)');

const { segments, coarse } = S.segmentsFromRow({ segments: stored });
ok(coarse === false && segments.map((x) => x.id).join() === '0,1,2', 'a saved row reads back with ids 0..n-1 in order and is not coarse');
ok(segments[0].speaker === 'Professor Ahmad' && segments[0].orig === 'Speaker 1', 'the current name and the first label both survive');
ok(segments[1].orig === 'Speaker 2' && segments[1].speaker === 'Speaker 2', 'an unrenamed speaker has orig equal to its name');
ok(segments[1].text === 'Thanks for having me.', 'text is trimmed when read back');

// saved-page lines -> stored keeps the original label
const back = S.segmentsToStored(segments);
ok(JSON.stringify(back) === JSON.stringify(stored.map((x) => ({ ...x, t: x.t.trim() }))), 'segmentsFromRow then segmentsToStored gives the stored lines back (trimmed text aside)');
ok(JSON.stringify(S.segmentsToStored(S.segmentsFromRow({ segments: back }).segments)) === JSON.stringify(back), 'a second round trip changes nothing');

// bad rows
const messy = S.segmentsFromRow({ segments: [null, { s: 1, e: 2, sp: 'A', t: 'kept' }, { s: 2, t: 5 }, { s: 'x', t: 'no times' }, { t: 'bare' }] });
ok(messy.segments.map((x) => x.text).join('|') === 'kept|no times|bare', 'entries that are not lines (null, non-string text) are dropped');
ok(messy.segments.map((x) => x.id).join() === '0,1,2', 'ids are renumbered after dropping');
ok(messy.segments[1].start === 0 && messy.segments[1].end === 0 && messy.segments[2].speaker === 'Unknown', 'a non-numeric time reads as 0 and a missing speaker as Unknown');
ok(S.segmentsFromRow({ segments: [{ s: 4, t: 'x' }] }).segments[0].end === 4, 'a line without an end time ends where it starts');

// .txt fallback
const txt = '[0:00] Speaker 1:\nHello there.\nSecond line.\n\n[1:05] Speaker 2:\nHi.\n\n[1:01:01] Speaker 1:\nLate.';
const old = S.segmentsFromRow({ transcript_text: txt, duration_seconds: 4000 });
ok(old.coarse === true && old.segments.length === 3, 'a row with only text is read by paragraph and flagged coarse');
ok(old.segments[0].text === 'Hello there. Second line.' && old.segments[0].end === 65, 'lines of a paragraph are joined; each paragraph ends where the next starts');
ok(old.segments[2].start === 3661 && old.segments[2].end === 4000, 'an h:mm:ss clock is understood and the last paragraph ends at the recording duration');
ok(S.fmtClock(old.segments[2].start) === '1:01:01' && S.parseClock('1:01:01') === 3661, 'fmtClock and parseClock are inverse for hours');
ok(S.segmentsFromRow({}).segments.length === 0 && S.segmentsFromRow(null).coarse === true, 'an empty or missing row gives no lines');

console.log(`\n${pass} checks passed`);
