// confirmDeleteRecordings and toast (src/library/dialogs.js): the delete warning wording for one or many recordings
// (escaped titles, danger button), and the single reusable toast. <dialog> and document are small stand-ins.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const body = { children: [], appendChild(el) { body.children.push(el); } };
const timers = []; let cleared = [];
globalThis.setTimeout = (fn, ms) => { timers.push([fn, ms]); return timers.length; };
globalThis.clearTimeout = (t) => cleared.push(t);
globalThis.document = { body, createElement: (tag) => {
  const classes = new Set(); const attrs = {};
  return {
    tag, attrs, open: false, listeners: {}, innerHTML: '', textContent: '',
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), has: (c) => classes.has(c) },
    setAttribute(k, v) { attrs[k] = v; },
    addEventListener(t, fn) { this.listeners[t] = fn; },
    showModal() { this.open = true; }, close() { this.open = false; }, remove() {},
    querySelector() { return { addEventListener(t, fn) { this.l = fn; }, focus() {} }; },
  };
} };
const { confirmDeleteRecordings, toast } = await import('../src/library/dialogs.js');
const last = () => body.children[body.children.length - 1];
const close = (p) => { last().listeners.cancel({ preventDefault() {} }); return p; };

let p = confirmDeleteRecordings(1, 'Bio <101> & more');
let h = last().innerHTML;
ok(h.includes('Delete this recording?') && h.includes('“Bio &lt;101&gt; &amp; more”'), 'one recording: singular title and its escaped name');
ok(h.includes('its place in your folders') && h.includes('>Delete permanently</button>') && h.includes('btn-danger'), 'singular wording, danger styling and the "Delete permanently" button');
ok(await close(p) === false, 'dismissing the dialog means "do not delete"');

p = confirmDeleteRecordings(1);
ok(last().innerHTML.includes('removes this recording from your library'), 'without a title it says "this recording"');
await close(p);

p = confirmDeleteRecordings(3, 'ignored');
h = last().innerHTML;
ok(h.includes('Delete 3 recordings?') && h.includes('removes 3 recordings from your library') && !h.includes('ignored'), 'several: the count is used and the title is not');
ok(h.includes('their places in your folders') && h.includes('>Delete 3 permanently</button>'), 'plural wording and button label');
for (const part of ['transcript and speaker names', 'summaries, notes and insights', 'Ask questions and answers', 'study guides, flashcards, quizzes, recaps, drafts', 'can’t be undone', 'never uploaded', 'doesn’t give back transcription time']) ok(h.includes(part), `the warning covers: ${part}`);
await close(p);

// ---- toast
const before = body.children.length;
toast('Saved');
const el = body.children[before];
ok(el.className === 'toast' && el.attrs.role === 'status' && el.textContent === 'Saved' && el.classList.has('show'), 'a toast is a status element showing the message');
const t1 = timers[timers.length - 1];
ok(t1[1] === 2200, 'it hides after 2.2 s by default');
toast('Again', 500);
ok(body.children.length === before + 1 && el.textContent === 'Again', 'a second toast reuses the same element');
ok(cleared[cleared.length - 1] === timers.indexOf(t1) + 1 && timers[timers.length - 1][1] === 500, 'the earlier hide timer is cancelled and a new one starts');
timers[timers.length - 1][0]();
ok(!el.classList.has('show'), 'when the timer fires the toast is hidden');
console.log(`\n${pass} checks passed`);
