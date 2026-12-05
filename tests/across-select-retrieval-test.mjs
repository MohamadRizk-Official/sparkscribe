// Choosing passages across recordings (server/ai/across.js selectAcross) once the collection is too big to send whole.
import assert from 'node:assert/strict';
const X = await import(new URL('../server/ai/across.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const filler = 'filler words go here and there '.repeat(6);
const mk = (label, topic, n) => ({
  label,
  segments: Array.from({ length: n }, (_, id) => ({ id, start: id * 5, end: id * 5 + 5, speaker: 'S1', text: (id % 20 === 7 ? topic + ' ' : '') + filler })),
});
const recs = [mk('R1', 'osmosis', 200), mk('R2', 'photosynthesis', 200), mk('R3', 'nothing', 200)];
const sizes = (r) => Object.fromEntries([...r.ids].map(([l, ids]) => [l, ids.length]));

const small = X.selectAcross([mk('R1', 'osmosis', 3)], { question: 'osmosis' });
ok(small.mode === 'full' && small.ids.get('R1').join() === '0,1,2', 'a collection that fits the budget is sent whole, every line');

const one = X.selectAcross(recs, { question: 'What about osmosis?', budget: 2000 });
ok(one.mode === 'retrieval', 'a collection over the budget is searched');
ok(sizes(one).R1 > 0 && sizes(one).R2 === 0 && sizes(one).R3 === 0, 'only the recording that matches the question contributes lines');

const both = X.selectAcross(recs, { question: 'osmosis and photosynthesis', budget: 2000 });
ok(sizes(both).R1 > 0 && sizes(both).R2 > 0, 'every recording with a matching passage gets a place');
ok(sizes(both).R3 === 0, 'a recording with no matching passage gets none');
ok([...both.ids.values()].every((ids) => ids.every((x, i) => i === 0 || x > ids[i - 1])), 'each recording\'s lines are in order, without repeats');

const none = X.selectAcross(recs, { question: 'zzzzz', budget: 2000 });
ok(none.mode === 'retrieval' && Object.values(sizes(none)).every((n) => n === 0), 'a question that matches nothing selects no lines');
ok([...none.ids.keys()].join() === 'R1,R2,R3', 'every recording still has an entry (an empty list)');

const total = (r) => Object.values(sizes(r)).reduce((a, b) => a + b, 0);
ok(total(X.selectAcross(recs, { question: 'osmosis and photosynthesis', budget: 800 })) < total(both), 'a smaller budget selects fewer lines');
console.log(`\n${pass} checks passed`);
