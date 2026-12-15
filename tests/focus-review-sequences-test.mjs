// Focused Review state (src/insights/focus-review.js) under long generated sequences of quiz runs, "Got it" presses and "this question seems wrong"
// flags: the state stays small enough to save (40 concepts, 30 flags, 4 questions each, under 4000 bytes), survives a save and reload unchanged,
// never counts a flagged question, never mentions a concept the map does not have, and the helpers (counts, practiceItems,
// needsNewQuestions) agree with it. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
import { readState, recordRun, markReviewed, flagQuestion, reviewList, counts, openConcepts, practiceItems, needsNewQuestions, withState, STATE, allQuestions } from '../src/insights/focus-review.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const int = (n) => Math.floor(rnd() * n);

const NC = 60; // concepts in the map
const concepts = Array.from({ length: NC }, (_, i) => ({ id: `c${i + 1}`, topic: 't1', name: `Concept ${i + 1}` }));
const questions = Array.from({ length: 130 }, (_, i) => ({ q: `Q${i}`, concept: `c${(i % NC) + 1}`, ...(i % 7 === 0 ? { caution: true } : {}) }));
const content = { map: { topics: [{ id: 't1', title: 'Topic' }], concepts }, questions: questions.slice(0, 100), followups: questions.slice(100) };
const ids = new Set(concepts.map((c) => c.id));
const all = allQuestions(content);
ok(all.length === 130 && all[100] === questions[100], 'questions and follow-ups are one list, in that order');

let state = readState(null);
let bad = '';
const check = (what) => {
  const entries = Object.entries(state.c);
  const fail = (why) => { if (!bad) bad = `${what}: ${why}`; };
  if (entries.length > 40) fail(`${entries.length} concepts`);
  if (state.flag.length > 30) fail(`${state.flag.length} flags`);
  for (const [id, e] of entries) {
    if (!ids.has(id)) fail(`unknown concept ${id}`);
    if (e.q.length > 4) fail('more than 4 questions in a concept');
    if (e.q.some((qi) => state.flag.includes(qi))) fail(`a flagged question is still listed under ${id}`);
    if (!Object.values(STATE).includes(e.s)) fail(`odd state ${e.s}`);
    if (e.m < 0 || e.ok < 0) fail('negative count');
    if (e.q.some((qi) => !all[qi] || all[qi].concept !== id)) fail(`question of another concept under ${id}`);
  }
  const saved = JSON.stringify(withState({ score: 5 }, state));
  if (saved.length > 4000) fail(`${saved.length} bytes saved`);
  if (JSON.stringify(readState(JSON.parse(saved))) !== JSON.stringify(state)) fail('does not survive a save and reload unchanged');
};
let steps = 0;
for (let step = 0; step < 400; step++) {
  const r = rnd();
  if (r < 0.7) {
    const n = 1 + int(10);
    const items = Array.from({ length: n }, () => ({ qi: int(130) }));
    const answers = items.map(() => (rnd() < 0.15 ? undefined : { correct: rnd() < 0.5 }));
    state = recordRun(state, all, { items, answers }, ids);
  } else if (r < 0.85) {
    const open = Object.keys(state.c);
    if (open.length) state = markReviewed(state, open[int(open.length)]);
  } else state = flagQuestion(state, int(130));
  check(`step ${step}`);
  steps++;
}
ok(bad === '', `400 generated steps: size limits, saved size, reload, flags and concept/question links hold${bad ? ' - ' + bad : ''}`);
ok(Object.keys(state.c).length > 5, `the sequence built up real state (${Object.keys(state.c).length} concepts, ${state.flag.length} flags)`);

const list = reviewList(state, content);
ok(list.length === Object.keys(state.c).length, 'the review list has one row per concept in the state');
ok(list.every((x, i) => i === 0 || concepts.findIndex((c) => c.id === x.id) > concepts.findIndex((c) => c.id === list[i - 1].id)), 'the list follows the order the concepts are taught in');
const n = counts(list);
ok(n.review + n.reviewed + n.cleared + n.check === list.length, 'the counts add up to the list');
ok(openConcepts(list).length === n.review + n.reviewed, 'open concepts are those to review or reviewed but not yet answered right');
ok(list.every((x) => x.questions.every((qi) => all[qi])), 'every question in the list exists');

const openIds = openConcepts(list).map((x) => x.id);
const practice = practiceItems(state, content, openIds);
ok(new Set(practice).size === practice.length, 'practice never repeats a question');
ok(practice.every((qi) => !state.flag.includes(qi) && openIds.includes(String(all[qi].concept))), 'practice has no flagged question and only the concepts asked for');
const missed = new Set(Object.values(state.c).flatMap((e) => e.q));
const firstMissed = practice.findIndex((qi) => missed.has(qi));
ok(firstMissed === -1 || practice.slice(firstMissed).every((qi) => missed.has(qi)), 'questions not yet missed come before the ones missed');
const need = needsNewQuestions(state, content, openIds);
ok(need.every((id) => !all.some((q, qi) => String(q.concept) === id && !missed.has(qi) && !state.flag.includes(qi))), 'a concept is said to need new questions only when none is left that was not missed or flagged');
ok(practiceItems(state, content, []).length === 0 && needsNewQuestions(state, content, []).length === 0, 'asking for no concepts gives nothing');

const before = JSON.stringify(state);
recordRun(state, all, { items: [{ qi: 0 }], answers: [{ correct: false }] }, ids); markReviewed(state, 'c1'); flagQuestion(state, 3);
ok(JSON.stringify(state) === before, 'none of the update functions changes the state it was given');

console.log(`\n${pass} checks passed (${steps} generated steps)`);
