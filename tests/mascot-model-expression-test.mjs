// The mascot's expression controls (buildMascot().expr in src/mascot/model.js): base moods, timed flashes, pulses, the surprise and the eye.
import assert from 'node:assert/strict';
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const { buildMascot } = await import(new URL('../src/mascot/model.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const m = buildMascot();
const sp = m.speaker.children;
const torus = (r, tube) => sp.filter((o) => o.geometry?.type === 'TorusGeometry' && Math.abs(o.geometry.parameters.radius - r) < 1e-9 && Math.abs(o.geometry.parameters.tube - tube) < 1e-9);
const ring = torus(0.47, 0.024)[0], pulses = torus(0.5, 0.022);
const halo = sp.find((o) => o.geometry?.type === 'PlaneGeometry' && o.geometry.parameters.width === 1.9);
const arc = torus(0.4, 0.02)[0];
const settle = (s = 2) => { for (let t = 0; t < s; t += 0.016) m.update(0.016); };
ok(ring && halo && arc && pulses.length === 3, 'found the speaker ring, halo, processing arc and three pulse rings');

settle();
ok(m.expr.base === 'idle' && arc.material.opacity < 0.05, 'idle: the processing arc is dark');

// base moods
m.expr.setBase('processing'); settle();
ok(m.expr.base === 'processing' && arc.material.opacity > 0.5, 'processing: the arc of light is lit');
m.expr.setBase('nonsense');
ok(m.expr.base === 'processing', 'an unknown mood is ignored');
m.expr.setBase('idle'); settle();
ok(arc.material.opacity < 0.05, 'going back to idle fades the arc again');

// the mood changes how bright the ring is
m.expr.setBase('tired'); settle();
const tired = ring.material.color.r;
m.expr.setBase('success'); settle();
const bright = ring.material.color.r;
ok(bright > tired * 1.5, `a success mood glows much brighter than a tired one (${bright.toFixed(2)} vs ${tired.toFixed(2)})`);
m.expr.setBase('error'); settle();
ok(ring.material.color.g < ring.material.color.r, 'an error tints the ring away from white (less green)');
m.expr.setBase('idle'); settle();

// flash: a temporary mood that expires
const idleHalo = halo.material.opacity;
m.expr.flash('excited', 300); m.update(0.2);
const during = halo.material.opacity;
settle(2);
ok(during > idleHalo && Math.abs(halo.material.opacity - idleHalo) < 0.15, 'flash("excited") brightens the halo, then it settles back after the time is up');
m.expr.flash('nope', 500);
ok(m.expr.base === 'idle', 'flashing an unknown mood does nothing');

// pulses
ok(pulses.every((p) => !p.visible), 'no pulse rings show at first');
m.expr.pulse(2); m.update(0.3);
ok(pulses.filter((p) => p.visible).length === 2, 'pulse(2) starts two rings');
m.update(0.6);
ok(pulses[0].scale.x > 1.5, 'a pulse ring grows outward as it fades');
settle(1.5);
ok(pulses.every((p) => !p.visible), 'all pulse rings hide when finished');

// the surprise squeezes then opens the iris, then returns to normal size
const dome = m.eye.children.find((o) => o.geometry?.type === 'SphereGeometry' && o.geometry.parameters.radius === 0.19);
m.expr.surprise(); m.update(0.12);
const squeezed = dome.scale.x;
m.update(0.3);
ok(squeezed < 0.7 && dome.scale.x > 1, `surprise: the iris contracts (${squeezed.toFixed(2)}) and then opens wide (${dome.scale.x.toFixed(2)})`);
settle(1);
ok(Math.abs(dome.scale.x - 1) < 1e-6, 'and returns to its normal size afterwards');

// the eye is kept inside the speaker
m.expr.setEye(0.5, 0);
ok(Math.abs(m.eye.position.x - 0.06) < 1e-9 && m.eye.position.y === 0, 'setEye(0.5, 0) moves the eye half of its range sideways');
m.expr.setEye(5, 5);
ok(Math.hypot(m.eye.position.x, m.eye.position.y) <= 0.12 + 1e-9, 'a look direction past the edge is clamped to the speaker edge');

m.dispose();
console.log(`\n${pass} checks passed`);
