// The second check of a repaired item in studyItems (server/ai/studyrun.js, flashcards): a card the first check re-words is
// checked once more; it ships only if that re-check confirms it. If the re-check fails, comes back empty, or there is no time
// left, the repaired card is not shipped and is counted as recheck_dropped, while untouched cards are kept.
// `call` is a scripted stand-in for the AI; the study map is stored, so no map is built.
import assert from 'node:assert/strict';
const { studyItems } = await import(new URL('../server/ai/studyrun.js', import.meta.url).href);
const { TOOLS } = await import(new URL('../server/ai/tools.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const tool = TOOLS.flashcards;
const segments = [
  { id: 0, start: 0, end: 5, speaker: 'Speaker 1', text: 'Mitosis is the process where one cell divides into two identical cells.' },
  { id: 1, start: 5, end: 10, speaker: 'Speaker 1', text: 'Before it divides the cell copies all of its chromosomes first.' },
  { id: 2, start: 10, end: 15, speaker: 'Speaker 1', text: 'Meiosis is different because it makes cells with half the chromosomes.' },
  { id: 3, start: 15, end: 20, speaker: 'Speaker 1', text: 'Those cells are called gametes and they are used in reproduction.' },
];
const speakers = { codeOf: new Map([['Speaker 1', 'S1']]) };
const basis = { n: 4, text: 'x', parts: 'p' };
const concept = (id, name, refs) => ({ id, topic: 't1', name, summary: `${name} summary.`, importance: 'core', clarity: 'clear', stance: 'own', held_by: null, reasoning: null, evidence: null, refs });
const map = { topics: [{ id: 't1', title: 'Cell division', importance: 'major' }], concepts: [concept('c1', 'Mitosis', [0, 1]), concept('c2', 'Meiosis', [2, 3])] };
const db = { async listArtifacts() { return [{ kind: 'study_map', status: 'ready', updated_at: '2026-01-01T00:00:00Z', content: { engine: 3, basis, map, quality: { sections: 1 } } }]; } };
const card = (concept, front, back, refs) => ({ concept, front, back, explanation: null, refs });
const pass1 = (index, extra = {}) => ({ index, matches: true, clear: true, supported: true, explanation_supported: true, attribution_ok: true, distractors_ok: true, option_checks: [], uncertain_terms: [], drop: false, fixed_question: null, fixed_answer: null, fixed_explanation: null, fixed_options: [], ...extra });
const written = { cards: [card('c1', 'What does a cell do before it divides in mitosis?', 'It copies all of its chromosomes.', [1]), card('c2', 'How many chromosomes do cells made by meiosis have?', 'Half of the original number.', [2])] };
const REWORDED = 'Before a cell divides in mitosis, what does it copy?';
// the first check re-words card 0 and accepts card 1
const firstCheck = { checks: [pass1(0, { fixed_question: REWORDED }), pass1(1)] };

const warn = console.warn;
console.warn = () => {};   // production logs "[study] recheck failed" for the failing case
const run = async ({ recheck, started = Date.now() - 100, onVerify } = {}) => {
  const log = [];
  const call = async (req) => {
    log.push(req.task);
    if (req.task.endsWith(':verify')) { onVerify?.(); return { json: firstCheck }; }
    if (req.task.endsWith(':recheck')) return recheck(req);
    return { json: written };
  };
  const out = await studyItems({ kind: 'flashcards', tool, db, transcriptionId: 't', segments, speakers, basis, ctx: { count: 2, settings: {}, dominant: null }, call, started });
  return { out, log };
};

try {
  // the re-check confirms the re-worded card
  {
    const { out, log } = await run({ recheck: () => ({ json: { checks: [pass1(0)] } }) });
    ok(log.join() === 'flashcards:write,flashcards:verify,flashcards:recheck', 'a re-worded card is sent for one more check, and only once');
    const fronts = out.content.cards.map((c) => c.front);
    ok(out.content.cards.length === 2 && fronts.includes(REWORDED), 'a re-worded card that the re-check confirms is shipped with its new wording');
    ok(!out.content.quality.recheck_dropped, 'nothing is counted as dropped by the re-check');
  }
  // the re-check call fails
  {
    const { out } = await run({ recheck: () => { throw new Error('down'); } });
    ok(out.content.cards.length === 1 && out.content.cards[0].concept === 'c2', 'if the re-check fails, the repaired card is not shipped but the untouched card is');
    ok(out.content.quality.recheck_dropped === 1, 'the repaired card is counted as dropped by the re-check');
  }
  // the re-check answers without a verdict for the card
  {
    const { out } = await run({ recheck: () => ({ json: { checks: [] } }) });
    ok(out.content.cards.length === 1 && out.content.cards[0].concept === 'c2', 'a re-check that gives no verdict for the card does not confirm it');
    ok(out.content.quality.recheck_dropped === 1, 'and it is counted as dropped');
  }
  // the re-check says the card is no longer supported
  {
    const { out } = await run({ recheck: () => ({ json: { checks: [pass1(0, { supported: false })] } }) });
    ok(out.content.cards.length === 1 && out.content.quality.recheck_dropped === 1, 'a re-check that finds the card unsupported drops it');
  }
  // the first check ran, but by the end of it too little time is left for a second one
  {
    const realNow = Date.now;
    const { out, log } = await run({ started: realNow() - 190_000, onVerify: () => { Date.now = () => realNow() + 60_000; }, recheck: () => { throw new Error('should not be called'); } });
    Date.now = realNow;
    ok(!log.includes('flashcards:recheck'), 'with 240 seconds used up, the re-check is not even attempted');
    ok(out.content.cards.length === 1 && out.content.quality.recheck_dropped === 1, 'the repaired card is then dropped rather than shipped unchecked');
  }
} finally { console.warn = warn; }
console.log(`${pass} checks passed`);
