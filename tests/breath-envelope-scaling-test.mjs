// The loudness envelope behind click-to-play (src/lib/breath.js envelopeFromSamples, breathBefore) on synthetic audio.
// 16-bit and float samples agree, louder means a larger value, the length follows the sample rate, and playback starts in a pause just before the words.
import assert from 'node:assert/strict';
const B = await import(new URL('../src/lib/breath.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const RATE = 16000;
const tone = (secs, amp) => Float32Array.from({ length: Math.round(secs * RATE) }, (_, i) => amp * Math.sin(i * 0.3));

// ---- envelope basics
ok(B.ENV_HZ === 20, 'the envelope has 20 values a second');
ok(B.envelopeFromSamples(new Float32Array(RATE * 3)).length === 60, 'three seconds at 16 kHz give 60 values');
ok(B.envelopeFromSamples(new Float32Array(48000 * 3), 48000).length === 60, 'the same three seconds at 48 kHz also give 60 values');
ok(B.envelopeFromSamples(new Float32Array(RATE / 20 - 1)).length === 0, 'less than one frame gives an empty envelope');
ok(B.envelopeFromSamples(new Float32Array(RATE)).every((v) => v === 0), 'digital silence reads 0');
const loud = B.envelopeFromSamples(tone(1, 0.5)), quiet = B.envelopeFromSamples(tone(1, 0.05));
ok(loud[5] > quiet[5], 'a louder tone gives a larger value');
ok(Math.abs((loud[5] - quiet[5]) - 20 * Math.log10(10) * 2.5) <= 1, 'ten times the amplitude is 20 dB, which is 50 steps of 0.4 dB');
ok(B.envelopeFromSamples(tone(1, 100)).every((v) => v === 255), 'very loud audio is capped at 255');

// ---- 16-bit integer samples with scale = 1/32768 equal the same audio as floats
const f = tone(2, 0.3);
const i16 = Float32Array.from(f, (v) => Math.round(v * 32768));
const fromFloat = B.envelopeFromSamples(f), fromInt = B.envelopeFromSamples(i16, RATE, 1 / 32768);
ok(fromFloat.length === fromInt.length && fromFloat.every((v, i) => Math.abs(v - fromInt[i]) <= 1), 'integer samples with scale 1/32768 give the same envelope as float samples (within 1 step)');

// ---- playback starts in a pause before the words
const env = new Uint8Array(20 * 40);
for (let i = 0; i < env.length; i++) env[i] = 180 + (i % 3) * 4; // steady speech
for (let p = 40; p < env.length; p += 60) for (let i = p; i < p + 8; i++) env[i] = 20; // a 0.4 s pause every 3 s: 2.0-2.4, 5.0-5.4, 8.0-8.4 ...
const at = B.breathBefore(env, 5.4);
ok(at >= 5.0 && at < 5.4, 'with words at 5.4 s the start is inside the pause that comes just before them');
ok(Math.abs(at - 5.03) < 1e-9, 'a 0.4 s pause is shorter than the 0.5 s lead, so the start is just after the pause begins (0.03 s in)');
ok(B.breathBefore(env, 13.0) === 12.85, 'with no pause near the target the start is 0.15 s before it');
ok(B.breathBefore(env, 0.05) === 0, 'the start is never negative');
ok(B.breathBefore(new Uint8Array(0), 7) === 6.85 && B.breathBefore(null, 7) === 6.85, 'no envelope at all falls back to 0.15 s before the target');
const flat = new Uint8Array(400).fill(150);
ok(B.breathBefore(flat, 8) === 7.85, 'constant noise (no difference between quiet and speech) has no breaths and uses the fallback');
ok(B.breathBefore(env, 5.4) === at && Math.abs(B.breathBefore(env, 5.4, { lead: 0.1 }) - 5.3) < 1e-9, 'the same call gives the same answer, and a 0.1 s lead starts 0.1 s before the words');

console.log(`\n${pass} checks passed`);
