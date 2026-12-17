// Saved Thunder work as listed for the page (across.js historySets, threadFor): selections are grouped and deleted recordings are flagged.
// Work saved for a bigger selection stays visible once its extra recordings are gone, and malformed selections return nothing.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
const X = await import(new URL('../server/ai/across.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const id = (n) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const db = memoryStore();
const titles = { 1: 'Week 1', 2: 'Week 2', 3: 'Week 3', 4: 'Week 4' };
for (const n of [1, 2, 3, 4]) db.seed({ id: id(n), title: titles[n], created_at: `2026-01-0${n}T00:00:00Z`, duration_seconds: 60, transcript_text: 'x', segments: [{ s: 0, e: 5, sp: 'Speaker 1', t: `lecture ${n} words` }] });
let req = 0;
const save = (kind, ids, question = null) => db.saveAcross({ requestId: `00000000-0000-4000-8000-${String(++req).padStart(12, '0')}`, kind, ids, question, content: { answer: `{{R1}} answer ${req}`, refs: [] }, sources: ids.map((x, i) => ({ id: x, label: `R${i + 1}`, title: 'old title', version: 1, basis: null, speakers: {} })) });
await save('ask', [id(1), id(2)], 'first question');
await save('ask', [id(1), id(2)], 'second question');
await save('guide', [id(1), id(2)]);
await save('ask', [id(1), id(2), id(3)], 'about three');
await save('ask', [id(3), id(4)], 'about three and four');

// ---- the history list
let h = await X.historySets(db);
ok(h.total === 5 && h.sets.length === 3, 'five saved items fall into three selections');
const pair = h.sets.find((s) => s.ids.length === 2 && s.ids.includes(id(1)));
ok(pair.asks === 2 && pair.guides === 1, 'a selection counts its answers and its guides separately');
ok(pair.lastQuestion === 'second question', 'the question shown for a selection is the newest answer\'s (items come newest first)');
ok(h.sets[0].ids.join() === [id(3), id(4)].join() && h.sets[0].lastQuestion === 'about three and four', 'selections are listed newest first');
ok(h.sets.find((s) => s.ids.length === 3).guides === 0, 'a selection with only answers has no guides');
h = await X.historySets(db, { limit: 1 });
ok(h.sets.length === 1 && h.total === 5, 'a limit shortens the list but the total still counts every saved item');
ok(h.sets[0].recordings.map((r) => r.title).join() === 'Week 3,Week 4', 'each recording is shown with its current title, oldest first');

// ---- a recording that was deleted
db._t.delete(id(3));
h = await X.historySets(db);
const withGone = h.sets.find((s) => s.ids.length === 3);
ok(withGone.recordings.length === 3 && withGone.recordings.find((r) => r.id === id(3)).available === false && withGone.recordings.find((r) => r.id === id(3)).title === null, 'a deleted recording stays in its selection, marked unavailable and with no title');
ok(withGone.recordings.filter((r) => r.available).every((r) => typeof r.title === 'string' && r.createdAt), 'the recordings that exist keep their title and date');

// ---- the thread for one selection
let t = await X.threadFor(db, [id(1), id(2)]);
ok(t.items.length === 4, 'a selection shows its own three items and the one saved for a bigger selection whose extra recording (3) is now deleted');
ok(t.items[0].question === 'about three' && t.items.map((i) => i.kind).join() === 'ask,guide,ask,ask', 'newest first');
t = await X.threadFor(db, [id(1), id(2), id(2), id(1)]);
ok(t.items.length === 4, 'the same ids repeated are one selection');
db.seed({ id: id(3), title: 'Week 3 again', created_at: '2026-01-03T00:00:00Z', duration_seconds: 60, transcript_text: 'x', segments: [{ s: 0, e: 5, sp: 'Speaker 1', t: 'back' }] });
t = await X.threadFor(db, [id(1), id(2)]);
ok(t.items.length === 3 && !t.items.some((i) => i.question === 'about three'), 'while recording 3 exists, work saved for 1, 2 and 3 belongs to that bigger selection, not to the pair');
t = await X.threadFor(db, [id(1), id(2), id(3)]);
ok(t.items.length === 1 && t.items[0].question === 'about three', 'and it is found when all three are selected');
ok(t.items[0].recordings.map((r) => r.status).join() === 'current,current,current', 'each recording in a saved item is marked current when its words are unchanged');

// ---- selections that cannot have saved work
for (const [label, ids] of [['one recording', [id(1)]], ['no ids', []], ['not a list', 'nope'], ['non-ids', ['a', 'b', 3]], ['thirteen recordings', Array.from({ length: 13 }, (_, i) => id(i + 1))]]) {
  const r = await X.threadFor(db, ids);
  ok(Array.isArray(r.items) && r.items.length === 0, `${label}: an empty thread, not an error`);
}
console.log(`\n${pass} checks passed`);
