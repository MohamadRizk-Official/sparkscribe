// promptDialog (src/library/dialogs.js): resolves the trimmed text on submit, null when cancelled; an optional submit
// hook can reject, which shows the message and keeps the dialog open. <dialog> and document are small stand-ins.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const body = { children: [], appendChild(el) { body.children.push(el); } };
globalThis.setTimeout = () => 0;
globalThis.document = { body, createElement: () => {
  const parts = {};
  return {
    open: false, listeners: {}, parts,
    addEventListener(t, fn) { this.listeners[t] = fn; },
    showModal() { this.open = true; }, close() { this.open = false; }, remove() {},
    querySelector(sel) { return parts[sel] ||= { listeners: {}, value: '', hidden: true, disabled: false, textContent: '', selected: 0, select() { this.selected++; }, addEventListener(t, fn) { this.listeners[t] = fn; } }; },
  };
} };
const { promptDialog } = await import('../src/library/dialogs.js');
const last = () => body.children[body.children.length - 1];
const send = async (d) => { let prevented = 0; await d.parts['form'].listeners.submit({ preventDefault() { prevented++; } }); return prevented; };

const p1 = promptDialog({ title: 'Rename <x>', label: 'Name "a"', value: 'Old & new', confirmLabel: 'Rename', maxLength: 40, placeholder: 'e.g. <b>' });
const d1 = last();
ok(d1.innerHTML.includes('Rename &lt;x&gt;') && d1.innerHTML.includes('value="Old &amp; new"'), 'title and starting value are escaped');
ok(d1.innerHTML.includes('maxlength="40"') && d1.innerHTML.includes('>Rename</button>') && d1.innerHTML.includes('placeholder="e.g. &lt;b&gt;"'), 'maxLength, confirm label and placeholder are used');
ok(d1.parts.input.selected === 1, 'the current text is selected so typing replaces it');
d1.parts.input.value = '   ';
ok(await send(d1) === 1 && d1.open, 'a blank answer is ignored: nothing resolves and the dialog stays open');
d1.parts.input.value = '  New name  ';
await send(d1);
ok(await p1 === 'New name' && !d1.open, 'a valid answer resolves trimmed and closes the dialog');

const p2 = promptDialog({ title: 't', label: 'l' });
const d2 = last();
ok(d2.innerHTML.includes('maxlength="300"') && d2.innerHTML.includes('>Save</button>'), 'defaults: 300 characters and the label "Save"');
d2.parts['[data-act=cancel]'].listeners.click();
ok(await p2 === null, 'Cancel resolves null');

// ---- the submit hook
const calls = [];
let fail = true;
const p3 = promptDialog({ title: 't', label: 'l', submit: async (v) => { calls.push(v); if (fail) throw new Error('Name already used'); } });
const d3 = last();
d3.parts.input.value = ' Taken ';
await send(d3);
const err = d3.parts['.dlg-err'], okBtn = d3.parts['[type=submit]'];
ok(calls.join() === 'Taken', 'the hook receives the trimmed value');
ok(err.textContent === 'Name already used' && err.hidden === false && okBtn.disabled === false && d3.open, 'a rejection shows its message, re-enables Save and keeps the dialog open');
fail = false;
d3.parts.input.value = 'Free';
await send(d3);
ok(await p3 === 'Free' && calls.join() === 'Taken,Free' && !d3.open, 'a later success resolves and closes');

const p4 = promptDialog({ title: 't', label: 'l', submit: async () => { throw 'plain text failure'; } });
const d4 = last();
d4.parts.input.value = 'x';
await send(d4);
ok(d4.parts['.dlg-err'].textContent === 'plain text failure', 'a thrown non-Error is shown as text');
d4.listeners.cancel({ preventDefault() {} });
ok(await p4 === null, 'Esc after a failed attempt resolves null');
console.log(`\n${pass} checks passed`);
