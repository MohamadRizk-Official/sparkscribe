// mountThemeToggle (src/lib/theme-toggle.js) with no account slot: the button is added at the end of the page's own
// top-bar row (.topbar-right), and a second call finds it there and adds nothing.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.window = new EventTarget();
globalThis.getComputedStyle = () => ({ backgroundColor: 'rgb(246, 247, 251)' });
const bar = { kids: [{ className: 'other' }], querySelector: (s) => bar.kids.find((k) => s === '.theme-btn' && k.className === 'theme-btn') || null,
  insertBefore() { throw new Error('there is no slot to insert before'); }, appendChild(el) { bar.kids.push(el); } };
globalThis.document = {
  documentElement: { dataset: {}, classList: { add() {}, remove() {} } },
  body: {},
  createElement: () => ({ className: '', attrs: {}, innerHTML: '', title: '', setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {} }),
  querySelector: (s) => (s === '.topbar-right' ? bar : null),
};
const { mountThemeToggle } = await import('../src/lib/theme-toggle.js');

const btn = mountThemeToggle(undefined);
ok(btn && btn.className === 'theme-btn', 'with no anchor the button is created for the .topbar-right row');
ok(bar.kids.length === 2 && bar.kids[1] === btn, 'it is appended after what the row already holds');
ok(btn.attrs['aria-label'] === 'Switch to light mode', 'it is painted for the current (dark) theme');
ok(mountThemeToggle(null) === null && bar.kids.length === 2, 'mounting again finds the button and adds nothing');

console.log(`\n${pass} checks passed`);
