// The ambient page background (mountAmbient in src/electric/chrome.js): it creates one decorative .bg layer with two glows and a noise layer, reuses an existing one, and draws no circuit.
// document and body are small stand-ins; the sound wave module is loaded for real but finds no WebGL here and quietly does nothing.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const prepended = [];
let existing = null;
const made = [];
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.document = {
  documentElement: { dataset: {}, classList: { contains: () => false } },
  hidden: false,
  addEventListener() {},
  body: { prepend: (el) => prepended.push(el) },
  querySelector: (sel) => (sel === 'body > .bg' ? existing : null),
  createElement: (tag) => {
    const el = { tag, className: '', attrs: {}, innerHTML: '', setAttribute(k, v) { this.attrs[k] = v; }, querySelector: () => null, appendChild(c) { (this.kids ||= []).push(c); }, hidden: false, addEventListener() {}, getContext: () => null, remove() { this.removed = true; } };
    made.push(el);
    return el;
  },
  createElementNS: () => { throw new Error('the circuit must not be drawn'); },
};
globalThis.window = { addEventListener() {}, innerWidth: 1200, innerHeight: 800 };
globalThis.addEventListener = () => {};

const { mountAmbient } = await import(new URL('../src/electric/chrome.js', import.meta.url).href);

mountAmbient();
ok(prepended.length === 1, 'with no background yet, one is added at the very start of the body');
const bg = prepended[0];
ok(bg.tag === 'div' && bg.className === 'bg', 'it is a div with the class "bg"');
ok(bg.attrs['aria-hidden'] === 'true', 'it is hidden from screen readers: it is decoration');
ok(/bg-glow bg-glow-a/.test(bg.innerHTML) && /bg-glow bg-glow-b/.test(bg.innerHTML), 'it holds two light sources');
ok(/bg-noise/.test(bg.innerHTML), 'it holds the noise layer');
ok((bg.innerHTML.match(/<div/g) || []).length === 3, 'and nothing else: two glows and the noise');

// ---- an existing background is reused, not doubled
existing = { querySelector: () => null, appendChild() {} };
mountAmbient();
ok(prepended.length === 1, 'when a background already exists a second one is not added');

// ---- the sound wave is loaded afterwards; with no WebGL it removes its canvas again and leaves the page alone
await new Promise((r) => setTimeout(r, 300));
const canvases = made.filter((m) => m.tag === 'canvas');
ok(canvases.length === 2 && canvases.every((cv) => cv.className === 'bg-wave'), 'each call asks the sound wave for its canvas (the wave itself ignores a second one when a .bg-wave exists)');
ok(canvases.every((cv) => cv.removed === true), 'with no WebGL each canvas was removed again');
// (the circuit of SVG traces is parked behind NO_CIRCUIT: createElementNS above throws if it is ever drawn, and nothing threw)

console.log(`\n${pass} checks passed`);
