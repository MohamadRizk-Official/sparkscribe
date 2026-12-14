// followupQuestions (server/ai/studyrun.js), the second check: a follow-up question the first check re-words is checked once more and
// ships only if that second check confirms it. If the second check fails, is empty or rejects it, the re-worded question is not shipped;
// untouched questions are kept either way. `call` is a scripted stand-in for the AI; no network, nothing is paid.
import assert from 'node:assert/strict';
const { followupQuestions } = await import(new URL('../server/ai/studyrun.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const segments = [
  { id: 0, start: 0, end: 4, speaker: 'Speaker 1', text: 'Mitosis is the process where one cell divides into two identical cells.' },
  { id: 1, start: 4, end: 9, speaker: 'Speaker 1', text: 'Before it divides, the cell copies all of its chromosomes.' },
  { id: 2, start: 9, end: 14, speaker: 'Speaker 1', text: 'Meiosis is different because it makes cells with half the chromosomes.' },
];
const speakers = { codeOf: new Map([['Speaker 1', 'S1']]) };
const concept = { id: 'c1', topic: 't1', name: 'Mitosis', summary: 'One cell divides into two identical cells.', importance: 'core', clarity: 'clear', stance: 'own', held_by: null, evidence: null, refs: [0, 1] };
const map = { topics: [{ id: 't1', title: 'Cell division', importance: 'major' }], concepts: [concept] };
const ctx = { settings: { types: 'short_answer' }, dominant: null };
const question = (over = {}) => ({ concept: 'c1', type: 'short_answer', skill: 'recall', question: 'What happens to the chromosomes before a cell divides in mitosis?', options: [], answer: 'They are copied', accept: ['copied'], explanation: 'The cell copies its chromosomes first.', refs: [1], false_statement: null, ...over });
const passing = (n) => ({ checks: Array.from({ length: n }, (_, index) => ({ index, matches: true, clear: true, supported: true, explanation_supported: true, attribution_ok: true, distractors_ok: true, option_checks: [], uncertain_terms: [], drop: false, fixed_question: null, fixed_answer: null, fixed_explanation: null, fixed_options: [] })) });
const script = (...replies) => {
  const log = [];
  const call = async (req) => { log.push(req); const r = replies[log.length - 1]; if (r instanceof Error) throw r; return { json: r }; };
  return { call, log };
};
const run = (call, existing) => followupQuestions({ concepts: [concept], map, segments, speakers, ctx, existing, call });


const REWORDED = 'Before a cell divides in mitosis, what does it do with its chromosomes?';
const q2 = () => question({ question: 'Which process makes cells with half the chromosomes, in the recording?', answer: 'Meiosis', accept: [], refs: [2] });
const withFix = (index, fix) => { const p = passing(1).checks[0]; return { ...p, index, fixed_question: fix }; };
const warn = console.warn;
console.warn = () => {}; // production logs "[study] recheck failed" when the second check is down

// the first check re-words question 0 and accepts question 1; the second check confirms the re-worded one
{
  const s = script({ questions: [question(), q2()] }, { checks: [withFix(0, REWORDED), { ...passing(1).checks[0], index: 1 }] }, { checks: [passing(1).checks[0]] });
  const out = await run(s.call, []);
  ok(s.log.map((r) => r.task).join() === 'quiz:write,quiz:verify,quiz:recheck', 'a re-worded question is sent for one more check, and only once');
  ok(out.length === 2 && out.every((q) => q.followup === true), 'both questions ship, marked as follow-ups');
  ok(out.some((q) => q.question === REWORDED), 'the re-worded wording is the one that ships');
  ok(/Meiosis/.test(JSON.stringify(out)), 'the question the first check left alone is kept');
  ok(s.log[2].body.includes(REWORDED) && !s.log[2].body.includes('What happens to the chromosomes before'), 'the second check is shown the re-worded question, not the original');
}

// the second check is down: the re-worded question is not shipped, the untouched one is
{
  const s = script({ questions: [question(), q2()] }, { checks: [withFix(0, REWORDED), { ...passing(1).checks[0], index: 1 }] }, new Error('provider down'));
  const out = await run(s.call, []);
  ok(s.log.length === 3, 'the second check was tried');
  ok(out.length === 1 && /Meiosis/.test(out[0].answer), 'only the question that needed no repair ships when the second check fails');
}

// the second check comes back empty or says the repair is not supported
{
  const empty = await run(script({ questions: [question()] }, { checks: [withFix(0, REWORDED)] }, { checks: [] }).call, []);
  ok(empty.length === 0, 'an empty second check is not a confirmation: the repaired question is not shipped');
  const bad = passing(1); bad.checks[0].supported = false;
  const rejected = await run(script({ questions: [question()] }, { checks: [withFix(0, REWORDED)] }, bad).call, []);
  ok(rejected.length === 0, 'a second check that finds the repaired question unsupported drops it');
}

console.warn = warn;
console.log(`\n${pass} checks passed`);
