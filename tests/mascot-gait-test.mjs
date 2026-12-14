// The mascot's walking and running cycle (src/mascot/motion.js, CYCLES.gait): standing still is just the idle sway, the legs swing in
// opposite directions and only the foot that is passing forward lifts, the arms swing against the legs, running strides are longer than
// walking strides, and the pose repeats exactly every full turn of the phase (so the feet do not slip when the loop wraps).
import assert from 'node:assert/strict';
const { CYCLES, K, REST } = await import(new URL('../src/mascot/motion.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-5) => Math.abs(a - b) < e;
const pose = (cycle, t, prm) => { const o = REST.slice(); CYCLES[cycle](t, prm, o); return o; };
const gait = (phase, amt = 1, run = 0, t = 0) => pose('gait', t, { phase, amt, run });
const same = (a, b) => a.every((v, i) => near(v, b[i]));

// ---- standing
const idle = pose('idle', 2.5, {});
ok(same(pose('gait', 2.5, {}), idle), 'with no stride amount given, the mascot just idles');
ok(same(gait(1.3, 0, 1, 2.5), idle) && same(gait(1.3, 0.0005, 1, 2.5), idle), 'a stride amount of (almost) zero is the idle sway, even at a run and any phase');
ok(!same(gait(1.3, 1, 0, 2.5), idle), 'a full stride is not');

// ---- legs and feet
const idle0 = pose('idle', 0, {});
for (const phase of [0.4, 1.1, 2.0, 2.9, 4.4, 5.5]) {
  const p = gait(phase);
  ok(near(p[K.lLx], -p[K.lRx]) && Math.abs(p[K.lLx]) > 0.01, `phase ${phase}: the legs swing in opposite directions`);
  ok(p[K.fLy] >= 0 && p[K.fRy] >= 0 && (p[K.fLy] === 0 || p[K.fRy] === 0), `phase ${phase}: at most one foot is lifted, and never below the ground`);
  const dArmL = p[K.aLx] - idle0[K.aLx], dArmR = p[K.aRx] - idle0[K.aRx]; // what the stride adds to the idle sway
  ok(near(dArmL + dArmR, 0) && dArmL * p[K.lLx] < 0, `phase ${phase}: each arm swings against the leg on its own side`);
}
ok(near(gait(0)[K.lLx], 0) && near(gait(Math.PI)[K.lLx], 0), 'the legs pass each other at phase 0 and π');
ok(gait(0)[K.fLy] > 0 && gait(0)[K.fRy] === 0 && gait(Math.PI)[K.fRy] > 0 && gait(Math.PI)[K.fLy] === 0, 'the left foot lifts on the first half of the cycle and the right on the second');

// ---- stride length grows with the amount and with running
const swing = (amt, run) => gait(Math.PI / 2, amt, run)[K.lRx];
ok(near(swing(1, 0), 0.55) && near(swing(1, 1), 0.95), 'a full walking stride swings the leg 0.55 rad, a full run 0.95 rad');
ok(near(swing(0.5, 0), 0.275), 'half a stride swings half as far');
ok(swing(1, 0.5) > swing(1, 0) && swing(1, 0.5) < swing(1, 1), 'in between, the stride is in between');
ok(gait(0.3, 1, 1)[K.pitch] > gait(0.3, 1, 0)[K.pitch], 'a run leans further forward than a walk');
ok(gait(0, 1, 1)[K.aLz] < gait(0, 1, 0)[K.aLz] && gait(0, 1, 1)[K.aRz] > gait(0, 1, 0)[K.aRz], 'a run holds the arms in closer to the body');

// ---- the loop
for (const run of [0, 0.5, 1]) ok(same(gait(1.7, 1, run), gait(1.7 + 2 * Math.PI, 1, run)), `one full turn of the phase is the same pose (run ${run})`);
for (const phase of [0, 1, 2.5, 4]) ok(gait(phase).every(Number.isFinite), `phase ${phase}: every channel is a finite number`);
ok(gait(2, 1, 0, 0)[K.lLx] === gait(2, 1, 0, 7)[K.lLx], 'the legs depend on the phase, not on the clock');

console.log(`\n${pass} checks passed`);
