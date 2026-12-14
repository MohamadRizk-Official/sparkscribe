// POST /api/tools { action: 'grade' } (api/tools.js -> gradeShortAnswer) end to end with the in-memory store and the mock AI provider:
// a short answer is checked by meaning against the stored quiz, only from the learner's own words and the question's own lines. The
// mock judges by shared words (correct) or broad place words (close); everything else is incorrect. What matters here is the contract:
// the three verdicts, the shape of the reply, that blank, unknown, wrong-type and other users' questions are refused, and that the
// stored quiz is untouched.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
delete process.env.AI_LIMITS_REQUIRED;
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const T = '11111111-2222-4333-8444-555555555555';
const db = memoryStore();
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: '11111111-1111-4111-8111-111111111111' }, db }) };
db.seed({ id: T, title: 'Biology', duration_seconds: 120, transcript_text: 'x', segments: [
  { s: 0, e: 9, sp: 'Speaker 1', t: 'The company sells its subscription plans in every country around the world.' },
  { s: 10, e: 19, sp: 'Speaker 1', t: 'Mitochondria produce most of the energy a cell needs.' },
] });
const quiz = db.seedArtifact({ transcription_id: T, kind: 'quiz', settings_key: 'k', content: { speakers: {}, questions: [
  { concept: 'c1', type: 'multiple_choice', skill: 'recall', question: 'Which organelle makes energy?', options: ['Nucleus', 'Mitochondria', 'Ribosome', 'Vacuole'], answer: 'Mitochondria', accept: [], explanation: null, refs: [1] },
  { concept: 'c1', type: 'short_answer', skill: 'recall', question: 'Which organelle produces most of a cell\'s energy?', options: [], answer: 'Mitochondria', accept: [], explanation: null, refs: [1] },
  { concept: 'c2', type: 'short_answer', skill: 'recall', question: 'Where does the company sell its plans?', options: [], answer: 'Everywhere', accept: [], explanation: null, refs: [0] },
] } });

const quiet = console.log, quietErr = console.error;
const handler = (await import(new URL('../api/tools.js', import.meta.url).href)).default;
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
async function grade(over) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader() {}, end(s) { this.body += s || ''; } };
  console.log = () => {}; console.error = () => {};
  try { await handler({ method: 'POST', url: '/api/tools', headers: { 'x-dev-harness': '1' }, body: { transcriptionId: T, action: 'grade', artifactId: quiz.id, index: 1, answer: 'the mitochondria', ...over } }, res); } finally { console.log = quiet; console.error = quietErr; }
  return { status: res.statusCode, json: JSON.parse(res.body) };
}

let r = await grade();
ok(r.status === 200 && r.json.verdict === 'correct' && /^\[Mock\]/.test(r.json.feedback) && r.json.corrected === null, 'an answer with the idea in it is correct, with feedback and nothing to correct');
ok(Object.keys(r.json).sort().join() === 'corrected,feedback,verdict', 'the reply is exactly a verdict, feedback and a correction (the expected answer is not sent back)');
r = await grade({ index: 2, answer: 'basically worldwide' });
ok(r.status === 200 && r.json.verdict === 'close', 'an answer that says it differently can be close');
r = await grade({ answer: 'the nucleus stores dna' });
ok(r.status === 200 && r.json.verdict === 'incorrect' && r.json.feedback.length > 0, 'a wrong answer is incorrect, with feedback');
r = await grade({ answer: '  the \n\n  mitochondria  ' });
ok(r.json.verdict === 'correct', 'extra spaces and line breaks in the answer do not matter');
r = await grade({ answer: 'x'.repeat(5000) + ' mitochondria' });
ok(r.status === 200 && r.json.verdict === 'incorrect', 'only the first 200 characters of an answer are read, so a word hidden after them does not count');

r = await grade({ answer: '   ' });
ok(r.status === 400 && r.json.error === 'bad_request' && /Type an answer/.test(r.json.message), 'a blank answer is a 400 before anything is paid for');
r = await grade({ index: 0 });
ok(r.status === 404 && r.json.error === 'not_found', 'a multiple-choice question is not graded here (it is checked in the browser)');
r = await grade({ index: 7 });
ok(r.status === 404, 'a question number that does not exist is a 404');
r = await grade({ index: 'one' });
ok(r.status === 404, 'a question number that is not a number is a 404');
r = await grade({ artifactId: '99999999-2222-4333-8444-555555555555' });
ok(r.status === 404, 'a quiz that does not exist (or is not the user\'s) is a 404');
r = await grade({ artifactId: 'nope' });
ok(r.status === 400 && r.json.message === 'Invalid quiz.', 'a malformed quiz id is refused as Invalid quiz');
quiz.status = 'failed';
r = await grade();
ok(r.status === 404, 'a quiz whose generation failed cannot be used to grade');
quiz.status = 'ready';
ok(db._a.find((a) => a.id === quiz.id).content.questions.length === 3, 'grading never changed the stored quiz');

quiet(`\n${pass} checks passed`);
