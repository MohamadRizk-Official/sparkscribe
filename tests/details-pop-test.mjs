// The "Details" panel (src/lib/details-pop.js): builds an escaped definition list, toggles on its button,
// and closes on Escape or scroll. window/document are small stand-ins.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const docListeners = new Map();
const body = { children: [], appendChild(el) { el.parent = body; body.children.push(el); } };
const makeEl = () => ({
  attrs: {}, style: {}, className: '', innerHTML: '', offsetWidth: 200, offsetHeight: 100,
  setAttribute(k, v) { this.attrs[k] = String(v); },
  contains(t) { return t === this; },
  remove() { body.children = body.children.filter((c) => c !== this); },
});
const winListeners = new Map();
globalThis.innerWidth = 1000;
globalThis.innerHeight = 800;
globalThis.addEventListener = (t, fn) => winListeners.set(t, fn);
globalThis.document = {
  body,
  createElement: makeEl,
  addEventListener: (t, fn) => docListeners.set(t, fn),
  removeEventListener: (t, fn) => { if (docListeners.get(t) === fn) docListeners.delete(t); },
};
const anchor = () => ({ attrs: {}, focused: 0, setAttribute(k, v) { this.attrs[k] = String(v); }, contains: () => false, focus() { this.focused++; }, getBoundingClientRect: () => ({ left: 50, bottom: 40, top: 10 }) });
const { toggleDetails } = await import('../src/lib/details-pop.js');

const a = anchor();
toggleDetails(a, 'Recording <1>', [['Length', '1:02'], null, ['Language', 'en & fr', 'auto']]);
const el = body.children[0];
ok(body.children.length === 1 && el.className === 'details-pop', 'opening adds one panel to the page');
ok(el.attrs.role === 'dialog' && el.attrs['aria-label'] === 'Recording <1>', 'the panel is a dialog named by the title');
ok(el.innerHTML.includes('Recording &lt;1&gt;') && !el.innerHTML.includes('<1>'), 'the title is HTML-escaped');
ok(el.innerHTML.includes('<dt>Length</dt><dd>1:02</dd>'), 'a row becomes a term and a value');
ok(el.innerHTML.includes('en &amp; fr<span>auto</span>'), 'values are escaped and an optional note follows in a span');
ok((el.innerHTML.match(/<dt>/g) || []).length === 2, 'empty (null) rows are skipped');
ok(a.attrs['aria-expanded'] === 'true', 'the button reports expanded');
ok(el.style.left === '50px' && el.style.top === '48px', 'the panel sits just below the button');

toggleDetails(a, 'x', []);
ok(body.children.length === 0 && a.attrs['aria-expanded'] === 'false', 'pressing the same button again closes it');

toggleDetails(a, 'one', []);
const b = anchor();
toggleDetails(b, 'two', []);
ok(body.children.length === 1 && a.attrs['aria-expanded'] === 'false' && b.attrs['aria-expanded'] === 'true', 'opening from another button replaces the first panel');

docListeners.get('keydown')({ key: 'Enter' });
ok(body.children.length === 1, 'other keys leave the panel open');
docListeners.get('keydown')({ key: 'Escape' });
ok(body.children.length === 0 && b.focused === 1, 'Escape closes the panel and returns focus to the button');
ok(!docListeners.has('keydown'), 'the key listener is removed on close');

toggleDetails(b, 'three', []);
winListeners.get('scroll')();
ok(body.children.length === 0, 'scrolling closes the panel');

console.log(`\n${pass} checks passed`);
