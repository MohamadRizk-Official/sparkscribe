// addRecordingsDialog (src/library/dialogs.js): the searchable list of the whole library for adding recordings to a
// course: rows already in the course are ticked and locked, the filter narrows the list, the button counts the picks,
// load errors and an empty library are explained, and cancelling resolves 0. <dialog> and document are small stand-ins.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const body = { children: [], appendChild(el) { body.children.push(el); } };
globalThis.setTimeout = () => 0;
globalThis.document = { body, createElement: () => {
  const parts = {};
  const part = (sel) => parts[sel] ||= { listeners: {}, value: '', hidden: true, disabled: false, textContent: '', innerHTML: '', focused: 0, attrs: { 'aria-busy': 'true' },
    addEventListener(t, fn) { this.listeners[t] = fn; }, focus() { this.focused++; }, removeAttribute(k) { delete this.attrs[k]; } };
  return { open: false, listeners: {}, parts, innerHTML: '', addEventListener(t, fn) { this.listeners[t] = fn; }, showModal() { this.open = true; }, close() { this.open = false; }, remove() {}, querySelector: part };
} };
const { addRecordingsDialog } = await import('../src/library/dialogs.js');
const last = () => body.children[body.children.length - 1];
const tick = () => new Promise((r) => setImmediate(r));
const changeTo = (d, id, checked) => { const b = { checked, dataset: { id } }; b.closest = () => b; d.parts['.ar-list'].listeners.change({ target: b }); };

const rows = [
  { id: 'a', title: 'Biology <1>', created_at: '2026-03-04T12:00:00Z', duration_seconds: 3000 },
  { id: 'b', title: 'Chemistry', created_at: '2026-03-05T12:00:00Z', duration_seconds: 20 },
  { id: 'c', title: 'Biology lab', created_at: '2026-03-06T12:00:00Z', duration_seconds: 5400 },
  { id: 'd', title: 'Physics', created_at: '2026-03-07T12:00:00Z', duration_seconds: 5400 },
];
const p = addRecordingsDialog({ folderId: 'f1', folderName: 'Bio & Co', listAll: async () => rows, memberIds: async () => ['c'] });
const d = last();
ok(d.innerHTML.includes('Add recordings to “Bio &amp; Co”'), 'the course name is escaped in the heading');
ok(d.parts['.ar-list'].attrs['aria-busy'] === 'true' && d.parts['[data-act=add]'].disabled === true, 'before loading, the list is busy and nothing can be added');
await tick();
const list = d.parts['.ar-list'], add = d.parts['[data-act=add]'], inp = d.parts['.ar-search input'];
ok(!('aria-busy' in list.attrs) && inp.focused === 1, 'after loading, the busy flag is cleared and the filter box is focused');
ok(list.innerHTML.includes('Biology &lt;1&gt;') && list.innerHTML.includes('Chemistry'), 'all recordings are listed, titles escaped');
ok(list.innerHTML.includes('50 min') && list.innerHTML.includes('· 1 min') && list.innerHTML.includes('1 h 30 min'), 'durations show as minutes (at least 1) or hours and minutes');
ok(list.innerHTML.includes('In this course') && /data-id="c"[^>]*checked[^>]*disabled/.test(list.innerHTML), 'a recording already in the course is ticked, locked and labelled');
ok(!/data-id="a"[^>]*checked/.test(list.innerHTML), 'the others start unticked');
ok(add.disabled === true && add.textContent === 'Add recordings', 'with nothing picked the add button is disabled');

changeTo(d, 'a', true);
ok(add.disabled === false && add.textContent === 'Add 1 recording' && d.parts['.ar-count'].textContent === '1 selected', 'one pick: singular label and "1 selected"');
changeTo(d, 'b', true);
ok(add.textContent === 'Add 2 recordings' && d.parts['.ar-count'].textContent === '2 selected', 'two picks: plural label');
changeTo(d, 'a', false); changeTo(d, 'b', false);
ok(add.disabled === true && d.parts['.ar-count'].textContent === '', 'unticking everything disables the button and clears the count');
d.parts['.ar-list'].listeners.change({ target: { closest: () => null } });
ok(add.disabled === true, 'a change that is not on a recording checkbox is ignored');

changeTo(d, 'b', true);
inp.value = '  CHEM '; inp.listeners.input();
ok(list.innerHTML.includes('Chemistry') && !list.innerHTML.includes('Biology'), 'the filter is case-insensitive and ignores surrounding spaces');
ok(/data-id="b"[^>]*checked/.test(list.innerHTML), 'a pick stays ticked while it is filtered');
inp.value = 'zzz'; inp.listeners.input();
ok(list.innerHTML.includes('No recordings match that.'), 'no match says so');
d.parts['[data-act=cancel]'].listeners.click();
ok(await p === 0, 'cancelling resolves 0 (nothing added)');

// empty library and load failure
const p2 = addRecordingsDialog({ folderId: 'f', folderName: 'X', listAll: async () => [], memberIds: async () => [] });
await tick();
ok(last().parts['.ar-list'].innerHTML.includes('Your Library is empty'), 'an empty library says to upload a lecture first');
last().listeners.cancel({ preventDefault() {} }); await p2;
const p3 = addRecordingsDialog({ folderId: 'f', folderName: 'X', listAll: async () => { throw new Error('offline'); }, memberIds: async () => [] });
await tick();
const e3 = last().parts['.dlg-err'];
ok(e3.textContent === 'offline' && e3.hidden === false && last().parts['.ar-list'].innerHTML === '', 'a load failure shows its message and clears the list');
last().listeners.cancel({ preventDefault() {} });
ok(await p3 === 0, 'closing after a failure resolves 0');
const p4 = addRecordingsDialog({ folderId: 'f', folderName: 'X', listAll: async () => { throw {}; }, memberIds: async () => [] });
await tick();
ok(last().parts['.dlg-err'].textContent === 'Couldn’t load your recordings.', 'an error without a message gets the generic text');
last().listeners.cancel({ preventDefault() {} }); await p4;
console.log(`\n${pass} checks passed`);
