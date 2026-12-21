// Practice Quiz answer sounds (src/lib/quiz-sound.js) on a device where audio fails: no audio context can be made, then it can,
// and a note that throws while playing. Web Audio and storage are stand-ins; nothing is played.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
let made = 0;
let failOnCreate = true;
class FakeAudioContext {
  constructor() {
    if (failOnCreate) throw new Error('audio not allowed');
    made++; this.currentTime = 0; this.state = 'running'; this.destination = {};
  }
  resume() {}
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (n) => n }; }
  createOscillator() { return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (n) => n, start() {}, stop() {} }; }
}
globalThis.window = { AudioContext: FakeAudioContext };
const Q = await import(new URL('../src/lib/quiz-sound.js', import.meta.url).href);

ok(Q.primeQuizSound() === null, 'a device that cannot make an audio context gives null, not an error');
Q.playAnswerSound(true);
Q.playAnswerSound(false);
ok(made === 0, 'answers on such a device play nothing and do not throw');

failOnCreate = false;
const ac = Q.primeQuizSound();
ok(ac instanceof FakeAudioContext && made === 1, 'priming tries again later and succeeds once audio is allowed');

// a note that fails while playing is swallowed: the answer still goes through
ac.createOscillator = () => { throw new Error('oscillator failed'); };
let threw = false;
try { Q.playAnswerSound(true); Q.playAnswerSound(false); } catch { threw = true; }
ok(!threw, 'a note that fails while playing never reaches the quiz');

console.log(`${pass} checks passed`);
