// Clicking "Add related material" (src/lib/related-material.js bindRelatedMaterial) opens a "coming soon" Details panel
// through src/lib/details-pop.js: its title, its four rows, the expanded state of the button, and that a second click
// closes it again. document is a small stand-in; nothing is uploaded.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const appended = [];
let removed = 0;
const docListeners = {};
globalThis.innerWidth = 1000; globalThis.innerHeight = 800;
globalThis.document = {
  body: { appendChild: (el) => appended.push(el) },
  createElement: () => ({ style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, contains: () => false, remove() { removed++; }, offsetWidth: 200, offsetHeight: 100 }),
  addEventListener: (t, fn) => { docListeners[t] = fn; },
  removeEventListener: (t) => { delete docListeners[t]; },
};
globalThis.addEventListener = () => {};
const { bindRelatedMaterial } = await import('../src/lib/related-material.js');

const attrs = { 'aria-expanded': 'false' };
const button = {
  handlers: {},
  addEventListener(t, fn) { this.handlers[t] = fn; },
  setAttribute(k, v) { attrs[k] = v; },
  contains: () => false,
  getBoundingClientRect: () => ({ left: 50, top: 300, bottom: 340 }),
  focus() {},
};
bindRelatedMaterial({ querySelectorAll: () => [button] });

button.handlers.click();
ok(appended.length === 1, 'a click adds one panel to the page');
const panel = appended[0];
ok(panel.className === 'details-pop' && panel.attrs.role === 'dialog', 'the panel is a dialog');
ok(panel.attrs['aria-label'] === 'Slides and PDFs · coming soon', 'its label says slides and PDFs are coming soon');
ok(attrs['aria-expanded'] === 'true', 'the button is marked expanded while the panel is open');
for (const label of ['Add', 'Then', 'Sources', 'Privacy']) ok(panel.innerHTML.includes(`<dt>${label}</dt>`), `the panel has a "${label}" row`);
ok(panel.innerHTML.includes('Read on your device, like your audio'), 'the privacy row says documents are read on the device');
ok(panel.style.left === '50px' && panel.style.top === '348px', 'the panel sits just under the button');
ok(typeof docListeners.keydown === 'function', 'a key listener is added so Escape can close the panel');

button.handlers.click();
ok(removed === 1 && attrs['aria-expanded'] === 'false', 'a second click on the same button closes the panel and collapses the button');
ok(!docListeners.keydown, 'the key listener is removed when the panel closes');
console.log(`${pass} checks passed`);
