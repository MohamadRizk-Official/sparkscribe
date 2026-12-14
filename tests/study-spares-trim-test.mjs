// studyItems (server/ai/studyrun.js, flashcards): a spare concept is written alongside the asked-for ones so a skipped or dropped
// item can be replaced without another round of calls. When nothing is dropped and there are more items than asked for, the spare is
// the first to go, and the set is the size that was asked for. When a card of a main concept is dropped, the spare takes its place.
// `call` is a scripted stand-in for the AI; the study map is stored, so no map is built.
import assert from 'node:assert/strict';
const { studyItems } = await import(new URL('../server/ai/studyrun.js', import.meta.url).href);
const { TOOLS } = await import(new URL('../server/ai/tools.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const topics = [
  'Mitosis is the process where one cell divides into two identical cells.',
  'Before it divides the cell copies all of its chromosomes first.',
  'Meiosis is different because it makes cells with half the chromosomes.',
  'Those cells are called gametes and they are used in reproduction.',
  'Cells grow during interphase while they prepare to divide again later.',
];
const segments = topics.map((text, id) => ({ id, start: id * 5, end: id * 5 + 5, speaker: 'Speaker 1', text }));
const speakers = { codeOf: new Map([['Speaker 1', 'S1']]) };
const basis = { n: 5, text: 'x', parts: 'p' };
const concept = (id, name, importance, ref) => ({ id, topic: 't1', name, summary: `${name} summary.`, importance, clarity: 'clear', stance: 'own', held_by: null, reasoning: null, evidence: null, refs: [ref] });
// four core concepts and one supporting one: with four asked for, the supporting one is the spare
const map = { topics: [{ id: 't1', title: 'Cell division', importance: 'major' }], concepts: [
  concept('c1', 'Mitosis', 'core', 0), concept('c2', 'Copying', 'core', 1), concept('c3', 'Meiosis', 'core', 2), concept('c4', 'Gametes', 'core', 3), concept('c5', 'Interphase', 'supporting', 4)] };
const db = { async listArtifacts() { return [{ kind: 'study_map', status: 'ready', updated_at: '2026-01-01T00:00:00Z', content: { engine: 3, basis, map, quality: { sections: 1 } } }]; } };
const fronts = {
  c1: ['What does mitosis make from one cell?', 'Two identical cells.'],
  c2: ['What does a cell copy before it divides?', 'All of its chromosomes.'],
  c3: ['How many chromosomes do cells made by meiosis have?', 'Half of the original number.'],
  c4: ['What are the cells called that meiosis makes?', 'Gametes, used in reproduction.'],
  c5: ['What do cells do during interphase before dividing?', 'They grow and prepare to divide.'],
};
const refOf = { c1: 0, c2: 1, c3: 2, c4: 3, c5: 4 };
const pass1 = (index) => ({ index, matches: true, clear: true, supported: true, explanation_supported: true, attribution_ok: true, distractors_ok: true, option_checks: [], uncertain_terms: [], drop: false, fixed_question: null, fixed_answer: null, fixed_explanation: null });

const run = async ({ dropConcept = null } = {}) => {
  const log = [];
  const call = async (req) => {
    log.push(req.task);
    if (req.task.endsWith(':verify')) {
      const items = [...req.body.matchAll(/<item index="(\d+)">\nQuestion: ([^\n]*)/g)].map((m) => ({ index: Number(m[1]), front: m[2] }));
      return { json: { checks: items.map((it) => ({ ...pass1(it.index), drop: dropConcept ? it.front === fronts[dropConcept][0] : false })) } };
    }
    // the writer is asked about the concepts named in its instructions and writes one card for each
    const ids = Object.keys(fronts).filter((id) => new RegExp(`\\b${id}\\b`).test(req.instructions));
    return { json: { cards: ids.map((id) => ({ concept: id, front: fronts[id][0], back: fronts[id][1], explanation: null, refs: [refOf[id]] })) } };
  };
  const out = await studyItems({ kind: 'flashcards', tool: TOOLS.flashcards, db, transcriptionId: 't', segments, speakers, basis, ctx: { count: 4, settings: {}, dominant: null }, call, started: Date.now() });
  return { out, log, cards: out.content?.cards || out.cards || out };
};

const conceptsOf = (r) => (r.cards.cards || r.cards).map((c) => c.concept).sort();

// nothing dropped: five cards were written for four asked for
let r = await run();
ok(r.log.filter((t) => t.endsWith(':write')).length === 3, 'five concepts are written in three batches of at most two, side by side');
ok(conceptsOf(r).join() === 'c1,c2,c3,c4', 'with nothing dropped the spare concept\'s card is the one left out');
ok(!r.log.some((t) => t.endsWith(':recheck')), 'no repair, so no second check');

// a main concept's card is dropped by the check: the spare is kept in its place
r = await run({ dropConcept: 'c2' });
ok(conceptsOf(r).join() === 'c1,c3,c4,c5', 'when a main concept\'s card is dropped, the spare\'s card takes its place with no further calls');
ok(r.log.filter((t) => t.endsWith(':write')).length === 3, '…and no extra writing round was needed');

console.log(`\n${pass} checks passed`);
