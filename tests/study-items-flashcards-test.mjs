// studyItems (server/ai/studyrun.js) for flashcards: concepts are picked from a stored study map, written, checked
// and returned with coverage and quality notes. `call` is a scripted stand-in for the AI and the database is a small
// in-memory one, so nothing is paid and no map is built.
import assert from 'node:assert/strict';
const { studyItems } = await import(new URL('../server/ai/studyrun.js', import.meta.url).href);
const { TOOLS } = await import(new URL('../server/ai/tools.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const tool = TOOLS.flashcards;
ok(tool && tool.itemsKey === 'cards', 'the flashcards tool writes into "cards"');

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
const checks = (n) => ({ checks: Array.from({ length: n }, (_, index) => ({ index, matches: true, clear: true, supported: true, explanation_supported: true, attribution_ok: true, distractors_ok: true, option_checks: [], uncertain_terms: [], drop: false, fixed_question: null, fixed_answer: null, fixed_explanation: null, fixed_options: [] })) });
const written = { cards: [card('c1', 'What does a cell do before it divides in mitosis?', 'It copies all of its chromosomes.', [1]), card('c2', 'How many chromosomes do cells made by meiosis have?', 'Half of the original number.', [2])] };

const run = async ({ started = Date.now(), reply } = {}) => {
  const log = [];
  const call = async (req) => { log.push(req.task); return { json: reply ? reply(req) : req.task.endsWith(':verify') ? checks(2) : written }; };
  const out = await studyItems({ kind: 'flashcards', tool, db, transcriptionId: 't', segments, speakers, basis, ctx: { count: 2, settings: {}, dominant: null }, call, started });
  return { out, log };
};

{
  const { out, log } = await run();
  const cards = out.content.cards;
  ok(cards.length === 2 && cards.map((c) => c.concept).join() === 'c1,c2', 'one card per selected concept, in recording order');
  ok(log.join() === 'flashcards:write,flashcards:verify', 'one write call, then one check call (the stored map means no map calls)');
  ok(out.content.quality.map_reused === 1 && out.content.quality.sections === 1, 'the quality notes say the stored map was reused');
  ok(out.content.quality.selected === 2, 'the quality notes count the selected concepts');
  ok(out.content.coverage.topics === 1 && out.content.coverage.topics_covered === 1 && out.content.coverage.missing_topics.length === 0, 'the one major topic is reported as covered');
  ok(out.content.coverage.core === 2 && out.content.coverage.core_covered === 2, 'both core ideas are reported as covered');
  ok(out.content.map === map, 'the map used is returned with the cards');
}

// no time left for checking: the cards ship unchecked and that is recorded
{
  const { out, log } = await run({ started: Date.now() - 250_000 });
  ok(out.content.cards.length === 2 && !log.includes('flashcards:verify'), 'past the time budget the check call is skipped');
  ok(out.content.quality.verify_skipped >= 1, 'the skipped check is counted in the quality notes');
}

// the check drops a card: it is missing from the result and coverage shows it
{
  const { out } = await run({ reply: (req) => (req.task.endsWith(':verify') ? { checks: [{ ...checks(1).checks[0], index: 0 }, { ...checks(1).checks[0], index: 1, supported: false }] } : written) });
  ok(out.content.cards.length === 1 && out.content.cards[0].concept === 'c1', 'a card the check finds unsupported is dropped');
  ok(out.content.quality.verify_dropped === 1, 'the drop is counted');
  ok(out.content.coverage.topics_covered === 1 && out.content.coverage.missing_topics.length === 0, 'the topic still counts as covered while one of its cards remains');
}

// the check call throws: flashcards (no options) are kept anyway
{
  const { out } = await run({ reply: (req) => { if (req.task.endsWith(':verify')) throw new Error('down'); return written; } });
  ok(out.content.cards.length === 2 && out.content.quality.verify_failed === 1, 'a failed check keeps option-free flashcards and records the failure');
}

console.log(`\n${pass} checks passed`);
