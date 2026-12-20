// The sound wave background (mountSoundWave in src/electric/sound-wave.js) with a stand-in WebGL context: it mounts once, gives up quietly without WebGL, draws one still frame with reduced motion, rests when hidden or narrow, and caps the pixel ratio.
// window, document, matchMedia and the canvas are small stand-ins; nothing is drawn for real.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

// ---- stand-ins
const listeners = (o) => { const m = {}; o.addEventListener = (t, f) => { (m[t] ||= []).push(f); }; o.removeEventListener = () => {}; o.fire = (t, e = {}) => (m[t] || []).forEach((f) => f(e)); return o; };
function fakeGl({ link = true } = {}) {
  const calls = { draw: [], uniform1f: [] };
  const gl = new Proxy({}, { get: (_, k) => {
    if (k === 'calls') return calls;
    if (k === 'getProgramParameter') return () => link;
    if (k === 'drawArrays') return (...a) => calls.draw.push(a);
    if (k === 'uniform1f') return (loc, v) => calls.uniform1f.push([loc, v]);
    if (k === 'getUniformLocation') return (_p, name) => name;
    if (typeof k === 'string' && /^[A-Z_0-9]+$/.test(k)) return k;
    return () => ({});
  } });
  return gl;
}
function setup({ gl = fakeGl(), reduced = false, wide = true, hidden = false, dpr = 2 } = {}) {
  let rafCount = 0, pending = null;
  const html = listeners({ dataset: {}, classList: { _s: new Set(), contains(c) { return this._s.has(c); } } });
  const canvas = listeners({ className: '', hidden: false, removed: false, width: 0, height: 0, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getContext() { return gl; }, remove() { this.removed = true; } });
  const kids = [];
  const bg = { querySelector: (sel) => (kids.some((k) => sel === '.' + k.className) ? kids.find((k) => sel === '.' + k.className) : null), appendChild: (c) => kids.push(c), kids };
  const doc = listeners({ hidden, documentElement: html, createElement: () => canvas });
  const win = listeners({ innerWidth: 1200, innerHeight: 800, devicePixelRatio: dpr });
  const mq = (m) => listeners({ matches: /reduced-motion/.test(m) ? reduced : wide });
  Object.assign(globalThis, { document: doc, window: win, matchMedia: mq, requestAnimationFrame: (f) => { pending = f; return ++rafCount; }, cancelAnimationFrame() {}, MutationObserver: class { observe() {} } });
  return { bg, canvas, html, gl, raf: () => rafCount, win, doc, step: (now = 1000) => { const f = pending; pending = null; if (f) f(now); } };
}

const { mountSoundWave } = await import(new URL('../src/electric/sound-wave.js', import.meta.url).href);

// ---- mounts once
let s = setup();
mountSoundWave(s.bg);
ok(s.bg.kids.length === 1 && s.canvas.className === 'bg-wave' && s.canvas.attrs['aria-hidden'] === 'true', 'it adds one canvas, hidden from screen readers');
mountSoundWave(s.bg);
ok(s.bg.kids.length === 1, 'a second call adds nothing');
ok(s.raf() === 1 && s.gl.calls.draw.length === 0, 'it asks for a first animation frame and has not drawn yet');

// ---- no WebGL, or a program that will not link: the canvas goes away and nothing throws
s = setup({ gl: null });
mountSoundWave(s.bg);
ok(s.canvas.removed === true && s.raf() === 0, 'without a WebGL context the canvas is removed and nothing is scheduled');
s = setup({ gl: fakeGl({ link: false }) });
mountSoundWave(s.bg);
ok(s.canvas.removed === true && s.raf() === 0, 'a program that fails to link removes the canvas too');

// ---- with motion allowed: each frame draws two passes and asks for the next one
s = setup();
mountSoundWave(s.bg);
s.step();
ok(s.gl.calls.draw.length === 2 && s.raf() === 2, 'a frame draws twice (halo, then strands) and schedules the next frame');
s.step();
ok(s.gl.calls.draw.length === 4 && s.raf() === 3, 'the loop keeps going while motion is allowed');

// ---- reduced motion: one still frame, drawn with a halo pass and a strand pass over all 33,000 points
s = setup({ reduced: true });
mountSoundWave(s.bg);
s.step();
ok(s.gl.calls.draw.length === 2 && s.raf() === 1, 'with reduced motion one frame is drawn and no second frame is asked for');
ok(s.gl.calls.draw.every((d) => d[0] === 'POINTS' && d[1] === 0 && d[2] === 30 * 1100), 'each pass draws every one of the 33,000 points');
const glow = s.gl.calls.uniform1f.filter(([n]) => n === 'uGlow').map(([, v]) => v);
ok(glow.join() === '1,0', 'the wide halo is drawn first, then the strands');
s.win.fire('sparkscribe:theme');
ok(s.gl.calls.draw.length >= 4, 'a theme switch with reduced motion draws the still frame again');

// ---- resting: a hidden tab or a narrow screen draws nothing and the canvas is hidden when narrow
s = setup({ hidden: true });
mountSoundWave(s.bg);
ok(s.raf() === 0, 'a hidden tab starts no loop');
s.doc.hidden = false;
s.doc.fire('visibilitychange');
ok(s.raf() === 1, 'coming back to the tab starts it');
s = setup({ wide: false });
mountSoundWave(s.bg);
ok(s.raf() === 0 && s.canvas.hidden === true, 'a screen under 900 px wide hides the canvas and starts no loop');
s = setup();
s.html.classList.contains = () => true;
mountSoundWave(s.bg);
ok(s.raf() === 0, 'while the page is marked bg-working (a recording is being transcribed) the wave rests');

// ---- pixel ratio is capped at 1.5
s = setup({ dpr: 3 });
mountSoundWave(s.bg);
ok(s.canvas.width === 1800 && s.canvas.height === 1200, 'a 3x screen is drawn at 1.5x (1200 by 800 becomes 1800 by 1200)');
s = setup({ dpr: 1 });
mountSoundWave(s.bg);
ok(s.canvas.width === 1200, 'a 1x screen is drawn at 1x');

// ---- losing the GL context removes the canvas
s = setup();
mountSoundWave(s.bg);
s.canvas.fire('webglcontextlost');
ok(s.canvas.removed === true, 'when the GPU context is lost the canvas is removed');

console.log(`\n${pass} checks passed`);
