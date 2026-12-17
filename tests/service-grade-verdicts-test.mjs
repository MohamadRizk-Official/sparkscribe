// Short-answer grading (service.js gradeShortAnswer) once a quiz question is found: the prompt, the cleaned-up verdict and the usage ledger.
// The mock AI provider is wrapped so each reply is chosen by the test; the store is in memory.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);
const { getProvider, AIError } = await import(new URL('../server/ai/provider.js', import.meta.url).href);

let pass = 0;
const quiet = console.log;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; quiet('ok -', msg); };
console.log = (...a) => { if (!String(a[0]).startsWith('[ai-usage]')) quiet(...a); };
const fails = async (p) => { try { await p; return null; } catch (e) { return e; } };

const provider = getProvider();
let reply = null;
const prompts = [];
const asks = [];
provider.complete = async (opts) => {
  asks.push(opts);
  prompts.push(opts.messages[0].content);
  if (reply instanceof Error) throw reply;
  return { text: JSON.stringify(reply), json: reply, model: 'stub', usage: { input: 100, output: 20 } };
};

const U = '11111111-1111-4111-8111-111111111111';
const T = '22222222-2222-4222-8222-222222222222';
const db = memoryStore({ userId: U });
db.seed({ id: T, user_id: U, title: 'Lecture', duration_seconds: 60, transcript_text: 'x', segments: [
  { s: 0, e: 9, sp: 'Speaker 1', t: 'The Treaty of Westphalia was signed in 1648.' },
  { s: 10, e: 19, sp: 'Speaker 1', t: 'It ended the Thirty Years War in Europe.' },
] });
const q = { type: 'short_answer', question: 'When was the Treaty of Westphalia signed?', answer: '1648', accept: ['sixteen forty-eight'], explanation: 'It ended the Thirty Years War.', refs: [0, 1], concept: 'c1' };
const row = db.seedArtifact({ transcription_id: T, kind: 'quiz', settings_key: 'g2', content: { questions: [q, { ...q, question: 'See {{S1}} and {{S7}}: who signed?', answer: '{{S1}} signed' }] } });
const grade = (over = {}) => svc.gradeShortAnswer(db, { transcriptionId: T, artifactId: row.id, index: 0, answer: '1648', userId: U, ...over });

// ---- the prompt
reply = { verdict: 'correct', feedback: 'Same fact.', corrected: null };
let r = await grade({ answer: '  it was   1648\n' });
ok(r.verdict === 'correct' && r.feedback === 'Same fact.' && r.corrected === null, 'the verdict, feedback and corrected value come back');
const p = prompts.at(-1);
ok(p.includes('<learner_answer>it was 1648</learner_answer>'), 'the learner\'s answer is sent with its white space collapsed');
ok(p.includes('<expected_answer>1648</expected_answer>') && p.includes('<also_accepted>sixteen forty-eight</also_accepted>'), 'the expected answer and the accepted wordings come from the stored quiz');
ok(p.includes('<what_the_recording_says>') && p.includes('Westphalia was signed in 1648. It ended the Thirty Years War in Europe.'), 'the lines the question cites are read from the transcript');
ok(asks.at(-1).task === 'grade' && asks.at(-1).maxTokens === 1500 && asks.at(-1).effort === 'low' && asks.at(-1).schema?.type === 'object', 'it is one small structured call with the grade settings');
await grade({ answer: 'x'.repeat(500) });
ok(prompts.at(-1).includes(`<learner_answer>${'x'.repeat(200)}</learner_answer>`), 'an answer longer than 200 characters is cut to 200');

// ---- speaker codes in a stored question are written with the names the learner sees
reply = { verdict: 'incorrect', feedback: 'No.', corrected: null };
await grade({ index: 1, answer: 'someone' });
ok(!/\{\{S\d+\}\}/.test(prompts.at(-1)) && prompts.at(-1).includes('See the speaker and the speaker: who signed?'), 'a code with no entry in the quiz\'s speaker table is written as "the speaker", never left as {{S7}}');
ok(prompts.at(-1).includes('<expected_answer>the speaker signed</expected_answer>'), 'and so is a code in the expected answer');

// ---- cleaning the model's reply
const cases = [
  [{ verdict: 'maybe', feedback: 'Hm.' }, (x) => x.verdict === 'incorrect', 'a verdict that is not correct, close or incorrect becomes "incorrect"'],
  [{ feedback: 'No verdict at all.' }, (x) => x.verdict === 'incorrect', 'a reply with no verdict is "incorrect"'],
  [{ verdict: 'CORRECT', feedback: 'Shouting.' }, (x) => x.verdict === 'incorrect', 'verdicts are matched exactly: "CORRECT" is not "correct"'],
  [{ verdict: 'close', feedback: 'Close enough — nearly.' }, (x) => x.verdict === 'close', '"close" is passed through'],
  [{ verdict: 'correct', feedback: 'y'.repeat(400) }, (x) => x.feedback.length === 240, 'feedback is cut to 240 characters'],
  [{ verdict: 'correct' }, (x) => x.feedback === '', 'no feedback is an empty string, not "undefined"'],
  [{ verdict: 'correct', feedback: 'Spelling.', corrected: 'z'.repeat(300) }, (x) => x.corrected.length === 200, 'a correction is cut to 200 characters'],
  [{ verdict: 'correct', feedback: 'ok', corrected: 42 }, (x) => x.corrected === null, 'a correction that is not text is dropped'],
];
for (const [rep, check, msg] of cases) { reply = rep; ok(check(await grade()), msg); }

// ---- usage
const before = db._ai.length;
reply = { verdict: 'correct', feedback: 'ok', corrected: null };
await grade();
const slot = db._ai.at(-1);
ok(db._ai.length === before + 1 && slot.feature === 'quiz:grade' && slot.estimate === 135 && slot.status === 'done', 'one grading reserves 135 micro-dollars (600 prompt tokens + 150 expected output tokens) and is settled as done');
reply = new Error('upstream exploded');
const e = await fails(grade());
ok(e instanceof AIError && e.message === "Your answer couldn't be checked." && !/exploded/.test(e.message), 'an unexpected failure is reported as "Your answer couldn\'t be checked." without its own message');
ok(db._ai.at(-1).status === 'failed' && db._ai.at(-1).cost === 0, 'and the reservation is settled as failed at no cost');
reply = Object.assign(new AIError('The analysis service is busy.', { status: 503 }), {});
const e2 = await fails(grade());
ok(e2?.status === 503 && e2.message === 'The analysis service is busy.', 'an error the provider already worded for the user is passed on as it is');
db.aiLimits = { perHour: 0, budget: 1 };
const calls = asks.length;
const e3 = await fails(grade());
ok(e3?.status === 429 && e3.code === 'rate_limited' && asks.length === calls, 'an account over its hourly limit is refused with 429 before the model is called');
console.log = quiet;
console.log(`\n${pass} checks passed`);
