// SRT and WebVTT output (src/insights/export.js toSrt, toVtt) on generated transcripts with awkward lines (new lines and "-->" inside the text,
// angle brackets, missing or backwards end times, blank lines, lines that start at the same moment): read the file back and check what a
// subtitle player needs. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const { toSrt, toVtt } = await import('../src/insights/export.js');

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 424242;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const texts = ['Hello there.', 'Line one\nline two', 'Arrows --> inside', 'a <b> & c', '   ', '', 'Tabs\tand  spaces', 'Windows\r\nbreak', 'Ünïcode — ok', 'x'];
const make = (n) => { let t = 0; return Array.from({ length: n }, () => { t += rnd() * 6; const start = +t.toFixed(3); const r = rnd(); const end = r < 0.15 ? undefined : r < 0.25 ? start - 1 : r < 0.3 ? start : +(start + rnd() * 9).toFixed(3); return { start, end, speaker: pick(['A', 'B', 'Unknown', '', undefined]), text: pick(texts) }; }); };
const secs = (t) => { const m = /^(\d\d):(\d\d):(\d\d)[,.](\d{3})$/.exec(t); assert.ok(m, `time ${t} is hh:mm:ss,mmm`); return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000; };

let bad = '', cuesSeen = 0;
for (let run = 0; run < 40; run++) {
  const segs = make(5 + Math.floor(rnd() * 40));
  const withText = segs.filter((s) => s.text.trim());
  const srt = toSrt(segs), vtt = toVtt(segs);
  const fail = (why) => { if (!bad) bad = `run ${run}: ${why}`; };
  const blocks = srt ? srt.trimEnd().split('\n\n') : [];
  if (blocks.length !== withText.length) fail(`${blocks.length} SRT cues for ${withText.length} lines with text`);
  let prevEnd = -1, prevStart = -1;
  blocks.forEach((b, i) => {
    const [num, time, ...text] = b.split('\n');
    if (+num !== i + 1) fail(`cue ${i + 1} is numbered ${num}`);
    const m = /^(\S+) --> (\S+)$/.exec(time || '');
    if (!m) { fail(`bad time line ${JSON.stringify(time)}`); return; }
    const a = secs(m[1]), z = secs(m[2]);
    if (!(z > a)) fail(`cue ${i + 1} ends at ${z} before it starts at ${a}`);
    if (a < prevStart) fail('cues go back in time');
    if (text.length !== 1 || !text[0].trim()) fail(`cue ${i + 1} has ${text.length} text lines`);
    if (/-->/.test(text.join(' '))) fail('an arrow inside cue text');
    const next = withText[i + 1];
    if (next && z > next.start + 0.0006 && next.start - withText[i].start >= 0.2) fail(`cue ${i + 1} runs into the next line`);
    prevStart = a; prevEnd = z; cuesSeen++;
  });
  const vblocks = vtt.split('\n\n').slice(1).filter(Boolean);
  if (!vtt.startsWith('WEBVTT\n\n')) fail('VTT header');
  if (vblocks.length !== blocks.length) fail('VTT and SRT have different numbers of cues');
  const vt = vblocks.map((b) => b.split('\n').slice(1).join('\n')).join('');
  if (/<|>/.test(vt.replace(/&lt;|&gt;/g, ''))) fail('an unescaped angle bracket in VTT');
  if (/&(?!amp;|lt;|gt;)/.test(vt)) fail('an unescaped ampersand in VTT');
  const sepOk = blocks.every((b) => /,\d{3}/.test(b.split('\n')[1])) && vblocks.every((b) => /\.\d{3} -->/.test(b.split('\n')[0]));
  if (!sepOk) fail('SRT uses a comma and VTT a full stop before the milliseconds');
}
ok(bad === '', `40 generated transcripts (${cuesSeen} cues): numbered in order, start before end, one text line each, no arrows, no overlap, VTT escaped${bad ? ' - ' + bad : ''}`);
ok(cuesSeen > 300, `the run produced a real number of cues (${cuesSeen})`);

const one = toSrt([{ start: 1, end: 3, speaker: 'Sam', text: 'Hi\n\nthere --> you' }]);
ok(one === '1\n00:00:01,000 --> 00:00:03,000\nSam: Hi there -> you\n', 'a line break and an arrow inside one line become a space and "->"');
ok(toSrt([{ start: 5, end: 2, text: 'back' }]).includes('00:00:05,000 --> 00:00:07,000'), 'an end before the start becomes start + 2 s');
ok(toSrt([{ start: 5, text: 'none' }]).includes('00:00:05,000 --> 00:00:07,000'), 'a missing end becomes start + 2 s');
ok(toSrt([{ start: 0, end: 10, text: 'a' }, { start: 4, end: 12, text: 'b' }]).includes('00:00:00,000 --> 00:00:04,000'), 'a line is cut where the next one starts');
ok(toSrt([{ start: 0, end: 10, text: 'a' }, { start: 0.05, end: 12, text: 'b' }]).includes('00:00:00,000 --> 00:00:00,200'), 'but never shorter than 0.2 s');
ok(toSrt([{ start: 0, end: 1, text: ' ' }, { start: 2, end: 3, text: 'kept' }]).startsWith('1\n00:00:02,000'), 'blank lines are skipped and the numbering starts at 1');
ok(toSrt([{ start: -3, end: 1, text: 'neg' }]).startsWith('1\n00:00:00,000'), 'a negative start is shown as zero');
ok(toSrt([{ start: 360000, end: 360001, text: 'late' }]).includes('100:00:00,000 --> 100:00:01,000'), 'more than 99 hours keeps all its digits');
ok(toVtt([{ start: 1, end: 2, text: 'a <b> & c' }]).includes('a &lt;b&gt; &amp; c'), 'VTT text escapes & < >');
ok(toSrt([{ start: 1, end: 2, text: 'a <b> & c' }]).includes('a <b> & c'), 'SRT text keeps them as typed');
ok(toSrt([{ start: 1, end: 2, speaker: 'Unknown', text: 'who' }]).endsWith('\nwho\n'), 'the Unknown speaker is not printed');

console.log(`\n${pass} checks passed`);
