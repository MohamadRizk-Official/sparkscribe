// folderPicker (src/library/dialogs.js): the course checklist for one or several recordings. Toggling a box adds or
// removes membership in the database, a failed change is undone with a message, a new course is created and filled, and
// onChange is told the final membership only if something changed. Supabase is "configured" with a made-up address
// through a Node module hook and fetch is the database stand-in; <dialog> and document are small stand-ins.
import assert from 'node:assert/strict';
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    const env = '({NEXT_PUBLIC_SUPABASE_URL:"http://db.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"})';
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, env) };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));
globalThis.indexedDB = undefined;

const sent = [];
let reply = () => ({ status: 200, body: [] });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  let body = null;
  try { body = init.body ? JSON.parse(init.body) : null; } catch { body = init.body; }
  sent.push({ method: init.method || 'GET', path: u.pathname, query: u.searchParams, body });
  const { status, body: out } = reply(init.method || 'GET', u);
  return new Response(JSON.stringify(out), { status, headers: { 'content-type': 'application/json' } });
};
const body = { children: [], appendChild(el) { body.children.push(el); } };
globalThis.setTimeout = () => 0;
globalThis.document = { body, createElement: () => {
  const parts = {};
  return { open: false, listeners: {}, parts, addEventListener(t, fn) { this.listeners[t] = fn; }, showModal() { this.open = true; }, close() { this.open = false; }, remove() {},
    querySelector(sel) { return parts[sel] ||= { listeners: {}, hidden: true, textContent: '', innerHTML: '', addEventListener(t, fn) { this.listeners[t] = fn; } }; } };
} };
const { folderPicker } = await import('../src/library/dialogs.js');

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
const last = () => body.children[body.children.length - 1];
const box = (id, checked) => { const b = { checked, disabled: false, dataset: { id } }; b.closest = () => b; return b; };

const folders = [{ id: 'f1', name: 'Biology <1>', created_at: 'x', folder_items: [{ count: 3 }] }, { id: 'f2', name: 'Chem', created_at: 'y', folder_items: [] }];
reply = (m, u) => (m === 'GET' && u.pathname.endsWith('/folders') ? { status: 200, body: folders } : { status: 201, body: [] });
const seen = [];
folderPicker({ ids: 'r1', currentIds: ['f2'], onChange: (m) => seen.push(m) });
const d = last();
ok(d.innerHTML.includes('<h3>Courses</h3>'), 'one recording: the heading is "Courses"');
await settle();
const list = d.parts['.folder-pick'];
ok(list.innerHTML.includes('Biology &lt;1&gt;') && list.innerHTML.includes('Chem'), 'the courses are listed, names escaped');
ok(!/data-id="f1"[^>]*checked/.test(list.innerHTML) && /data-id="f2"[^>]*checked/.test(list.innerHTML), 'the recording is shown ticked in the courses it is already in');

// tick a box: added in the database
sent.length = 0;
let b = box('f1', true);
await list.listeners.change({ target: b });
const up = sent.find((s) => s.method === 'POST' && s.path.endsWith('/folder_items'));
ok(up && up.body.length === 1 && up.body[0].folder_id === 'f1' && up.body[0].transcription_id === 'r1', 'ticking a course adds the recording to it');
ok(b.disabled === false && d.parts['.dlg-err'].hidden === true, 'the box is usable again afterwards and no error is shown');
// untick: removed
sent.length = 0;
b = box('f2', false);
await list.listeners.change({ target: b });
const del = sent.find((s) => s.method === 'DELETE');
ok(del && del.path.endsWith('/folder_items') && del.query.get('folder_id') === 'eq.f2' && del.query.get('transcription_id') === 'in.(r1)', 'unticking removes only this recording from that course');
// a failure is undone
reply = () => ({ status: 403, body: { code: '42501', message: 'not allowed' } });
b = box('f1', false);
await list.listeners.change({ target: b });
ok(b.checked === true && d.parts['.dlg-err'].textContent === 'not allowed' && d.parts['.dlg-err'].hidden === false, 'a failed change puts the box back and shows the message');
await list.listeners.change({ target: { closest: () => null } });
ok(true, 'a change that is not on a course box is ignored');

// create a course
reply = (m, u) => (u.pathname.endsWith('/folders') && m === 'POST' ? { status: 201, body: { id: 'f3', name: 'Algebra' } } : { status: 201, body: [] });
const input = { value: '  Algebra ' };
await d.parts['.folder-new'].listeners.submit({ preventDefault() {}, target: { querySelector: () => input } });
ok(input.value === '' && list.innerHTML.includes('Algebra') && /data-id="f3"[^>]*checked/.test(list.innerHTML), 'a new course is created, the recording is put in it and it appears ticked');
ok(list.innerHTML.indexOf('Algebra') < list.innerHTML.indexOf('Biology') && list.innerHTML.indexOf('Biology') < list.innerHTML.indexOf('Chem'), 'the list stays sorted by name');
input.value = '   ';
sent.length = 0;
await d.parts['.folder-new'].listeners.submit({ preventDefault() {}, target: { querySelector: () => input } });
ok(sent.length === 0, 'a blank course name sends nothing');

d.parts['[data-act=done]'].listeners.click();
ok(seen.length === 1 && seen[0].sort().join() === 'f1,f3', 'closing reports the final membership once: f1 added, f2 removed, the failed untick of f1 undone, f3 created');

// nothing changed: onChange is not called
reply = () => ({ status: 200, body: [] });
const seen2 = [];
folderPicker({ ids: ['r1', 'r2'], onChange: (m) => seen2.push(m) });
const d2 = last();
ok(d2.innerHTML.includes('Add 2 recordings to a course'), 'several recordings: the heading names the count');
await settle();
ok(d2.parts['.folder-pick'].innerHTML.includes('No courses yet'), 'with no courses it suggests creating one');
d2.parts['[data-act=done]'].listeners.click();
ok(seen2.length === 0, 'closing without any change does not call onChange');
console.log(`\n${pass} checks passed`);
