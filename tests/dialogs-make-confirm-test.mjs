// makeDialog and confirmDialog (src/library/dialogs.js): Esc, backdrop and Cancel all go through one dismiss that runs
// onClose exactly once; confirm resolves true only for the confirm button. <dialog> and document are small stand-ins.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const body = { children: [], appendChild(el) { body.children.push(el); } };
const timers = [];
globalThis.setTimeout = (fn, ms) => { timers.push([fn, ms]); return timers.length; };
const makeDialogEl = () => {
  const parts = {};
  const el = {
    className: '', open: false, listeners: {}, closes: 0, removed: false, parts,
    addEventListener(t, fn) { this.listeners[t] = fn; },
    showModal() { this.open = true; },
    close() { this.open = false; this.closes++; },
    remove() { this.removed = true; body.children = body.children.filter((c) => c !== this); },
    querySelector(sel) { return parts[sel] ||= { listeners: {}, focused: 0, addEventListener(t, fn) { this.listeners[t] = fn; }, focus() { this.focused++; } }; },
  };
  return el;
};
globalThis.document = { body, createElement: (t) => { assert.equal(t, 'dialog'); return makeDialogEl(); } };
const { makeDialog, confirmDialog } = await import('../src/library/dialogs.js');

// ---- makeDialog
let closedCount = 0;
const { dlg, dismiss } = makeDialog('x-dlg', '<p>hi</p>', () => closedCount++);
ok(dlg.className === 'confirm sheet x-dlg' && dlg.innerHTML === '<p>hi</p>', 'the dialog gets the shared classes plus its own, and the given html');
ok(body.children.includes(dlg) && dlg.open, 'it is added to the page and opened modally');
dismiss(); dismiss();
ok(closedCount === 1 && dlg.closes === 1 && !dlg.open, 'dismiss closes it and runs onClose exactly once, however often it is called');
ok(timers.some(([, ms]) => ms === 200) && !dlg.removed, 'removal is delayed 200 ms (for the closing animation)');
timers.pop()[0]();
ok(dlg.removed, '…and then it is removed from the page');

let prevented = 0; closedCount = 0;
const b = makeDialog('b', 'x', () => closedCount++);
b.dlg.listeners.cancel({ preventDefault() { prevented++; } });
ok(prevented === 1 && closedCount === 1, 'Esc (the cancel event) is intercepted and dismisses');
b.dlg.listeners.close(); b.dlg.listeners.click({ target: b.dlg });
ok(closedCount === 1, 'a late close event or backdrop click afterwards does nothing more');
const c = makeDialog('c', 'x', () => closedCount++);
c.dlg.listeners.click({ target: {} });
ok(closedCount === 1 && c.dlg.open, 'a click inside the dialog does not dismiss it');
c.dlg.listeners.click({ target: c.dlg });
ok(closedCount === 2 && !c.dlg.open, 'a click on the backdrop (the dialog itself) dismisses it');

// ---- confirmDialog
const last = () => body.children[body.children.length - 1];
const p1 = confirmDialog({ title: 'Delete <b>?', bodyHtml: '<em>sure</em>', confirmLabel: 'Delete', danger: true });
const d1 = last();
ok(d1.innerHTML.includes('Delete &lt;b&gt;?') && d1.innerHTML.includes('<em>sure</em>'), 'the title is escaped; the body html is used as given');
ok(d1.innerHTML.includes('btn-danger') && d1.innerHTML.includes('>Delete</button>'), 'danger styling and the custom confirm label are applied');
ok(d1.parts['[data-act=cancel]'].focused === 1 && d1.parts['[data-act=ok]'].focused === 0, 'focus starts on Cancel, the safe choice');
d1.parts['[data-act=ok]'].listeners.click();
ok(await p1 === true, 'the confirm button resolves true');

const p2 = confirmDialog({ title: 'Leave?', bodyHtml: '' });
const d2 = last();
ok(d2.innerHTML.includes('btn-primary') && d2.innerHTML.includes('>Confirm</button>'), 'defaults: primary style and the label "Confirm"');
d2.parts['[data-act=cancel]'].listeners.click();
ok(await p2 === false, 'Cancel resolves false');
const p3 = confirmDialog({ title: 'Leave?', bodyHtml: '' });
last().listeners.cancel({ preventDefault() {} });
ok(await p3 === false, 'Esc resolves false');
console.log(`\n${pass} checks passed`);
