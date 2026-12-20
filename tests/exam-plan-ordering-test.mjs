// Exam study plan order and topic parsing (src/home/exam.js): which steps come first across lectures, what counts as study material, and Windows line endings in topics.
// The module imports the Supabase client, so it is loaded through tests/vite-env-hook.mjs (no keys: "not configured").
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const E = await import(new URL('../src/home/exam.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const lec = (o) => ({ id: 'l', title: 'L', kinds: new Set(), missed: 0, hasQuiz: false, quizTaken: false, due: 0, ...o, kinds: new Set(o.kinds || []) });

// ---- what counts as study material: any of these five kinds, nothing else
for (const k of ['flashcards', 'quiz', 'study_guide', 'exam_points', 'definitions']) {
  ok(E.buildPlan([lec({ kinds: [k] })]).length === 0, `a lecture with ${k} needs no "make material" step`);
}
for (const k of ['summary', 'notes', 'action_plan']) {
  const p = E.buildPlan([lec({ kinds: [k] })]);
  ok(p.length === 1 && p[0].tool === null && p[0].why === 'No study material yet', `${k} alone is not study material`);
}

// ---- order: every lecture's "make material" step first, then retakes, then reviews, then unattempted quizzes
const A = lec({ id: 'A', kinds: ['quiz'], missed: 2, due: 3, hasQuiz: true, quizTaken: true });
const B = lec({ id: 'B', kinds: [] });
const C = lec({ id: 'C', kinds: ['flashcards'], due: 1 });
const D = lec({ id: 'D', kinds: ['quiz'], hasQuiz: true, quizTaken: false });
const plan = E.buildPlan([A, B, C, D]);
ok(plan.map((s) => `${s.lecture.id}:${s.tool}`).join(' ') === 'B:null A:quiz A:flashcards C:flashcards D:quiz', 'steps run: make material, retake missed, review due, take unattempted quiz');
ok(plan.every((s) => s.text && s.why), 'every step has a sentence and a reason');
ok(E.buildPlan([lec({ kinds: ['quiz'], hasQuiz: true, quizTaken: true })]).length === 0, 'a quiz already taken is not offered again');

// ---- plural wording
ok(E.buildPlan([lec({ kinds: ['quiz'], due: 1 })])[0].text === 'Review 1 flashcard', 'one due card is singular');
ok(E.buildPlan([lec({ kinds: ['quiz'], due: 12 })])[0].text === 'Review 12 flashcards', 'many due cards are plural');
ok(E.buildPlan([lec({ kinds: ['quiz'], missed: 3 })])[0].text === 'Retake 3 missed questions', 'many missed questions are plural');

// ---- topics typed on Windows or pasted from a list
ok(E.parseTopics('one\r\ntwo\r\nthree').join('|') === 'one|two|three', 'Windows line endings separate topics and leave no stray characters');
ok(E.parseTopics('a;b,c\nlonger one; another').join('|') === 'longer one|another', 'mixed separators work together and one-letter pieces are dropped');
ok(E.parseTopics('  , ; \n ').length === 0, 'only separators and spaces give no topics');

console.log(`\n${pass} checks passed`);
