// Where playback starts (src/lib/breath.js) on a hand-made loudness envelope with breaths at known times: breathBefore, paragraphStart (including a cut through speech), paragraphIndexAt and sentenceStarts with and without an envelope.
import assert from 'node:assert/strict';
const B = await import(new URL('../src/lib/breath.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

// 20 s at 20 frames a second: speech (value 180) with quiet breaths (value 10) at 4.0-4.4 s, 9.0-9.5 s and 14.0-14.3 s
const env = new Uint8Array(20 * B.ENV_HZ).fill(180);
for (const [a, b] of [[4.0, 4.4], [9.0, 9.5], [14.0, 14.3]]) env.fill(10, a * B.ENV_HZ, b * B.ENV_HZ);

ok(B.ENV_HZ === 20 && B.LEAD_S === 0.5, 'the envelope has 20 values a second and starts up to half a second inside a breath');

// ---- breathBefore
ok(near(B.breathBefore(env, 4.5), 4.03), 'a target just after a breath starts at the breath (0.03 s in, as the breath is shorter than the lead)');
ok(near(B.breathBefore(env, 9.6), 9.03), 'the same for the second breath');
ok(near(B.breathBefore(env, 4.5, { lead: 0.1 }), 4.3), 'a shorter lead starts later in the breath, 0.1 s before the words');
ok(near(B.breathBefore(env, 6.0), 5.85), 'with no breath near, it starts 0.15 s before the target');
ok(near(B.breathBefore(env, 6.0, { miss: 0.4 }), 5.6), 'the miss distance can be set');
ok(near(B.breathBefore(env, 4.1), 4.03), 'a target inside a breath still finds it (the breath ends up to 0.5 s after the target)');
ok(B.breathBefore(env, 0.05) === 0 || near(B.breathBefore(env, 0.05), 0), 'near the very start it never goes below zero');
ok(near(B.breathBefore(null, 6), 5.85) && near(B.breathBefore(new Uint8Array(0), 6), 5.85) && near(B.breathBefore(undefined, 6), 5.85), 'without an envelope it uses the miss distance');
ok(B.breathBefore(null, 0.05) === 0, '…and is clamped at zero');
const flat = new Uint8Array(400).fill(120);
ok(near(B.breathBefore(flat, 5), 4.85), 'constant noise (under 15 steps between quiet and speech) has no breaths');
const twoBreaths = new Uint8Array(20 * B.ENV_HZ).fill(180);
for (const [a, b] of [[4.0, 4.6], [4.9, 5.5], [10, 10.6]]) twoBreaths.fill(10, a * B.ENV_HZ, b * B.ENV_HZ);
ok(near(B.breathBefore(twoBreaths, 5.0), 4.1), 'of two breaths in range, one that ended 0.4 s before the target beats one that ends 0.5 s after it');
ok(near(B.breathBefore(twoBreaths, 5.5), 5.0), 'a breath ending exactly at the target costs nothing, so it wins');
ok(near(B.breathBefore(twoBreaths, 5.55), 5.0), 'a breath that ended 0.05 s before the target is used');

// ---- paragraphIndexAt
const segs = [{ start: 0, end: 4, speaker: 'A', text: 'Hello.' }, { start: 5, end: 9, speaker: 'B', text: 'Hi.' }, { start: 10, end: 19, speaker: 'B', text: 'One sentence here. Another sentence follows it.' }];
ok(B.paragraphIndexAt(segs, 0) === 0 && B.paragraphIndexAt(segs, 4.99) === 1 && B.paragraphIndexAt(segs, 100) === 2, 'the paragraph a time belongs to is the last that has started');
ok(B.paragraphIndexAt(segs, 4.96) === 1, 'a time up to 0.05 s before a paragraph already belongs to it');
ok(B.paragraphIndexAt(segs, -1) === -1 && B.paragraphIndexAt([], 3) === -1, 'before the first paragraph, or with none, is -1');

// ---- paragraphStart
ok(B.paragraphStart(segs, 7, env) === 0, 'a paragraph that does not exist starts at 0');
ok(near(B.paragraphStart(segs, 1, null), 4.9), 'without an envelope it starts 0.1 s before the paragraph');
ok(B.paragraphStart([{ start: 0.05, end: 2, speaker: 'A', text: 'x.' }], 0, null) === 0, '…never below zero');
const withBreath = [{ start: 4.5, end: 8, speaker: 'A', text: 'x.' }];
ok(near(B.paragraphStart(withBreath, 0, env), 4.03), 'with an envelope it starts in the breath before the paragraph');
// a cut through speech: the same voice continues across the boundary at 12 s, with no gap and loud audio
const cut = [{ start: 0, end: 12, speaker: 'A', text: 'a.' }, { start: 12, end: 19, speaker: 'A', text: 'b.' }];
ok(near(B.paragraphStart(cut, 1, env), 12.65), 'a paragraph cut out of continuous speech starts 0.8 s in (its own words begin later), 0.15 s before that');
const otherVoice = [{ start: 0, end: 12, speaker: 'A', text: 'a.' }, { start: 12, end: 19, speaker: 'B', text: 'b.' }];
ok(near(B.paragraphStart(otherVoice, 1, env), 11.85), 'a change of speaker is not a cut through speech: it starts at the paragraph');
const gap = [{ start: 0, end: 11, speaker: 'A', text: 'a.' }, { start: 12, end: 19, speaker: 'A', text: 'b.' }];
ok(near(B.paragraphStart(gap, 1, env), 11.85), 'a gap between the paragraphs of one speaker is not a cut either');

// ---- sentenceStarts
ok(B.sentenceStarts(segs, 9, env).length === 0, 'a paragraph that does not exist has no sentences');
ok(B.sentenceStarts(segs, 0, env).length === 1, 'one sentence gives one start');
const two = [{ start: 0, end: 10, speaker: 'A', text: 'First sentence is here. Second one follows now.' }];
let st = B.sentenceStarts(two, 0, null);
ok(st.length === 2 && st[0] === 0 && near(st[1], 4.725, 1e-6), 'without an envelope the time is shared by text length, with a 0.3 s lead-in');
st = B.sentenceStarts(two, 0, env);
ok(st.length === 2 && st[0] >= 0 && st[1] > st[0] && st[1] < 10, 'with an envelope the starts are in order inside the paragraph');
ok(st[1] >= 4.0 && st[1] <= 4.4, 'the second sentence starts in the breath at 4.0-4.4 s, the only one near the middle');
const long = [{ start: 0, end: 20, speaker: 'A', text: 'Aaaa bbbb cccc dddd eeee. Ffff gggg hhhh iiii jjjj. Kkkk llll mmmm nnnn oooo. Pppp qqqq rrrr ssss tttt.' }];
st = B.sentenceStarts(long, 0, env);
ok(st.length === 4 && st.every((v, k) => k === 0 || v > st[k - 1]), 'four equal sentences give four increasing starts');
ok(st.slice(1).some((v) => [4.03, 9.03, 14.03].some((b) => near(v, b, 0.5))), 'at least one start is taken from a real breath');
ok(B.sentenceStarts(two, 0, env, { text: 'Only one sentence here' }).length === 1, 'the text shown (clean view) can replace the stored text');

// ---- envelopeFromSamples
const silent = B.envelopeFromSamples(new Float32Array(1600), 16000);
ok(silent.length === 2 && silent[0] === 0, 'digital silence is 0');
const loud = B.envelopeFromSamples(new Float32Array(1600).fill(1), 16000);
ok(loud[0] === Math.round((0 + 90) * 2.5), 'a full-scale constant signal is 0 dB, value 225');
ok(B.envelopeFromSamples(new Float32Array(1600).fill(32768), 16000, 1 / 32768)[0] === loud[0], 'the scale turns 16-bit integers into the same loudness');
ok(B.envelopeFromSamples(new Float32Array(799), 16000).length === 0, 'less than one frame gives an empty envelope');

console.log(`\n${pass} checks passed`);
