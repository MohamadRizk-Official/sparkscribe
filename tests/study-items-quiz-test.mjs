// studyItems (server/ai/studyrun.js) for the practice quiz: a multiple-choice question is checked option by option,
// and when the check call fails, questions with options are NOT shipped (unchecked choices could be wrong).
// `call` is a scripted AI stand-in; the study map comes from a small in-memory database.
import assert from 'node:assert/strict';
const { studyItems } = await import(new URL('../server/ai/studyrun.js', import.meta.url).href);
const { TOOLS } = await import(new URL('../server/ai/tools.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const tool = TOOLS.quiz;
ok(tool.itemsKey === 'questions', 'the quiz tool writes into "questions"');

const segments = [
  { id: 0, start: 0, end: 5, speaker: 'Speaker 1', text: 'Mitosis is the process where one cell divides into two identical cells.' },
  { id: 1, start: 5, end: 10, speaker: 'Speaker 1', text: 'Before it divides the cell copies all of its chromosomes first.' },
];
const speakers = { codeOf: new Map([['Speaker 1', 'S1']]) };
const basis = { n: 2, text: 'x', parts: 'p' };
const map = { topics: [{ id: 't1', title: 'Cell division', importance: 'major' }], concepts: [{ id: 'c1', topic: 't1', name: 'Mitosis', summary: 'One cell divides into two identical cells.', importance: 'core', clarity: 'clear', stance: 'own', held_by: null, reasoning: null, evidence: null, refs: [0, 1] }] };
const db = { async listArtifacts() { return [{ kind: 'study_map', status: 'ready', updated_at: '2026-01-01T00:00:00Z', content: { engine: 3, basis, map, quality: { sections: 1 } } }]; } };

const mc = { concept: 'c1', type: 'multiple_choice', skill: 'recall', question: 'What does the cell do before it divides in mitosis?', options: ['It copies its chromosomes', 'It deletes its chromosomes', 'It stops all activity', 'It doubles in colour'], answer: 'It copies its chromosomes', accept: [], explanation: null, refs: [1], false_statement: null };
const sa = { concept: 'c1', type: 'short_answer', skill: 'recall', question: 'What is mitosis, in a few words?', options: [], answer: 'cell division', accept: [], explanation: null, refs: [0], false_statement: null };
const fits = (letters, good) => letters.map((o) => ({ option: o, fits: o === good ? 'yes' : 'no' }));
const passing = (index, option_checks = []) => ({ index, matches: true, clear: true, supported: true, explanation_supported: true, attribution_ok: true, distractors_ok: true, option_checks, uncertain_terms: [], drop: false, fixed_question: null, fixed_answer: null, fixed_explanation: null, fixed_options: [] });

const run = async (verify, written) => {
  const log = [];
  const call = async (req) => { log.push(req.task); if (req.task.endsWith(':verify')) return { json: verify(req) }; return { json: { questions: written } }; };
  const out = await studyItems({ kind: 'quiz', tool, db, transcriptionId: 't', segments, speakers, basis, ctx: { count: 1, settings: { types: 'multiple_choice' }, dominant: null }, call, started: Date.now() });
  return { out, log };
};

// a multiple-choice question whose options were all judged: kept, four shuffled options, one right answer
{
  const { out, log } = await run((req) => {
    // the checker sees the options as letters A–D in the order shown in the block
    const shown = [...req.body.matchAll(/\(([A-D])\) (.+?)(?= {2}\([A-D]\) |\n|$)/g)];
    const good = shown.find((m) => m[2].trim() === mc.answer)?.[1];
    assert.ok(good, 'the checker is shown the options with letters');
    return { checks: [passing(0, fits(['A', 'B', 'C', 'D'], good))] };
  }, [mc]);
  const q = out.content.questions;
  ok(log.filter((t) => t === 'quiz:write').length >= 1 && log.includes('quiz:verify'), 'the quiz is written and then checked');
  ok(q.length === 1 && q[0].type === 'multiple_choice', 'the checked multiple-choice question is kept');
  ok(q[0].options.length === 4 && q[0].options.includes(q[0].answer), 'it has four options and the answer is one of them');
  ok([...q[0].options].sort().join('|') === [...mc.options].sort().join('|'), 'the options are the written ones (only their order may change)');
}

// the check fails: the multiple-choice question is not shipped
{
  const { out } = await run(() => { throw new Error('provider down'); }, [mc]);
  ok(out.content.questions.length === 0, 'with the check down, a multiple-choice question is not shipped');
  ok(out.content.quality.verify_failed === 1 && out.content.quality.ambiguous_dropped === 1, 'the failure and the dropped question are counted');
}
console.log(`\n${pass} checks passed`);
