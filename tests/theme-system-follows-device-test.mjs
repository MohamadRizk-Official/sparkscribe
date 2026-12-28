// theme (src/lib/theme.js): "System" follows the device's light/dark setting live, and another tab's change is picked up.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
// a device that starts in light mode and can switch while the page is open
const query = { matches: true, listener: null, addEventListener(type, fn) { if (type === 'change') this.listener = fn; } };
globalThis.matchMedia = (q) => { assert.ok(q === '(prefers-color-scheme: light)', 'the theme asks only about light mode'); return query; };
globalThis.window = new EventTarget();
const html = { dataset: {} };
globalThis.document = { documentElement: html };
const events = [];
window.addEventListener('sparkscribe:theme', (e) => events.push(e.detail));
const { resolvedTheme, applyTheme, getThemePref } = await import('../src/lib/theme.js');

ok(typeof query.listener === 'function', 'the page listens for the device changing');
ok(resolvedTheme('system') === 'light', 'System is light while the device is light');
ok(resolvedTheme('dark') === 'dark' && resolvedTheme('light') === 'light', 'an explicit choice ignores the device');

store.set('sparkscribe.theme', 'system');
applyTheme();
ok(html.dataset.theme === 'light' && html.dataset.themePref === 'system', 'applying System on a light device shows light and records the choice as system');
ok(events.join() === 'light', 'the change of theme is announced once');

query.matches = false;
query.listener();
ok(html.dataset.theme === 'dark' && html.dataset.themePref === 'system', 'when the device goes dark the page follows');
ok(events.join() === 'light,dark', 'and announces the new theme');

query.listener();
ok(events.length === 2, 'a device event that changes nothing announces nothing');

store.set('sparkscribe.theme', 'light');
query.matches = true;
query.listener();
ok(html.dataset.theme === 'dark', 'with an explicit choice saved, a device change is ignored');

const storage = new Event('storage'); storage.key = 'sparkscribe.theme';
window.dispatchEvent(storage);
ok(html.dataset.theme === 'light' && html.dataset.themePref === 'light', "another tab saving a choice is applied here");
const other = new Event('storage'); other.key = 'something.else'; store.set('sparkscribe.theme', 'dark');
window.dispatchEvent(other);
ok(html.dataset.theme === 'light', 'storage changes to other keys are ignored');
ok(getThemePref() === 'dark', 'the saved choice itself is still readable');

console.log(`\n${pass} checks passed`);
