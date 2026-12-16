// Where the mascot clips (CLIPS in src/mascot/motion.js) start and end: at rest, a full twist for snap-end clips, and a clean hand-back.
import assert from 'node:assert/strict';
const M = await import(new URL('../src/mascot/motion.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-5) => Math.abs(a - b) < e;
const dev = (p, skip = []) => Math.max(...[...p].map((x, i) => (skip.includes(i) ? 0 : Math.abs(x - M.REST[i]))));

const plain = ['hop', 'wave', 'stepBack', 'shake', 'cheer', 'dance', 'nod', 'wobble', 'stretch', 'footTap', 'lookAround', 'catch', 'gemTouch', 'tilt', 'armUp'];
ok(plain.every((n) => M.CLIPS[n] && !M.CLIPS[n].snapEnd), 'the everyday clips exist and fade out normally');
ok(plain.every((n) => dev(M.CLIPS[n].keys[0].p) < 1e-6), 'they all start from the rest pose, so they blend in without a jump');
ok(plain.every((n) => dev(M.CLIPS[n].keys.at(-1).p) < 1e-6), 'and they all end back at the rest pose');

// the clips that start or end elsewhere do so on purpose
ok(dev(M.CLIPS.land.keys[0].p) > 0.2 && dev(M.CLIPS.land.keys.at(-1).p) < 1e-6, 'land starts crouched (a landing) and ends at rest');
ok(dev(M.CLIPS.pressUp.keys[0].p) > 0.5 && dev(M.CLIPS.pressUp.keys.at(-1).p) < 1e-6, 'pressUp starts from a pushed-up pose and ends at rest');
ok(dev(M.CLIPS.intro.keys[0].p) > 0.5, 'the intro starts from a non-rest pose');

// the spinning clips turn the character once about its vertical axis and snap to rest there
for (const n of ['spin', 'celebrate']) {
  const c = M.CLIPS[n];
  ok(c.snapEnd === true && near(c.keys.at(-1).p[M.K.twist], Math.PI * 2), `${n}: ends one full twist (2 pi), flagged snapEnd`);
  ok(dev(c.keys.at(-1).p, [M.K.twist]) < 1e-6, `${n}: every other channel is back at rest at the end, so snapping the twist back to 0 is invisible`);
}

// the animator: a finished clip leaves exactly the base pose behind
const an = new M.Animator();
let done = false;
an.play(M.CLIPS.hop).then((v) => { done = v; });
for (let i = 0; i < 120; i++) an.update(0.016);
const base = M.REST.slice(); M.CYCLES.idle(an.base.t, {}, base);
await Promise.resolve();
ok(done === true && an.clip === null, 'after the clip and its fade-out the animator has dropped it');
ok(an.out.every((v, i) => near(v, base[i])), 'and the output is exactly the base cycle again');

// a snap-end clip drops the instant it ends (no fade-out)
const an2 = new M.Animator();
an2.play(M.CLIPS.spin);
for (let t = 0; t < 1; t += 0.016) an2.update(0.016);
ok(an2.clip === null, 'a snap-end clip is gone right after its last key');

console.log(`\n${pass} checks passed`);
