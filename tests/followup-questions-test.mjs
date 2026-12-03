// followupQuestions (server/ai/studyrun.js): the extra quiz questions written after a learner got some wrong.
// `call` is a scripted stand-in for the AI; no network, nothing is paid. Short-answer questions keep the cases simple.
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

// nothing written: no check is paid for
{
  const s = script({ questions: [] });
  const out = await run(s.call, []);
  ok(Array.isArray(out) && out.length === 0 && s.log.length === 1, 'no questions written: an empty list, and the check call is never made');
  ok(s.log[0].task === 'quiz:write', 'the first call is the quiz writer');
}

// a missing json body is treated as no questions
{
  const out = await run(async () => ({ json: null }), []);
  ok(out.length === 0, 'an empty reply from the writer gives an empty list instead of throwing');
}

// a written, checked question is returned and marked as a follow-up
{
  const s = script({ questions: [question()] }, passing(1));
  const out = await run(s.call, []);
  ok(out.length === 1 && out[0].followup === true, 'a checked question comes back marked followup: true');
  ok(out[0].concept === 'c1' && out[0].type === 'short_answer' && out[0].answer === 'They are copied', 'it keeps its concept, type and answer');
  ok(s.log.length === 2 && s.log[1].task === 'quiz:verify', 'one write call and one verify call');
  ok(/FOLLOW-UP questions/.test(s.log[0].instructions) && /- \(none\)/.test(s.log[0].instructions), 'the writer is told these are follow-ups, with nothing to avoid yet');
}

// questions already seen on these concepts are passed on as "don't repeat", and near-duplicates are dropped
{
  const seen = [{ concept: 'c1', question: 'What happens to the chromosomes before a cell divides in mitosis?' }, { concept: 'other', question: 'Unrelated question about a different concept entirely?' }];
  const s = script({ questions: [question()] });
  const out = await run(s.call, seen);
  ok(out.length === 0 && s.log.length === 1, 'a question that repeats one already seen is dropped before any check is paid for');
  ok(s.log[0].instructions.includes('- What happens to the chromosomes before a cell divides in mitosis?'), 'the seen question is listed for the writer to avoid');
  ok(!s.log[0].instructions.includes('Unrelated question'), 'questions on other concepts are not listed');
}

// the check failing ships nothing
{
  const s = script({ questions: [question()] }, new Error('provider down'));
  const out = await run(s.call, []);
  ok(out.length === 0 && s.log.length === 2, 'if the check fails, unchecked questions are not shipped');
}

// the check can drop a question
{
  const bad = passing(1);
  bad.checks[0].supported = false;
  const out = await run(script({ questions: [question()] }, bad).call, []);
  ok(out.length === 0, 'a question the check finds unsupported by the recording is dropped');
}

console.log(`\n${pass} checks passed`);
