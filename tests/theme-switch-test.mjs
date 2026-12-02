// The Light / Dark switch (src/lib/theme-toggle.js switchTheme): instant when it can't animate, otherwise inside
// a view transition that applies the theme synchronously.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
let reduced = false;
globalThis.matchMedia = (q) => ({ matches: q.includes('reduced-motion') ? reduced : false, addEventListener() {} });
globalThis.window = new EventTarget();
globalThis.innerWidth = 1000;
globalThis.innerHeight = 800;
const classes = new Set();
const html = { dataset: {}, classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, animate: () => ({}) };
globalThis.document = { documentElement: html, visibilityState: 'visible' };
const btn = { getBoundingClientRect: () => ({ left: 100, top: 20, width: 40, height: 40 }) };
const { switchTheme } = await import('../src/lib/theme-toggle.js');
const { getThemePref } = await import('../src/lib/theme.js');

ok(getThemePref() === 'dark', 'the default is dark');

// no View Transitions support: applied at once, nothing animated
switchTheme(btn, 'light');
ok(store.get('sparkscribe.theme') === 'light' && html.dataset.theme === 'light', 'without view transitions the theme changes instantly');
ok(!classes.has('theme-vt'), 'no transition class is left behind');

// asking for the theme already shown still saves the preference
switchTheme(btn, 'light');
ok(getThemePref() === 'light', 'switching to the theme already shown is harmless');

// reduced motion: instant even when transitions exist
let started = 0;
document.startViewTransition = (fn) => { started++; fn(); return { ready: Promise.resolve(), finished: Promise.resolve(), skipTransition() {} }; };
reduced = true;
switchTheme(btn, 'dark');
ok(started === 0 && html.dataset.theme === 'dark', 'reduced motion skips the animation');
reduced = false;

// hidden page: instant
document.visibilityState = 'hidden';
switchTheme(btn, 'light');
ok(started === 0 && html.dataset.theme === 'light', 'a page that is not visible skips the animation');
document.visibilityState = 'visible';

// animated path
switchTheme(btn, 'dark');
ok(started === 1, 'a visible page with motion allowed starts a view transition');
ok(html.dataset.theme === 'dark' && store.get('sparkscribe.theme') === 'dark', 'the theme is applied synchronously inside the transition');
ok(classes.has('theme-vt'), 'the transition class is set while it runs');
await new Promise((r) => setTimeout(r, 20));
ok(!classes.has('theme-vt'), 'the transition class is removed when the transition finishes');

// "system" resolving to the same theme as now: instant (dark device, dark shown)
started = 0;
switchTheme(btn, 'system');
ok(started === 0 && getThemePref() === 'system', 'system that resolves to the shown theme needs no animation');

console.log(`\n${pass} checks passed`);
