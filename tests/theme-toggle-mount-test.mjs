// mountThemeToggle (src/lib/theme-toggle.js): the top-bar button, its label, its place in the bar, and repainting.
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
const meta = { content: '' };
const mkBar = () => {
  const bar = { kids: [], querySelector: (s) => bar.kids.find((k) => s === '.theme-btn' && k.className === 'theme-btn') || null,
    insertBefore(el, ref) { bar.kids.splice(bar.kids.indexOf(ref), 0, el); }, appendChild(el) { bar.kids.push(el); } };
  return bar;
};
const makeBtn = () => ({ className: '', attrs: {}, innerHTML: '', title: '', listeners: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { this.listeners[t] = f; } });
globalThis.document = {
  documentElement: { dataset: {}, classList: { add() {}, remove() {} } },
  body: {},
  createElement: makeBtn,
  querySelector: (s) => (s === 'meta[name="theme-color"]' ? meta : null),
};
const { mountThemeToggle } = await import('../src/lib/theme-toggle.js');
const { applyTheme } = await import('../src/lib/theme.js');

// dark by default: the button offers light mode
const bar = mkBar();
const slot = { parentElement: bar };
bar.kids.push(slot);
const btn = mountThemeToggle(slot);
ok(btn && btn.className === 'theme-btn' && btn.type === 'button', 'a plain button with the theme-btn class is created');
ok(bar.kids[0] === btn && bar.kids[1] === slot, 'the button goes just before the account slot');
ok(btn.attrs['aria-label'] === 'Switch to light mode' && btn.title === 'Switch to light mode', 'in dark mode it offers "Switch to light mode"');
ok(btn.innerHTML.includes('<circle'), 'in dark mode it shows the sun');
ok(meta.content === '#04050d', 'the browser colour follows the dark theme');

// the page theme changing repaints the button
store.set('sparkscribe.theme', 'light');
applyTheme('light');
ok(btn.attrs['aria-label'] === 'Switch to dark mode', 'after the theme becomes light it offers "Switch to dark mode"');
ok(btn.innerHTML.includes('<path') && !btn.innerHTML.includes('<circle'), 'in light mode it shows the moon');
ok(meta.content === 'rgb(246, 247, 251)', 'the browser colour follows the page background in light mode');

// mounting twice does not add a second button
ok(mountThemeToggle(slot) === null && bar.kids.length === 2, 'a bar that already has the button is left alone');

// no anchor and no top bar: nothing to mount into
globalThis.document.querySelector = () => null;
ok(mountThemeToggle(null) === null, 'no anchor and no top bar mounts nothing');

// anchor whose parent differs from the bar: appended
const bar2 = mkBar();
const other = { parentElement: bar2 };
const b2 = mountThemeToggle(other);
ok(bar2.kids.includes(b2), 'the button lands in the anchor\'s own bar');

console.log(`\n${pass} checks passed`);
