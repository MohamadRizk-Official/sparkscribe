// The Thunder upgrade dialog (src/electric/thunder.js openThunderDialog): the text of each feature, the plan sentence, the link to Pricing that
// keeps the page the student came from, and the Not now button. <dialog> and document are small stand-ins.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const body = { children: [], appendChild(el) { body.children.push(el); } };
globalThis.setTimeout = () => 0;
globalThis.location = { pathname: '/library', search: '?folder=3' };
const dialogs = [];
globalThis.document = { body, createElement: () => {
  const parts = {};
  const el = { open: false, listeners: {}, parts, addEventListener(t, fn) { this.listeners[t] = fn; }, showModal() { this.open = true; }, close() { this.open = false; }, remove() {},
    querySelector(sel) { return parts[sel] ||= { listeners: {}, focused: 0, addEventListener(t, fn) { this.listeners[t] = fn; }, focus() { this.focused++; } }; } };
  dialogs.push(el);
  return el;
} };
const { openThunderDialog } = await import('../src/electric/thunder.js');

const a = openThunderDialog({ feature: 'ask', back: '/ask' });
ok(a === dialogs[0] && a.open, 'the dialog is returned, added to the page and opened');
ok(a.className === 'confirm sheet thunder-dlg', 'it uses the shared dialog classes plus thunder-dlg');
ok(a.innerHTML.includes('Connect the dots across your lectures') && a.innerHTML.includes('Which ideas came up in all three biology lectures?'), 'the Ask copy and its example question are shown');
ok(a.innerHTML.includes('class="thunder-mark"') && a.innerHTML.includes('Explore Thunder'), 'the Thunder mark and the Explore Thunder button are shown');
ok(a.innerHTML.includes('href="/pricing?highlight=thunder&next=%2Fask"'), 'the button leads to Pricing with Thunder highlighted and the return address encoded');
ok(a.innerHTML.includes('Available with Thunder.') && !a.innerHTML.includes('You’re on'), 'with no plan name the plan sentence just says Thunder');
ok(a.parts['.th-cta'].focused === 1, 'the Explore Thunder button gets the focus');

const g = openThunderDialog({ feature: 'guide', back: '/across', planName: 'Spark' });
ok(g.innerHTML.includes('Three lectures. One study guide.'), 'the study guide feature has its own copy');
ok(g.innerHTML.includes('Available with Thunder. You’re on Spark.'), 'a plan name is named in the plan sentence');
ok(g.innerHTML.includes('Everything you’ve saved stays on every plan.'), 'it says saved work stays on every plan');

const u = openThunderDialog({ feature: 'nothing-like-this', back: '' });
ok(u.innerHTML.includes('Connect the dots across your lectures'), 'an unknown feature falls back to the Ask copy');
ok(u.innerHTML.includes('href="/pricing?highlight=thunder"'), 'an empty return address leaves it out of the link');

const d = openThunderDialog();
ok(d.innerHTML.includes('next=%2Flibrary%3Ffolder%3D3'), 'by default it returns to the page the student is on, with its query');

const before = a.open;
a.parts['[data-act=cancel]'].listeners.click();
ok(before && !a.open, 'Not now closes the dialog');

console.log(`\n${pass} checks passed`);
