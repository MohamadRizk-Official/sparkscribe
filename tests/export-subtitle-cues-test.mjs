// Subtitle cues (src/insights/export.js toSrt, toVtt) for awkward lines: a line with no length, a line that runs into the next, a text
// with "-->" or markup in it, a speaker that is "Unknown", a blank line, and no lines at all.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const { toSrt, toVtt } = await import(new URL('../src/insights/export.js', import.meta.url).href);

const segs = [
  { start: 0, end: 0, text: 'zero length', speaker: 'A' },
  { start: 1, end: 9, text: 'overlaps next', speaker: 'Unknown' },
  { start: 3, end: 4, text: 'a --> b & <i>\nnl', speaker: 'B' },
  { start: 5, end: 6, text: '   ' },
  { start: 7, end: 8, text: 'last' },
];
const srt = toSrt(segs).split('\n\n');
ok(srt.length === 4 && srt[0].startsWith('1\n'), 'a blank line gives no cue; the rest are numbered 1 to 4');
ok(srt[0].includes('00:00:00,000 --> 00:00:01,000'), 'a line with no length would last 2 s but is cut where the next line starts');
ok(srt[1].includes('00:00:01,000 --> 00:00:03,000') && srt[1].endsWith('overlaps next'), 'a line that runs into the next ends where the next begins');
ok(!srt[1].includes('Unknown'), 'a speaker called "Unknown" is not written');
ok(srt[2].includes('B: a -> b & <i> nl'), 'SRT: "-->" inside the text becomes "->", a line break becomes a space, and other markup is left as it is');
ok(srt[3].includes('00:00:07,000 --> 00:00:08,000'), 'the last line keeps its own end');
ok(srt.every((c) => c.split('\n')[1].includes(' --> ') && c.split('\n').length <= 4), 'every cue is a number, a time line and one line of text');

const vtt = toVtt(segs);
ok(vtt.startsWith('WEBVTT\n\n') && /\d\d:\d\d:\d\d\.\d{3} --> /.test(vtt) && !/,\d{3} -->/.test(vtt), 'VTT: the header, and a full stop before the milliseconds');
ok(vtt.includes('B: a -&gt; b &amp; &lt;i&gt; nl'), 'VTT: & and angle brackets in the text are escaped because cue text is markup');
ok(!vtt.includes('<i>'), 'VTT: no raw tag from the transcript reaches the file');

ok(toSrt([]) === '', 'SRT with no lines is empty');
ok(toVtt([]) === 'WEBVTT\n\n', 'VTT with no lines is just its header');
ok(toSrt([{ start: 0, end: 1, text: ' ' }]) === '', 'a transcript of only blank lines gives no cues');

console.log(`${pass} checks passed`);
