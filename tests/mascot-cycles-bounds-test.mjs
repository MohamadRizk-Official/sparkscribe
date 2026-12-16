// The mascot's looping cycles (CYCLES in src/mascot/motion.js) stay finite and bounded over time, leave REST alone, and mirror correctly per side.
import assert from 'node:assert/strict';
const M = await import(new URL('../src/mascot/motion.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-5) => Math.abs(a - b) < e;
const run = (name, t, prm = {}) => { const o = M.REST.slice(); M.CYCLES[name](t, prm, o); return o; };

const restCopy = M.REST.slice();
const prms = [{}, { phase: 3.7, amt: 1, run: 1 }, { side: 1 }, { side: -1 }, { sleepy: true }, { flail: 1 }, { twist: 0.5 }];
let nonFinite = 0, huge = 0, runs = 0;
for (const name of Object.keys(M.CYCLES)) {
  for (const prm of prms) {
    for (let t = 0; t < 20; t += 0.37) {
      const o = run(name, t, { ...prm });
      runs++;
      for (let j = 0; j < o.length; j++) { if (!Number.isFinite(o[j])) nonFinite++; else if (Math.abs(o[j]) > 4) huge++; }
    }
  }
}
ok(runs > 1000 && nonFinite === 0, `${runs} cycle samples are all finite`);
ok(huge === 0, 'no channel of any cycle leaves +-4 (radians / body units)');
ok(M.REST.every((v, i) => v === restCopy[i]), 'running cycles never modifies the shared REST pose');

// these cycles never move the character across the screen (only clips and the brain do that)
const moving = ['sx', 'sr', 'bx', 'bz'];
for (const name of ['idle', 'think', 'working', 'sad', 'excited', 'sit']) {
  const o = run(name, 1.3);
  ok(moving.every((c) => o[M.K[c]] === 0), `${name} does not shift the character on screen`);
}

// side-aware cycles are mirror images of each other
for (const name of ['fallen', 'perch']) {
  const l = run(name, 0, { side: 1 }), r = run(name, 0, { side: -1 });
  ok(near(r[M.K.aLz], -l[M.K.aRz]) && near(r[M.K.aRz], -l[M.K.aLz]), `${name}: the side -1 pose swaps and flips the shoulders`);
}

// the idle sway is periodic-ish and tiny: it never strays far from rest
let maxDev = 0;
for (let t = 0; t < 30; t += 0.1) { const o = run('idle', t); o.forEach((v, i) => { maxDev = Math.max(maxDev, Math.abs(v - M.REST[i])); }); }
ok(maxDev < 0.08, `idle stays within ${maxDev.toFixed(3)} of rest on every channel`);

// sit: leaning back versus sleepy changes the head pitch and the speaker look
ok(run('sit', 0, {})[M.K.pitch] < 0 && run('sit', 0, { sleepy: true })[M.K.pitch] > 0, 'a sleepy sitter nods forward, an awake one leans back');
ok(run('sit', 0, { sleepy: true })[M.K.eyeW] > 0.5 && run('sit', 0, {})[M.K.eyeW] === 0, 'only a sleepy sitter overrides where the speaker looks');

// hang: the twist is steered by the caller
ok(near(run('hang', 0.5, { twist: 0.4 })[M.K.twist], 0.4) && run('hang', 0.5, {})[M.K.twist] === 0, 'hang uses prm.twist');

console.log(`\n${pass} checks passed`);
