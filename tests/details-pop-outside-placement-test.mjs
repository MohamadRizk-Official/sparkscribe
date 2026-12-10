// The "Details" panel (src/lib/details-pop.js): closing on a click outside it, and where it is placed near the edges
// of the window. The first test, tests/details-pop-test.mjs, covers building, toggling, Escape and scrolling.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const tick = () => new Promise((r) => setTimeout(r, 5));

const docListeners = new Map(), captured = new Map();
const body = { children: [], appendChild(el) { body.children.push(el); } };
const makeEl = () => ({
  attrs: {}, style: {}, className: '', innerHTML: '', offsetWidth: 200, offsetHeight: 100,
  setAttribute(k, v) { this.attrs[k] = String(v); },
  contains(t) { return t === this; },
  remove() { body.children = body.children.filter((c) => c !== this); },
});
globalThis.innerWidth = 1000;
globalThis.innerHeight = 800;
globalThis.addEventListener = () => {};
globalThis.document = {
  body,
  createElement: makeEl,
  addEventListener: (t, fn, capture) => { (capture ? captured : docListeners).set(t, fn); },
  removeEventListener: (t, fn) => { if (docListeners.get(t) === fn) docListeners.delete(t); if (captured.get(t) === fn) captured.delete(t); },
};
const anchor = (rect) => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, contains(t) { return t === this.self; }, focus() {}, getBoundingClientRect: () => rect });
const { toggleDetails } = await import('../src/lib/details-pop.js');

// ---- click outside
const a = anchor({ left: 50, bottom: 40, top: 10 });
a.self = a;
toggleDetails(a, 'Details', [['Length', '1:02']]);
const panel = body.children[0];
ok(!captured.has('pointerdown'), 'the outside-click listener is not added until the next tick, so the click that opened the panel does not close it');
await tick();
ok(captured.has('pointerdown'), 'it is added on the next tick, in the capture phase');
captured.get('pointerdown')({ target: panel });
ok(body.children.length === 1, 'a click inside the panel leaves it open');
captured.get('pointerdown')({ target: a });
ok(body.children.length === 1, 'a click on its own button is left to the button (which toggles)');
captured.get('pointerdown')({ target: {} });
ok(body.children.length === 0 && a.attrs['aria-expanded'] === 'false', 'a click anywhere else closes it');
ok(!captured.has('pointerdown') && !docListeners.has('keydown'), 'both listeners are removed when it closes');

// ---- placement
const place = (rect) => { const b = anchor(rect); b.self = b; toggleDetails(b, 'x', []); const el = body.children.at(-1); const s = { left: el.style.left, top: el.style.top }; toggleDetails(b, 'x', []); return s; };
ok(place({ left: 2, bottom: 40, top: 10 }).left === '12px', 'a button at the left edge: the panel keeps a 12 px margin');
ok(place({ left: 950, bottom: 40, top: 10 }).left === '788px', 'a button at the right edge: the panel is pulled back inside (1000 − 200 − 12)');
ok(place({ left: 300, bottom: 40, top: 10 }).top === '48px', 'normally the panel opens 8 px below the button');
ok(place({ left: 300, bottom: 760, top: 730 }).top === '622px', 'near the bottom of the window it opens above the button instead (730 − 100 − 8)');
ok(place({ left: 300, bottom: 770, top: 20 }).top === '12px', 'with no room above either, it stays 12 px from the top');
await tick();
console.log(`\n${pass} checks passed`);
