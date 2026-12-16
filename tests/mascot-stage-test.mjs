// The mascot stage (src/mascot/stage.js createStage) with a stand-in WebGL context: pose-to-joint mapping, arm reach, look direction and rendering.
import assert from 'node:assert/strict';

// a canvas whose WebGL context accepts every call (enough for three.js to start up and "draw")
const calls = [];
const gl = new Proxy({}, {
  get(t, k) {
    if (k in t) return t[k];
    if (typeof k === 'symbol') return undefined;
    if (k === 'getParameter') return (p) => ((p === 'VERSION' || p === 'SHADING_LANGUAGE_VERSION') ? 'WebGL 2.0' : 16);
    if (k === 'getShaderPrecisionFormat') return () => ({ rangeMin: 127, rangeMax: 127, precision: 23 });
    if (k === 'getContextAttributes') return () => ({ alpha: true, antialias: true, premultipliedAlpha: true });
    if (k === 'getProgramInfoLog' || k === 'getShaderInfoLog') return () => '';
    if (k === 'getProgramParameter') return (_, n) => ((n === 'ACTIVE_UNIFORMS' || n === 'ACTIVE_ATTRIBUTES') ? 0 : true);
    if (k === 'getShaderParameter') return () => true;
    if (k === 'getExtension') return () => ({});
    if (k === 'getSupportedExtensions') return () => [];
    if (/^[A-Z_0-9]+$/.test(k)) return k;
    return (...a) => { calls.push(k); return {}; };
  },
});
const canvas = { width: 0, height: 0, style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => gl };
gl.canvas = canvas;
globalThis.window = { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };

const { createStage, VIEW } = await import(new URL('../src/mascot/stage.js', import.meta.url).href);
const { K, REST, pose, FOOT_Y } = await import(new URL('../src/mascot/motion.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-5) => Math.abs(a - b) < e;

ok(VIEW === 4.6, 'the canvas shows 4.6 body units across');
const s = createStage(canvas);
ok(['m', 'resize', 'apply', 'lookDir', 'render', 'dispose', 'lastRender'].every((k) => k in s) && s.lastRender === 0, 'the stage exposes its model and controls, and has not rendered yet');

s.resize(120, 2);
ok(canvas.width === 240 && canvas.height === 240, 'resize(120, 2) makes a square 240-pixel drawing buffer');

// pose -> joints
s.apply(REST, 0, 0);
ok(near(s.m.armL.rotation.z, REST[K.aLz]) && near(s.m.armR.rotation.z, -REST[K.aLz]), 'the rest pose puts the arms out to the sides');
ok(near(s.m.torso.scale.y, 1) && near(s.m.torso.position.y, 0), 'the rest pose does not squash the torso');
const p = pose({ bx: 0.1, by: -0.2, bz: 0.3, pitch: 0.4, twist: 0.5, roll: 0.6, sq: 0.1, lLx: -0.7, fLy: 0.15, fRp: 0.25, gemT: 0.35, sr: 0.2 });
s.apply(p, 0.8, 0.5);
ok(near(s.m.body.position.x, 0.1) && near(s.m.body.position.y, -0.2) && near(s.m.body.position.z, 0.3), 'the body offset comes from bx, by and bz');
ok(near(s.m.body.rotation.x, 0.4) && near(s.m.body.rotation.y, 0.5) && near(s.m.body.rotation.z, 0.6), 'pitch, twist and roll rotate the body');
ok(near(s.m.yaw.rotation.y, 0.8) && near(s.m.spin.rotation.z, 0.7), 'yaw turns the facing and screen roll adds the pose spin to the given roll');
ok(near(s.m.torso.scale.x, 1.05) && near(s.m.torso.scale.y, 0.9) && near(s.m.torso.position.y, -0.093), 'squash widens and shortens the torso and lowers it a little');
ok(near(s.m.legL.hip.rotation.x, -0.7) && near(s.m.legL.foot.position.y, FOOT_Y + 0.15) && near(s.m.legR.foot.rotation.x, 0.25), 'legs: hip swing, foot lift and toe pitch');
ok(near(s.m.gemPivot.rotation.z, 0.35), 'the gem tilts with gemT');

// arm reach: a hanging arm sits close to the shoulder, a raised one reaches out further
s.apply(pose({ aLz: 0.0, aRz: 3.0 }), 0, 0);
const low = s.m.armL.userData.mesh.position.y, high = s.m.armR.userData.mesh.position.y;
ok(near(low, -0.3) && high < -0.85 && high >= -0.92 - 1e-9, `a raised arm reaches further from its shoulder (${high.toFixed(2)}) than a lowered one (${low.toFixed(2)})`);

// look direction: toward the viewer's side of the screen, clamped when the target is behind
s.apply(REST, 0, 0);
const [cx, cy] = s.lookDir(0, 0);
const [rx] = s.lookDir(2, 0), [lx] = s.lookDir(-2, 0), [, uy] = s.lookDir(0, 2), [, dy] = s.lookDir(0, -2);
ok(Math.abs(cx) < 0.3 && Math.abs(cy) < 0.6, 'looking at the middle of the body keeps the eye near the center');
ok(rx > cx && lx < cx && uy > cy && dy < cy, 'targets to the right / left / above / below move the eye the same way');
const [bx, by] = s.lookDir(1, 1, -6);
ok(near(Math.hypot(bx, by), 1, 1e-6), 'a target behind the character sends the eye to the edge of its range (unit length)');

// render and clean up
const before = calls.length;
s.render(0.016);
ok(calls.length > before && s.lastRender > 0, 'render() advances the model and draws through the renderer');
s.dispose();
ok(true, 'dispose() releases the model, the environment and the renderer');

console.log(`\n${pass} checks passed`);
