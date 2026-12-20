// Exam wording detector (server/ai/tools.js): which phrases count as talk about an assessment, and which look similar but do not.
// Only explicit assessment wording may make a point "exam information", so the whole-word boundaries matter.
import assert from 'node:assert/strict';
import { EXAM_RE, examBacked } from '../server/ai/tools.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

// ---- phrases that name an assessment or say "know this"
for (const s of ['the exam is on Friday', 'two midterms this term', 'Quizzes start next week', 'a short test', 'homework is due', 'this will be graded',
  'Grades are posted on Monday', 'study this chapter twice', 'Know this!', 'remember this formula', 'on the final', 'important for the next step', 'ASSESSMENT 2', 'the assignments are online']) {
  ok(EXAM_RE.test(s), `"${s}" counts as assessment wording`);
}

// ---- look-alikes that contain the letters but are different words
for (const s of ['the protests continued', 'the latest news', 'gradient descent', 'a pretest survey', 'we retested the sample', 'a long examination of the cell', 'know-this']) {
  ok(!EXAM_RE.test(s), `"${s}" does not count`);
}
ok(!EXAM_RE.test('this is really important'), '"important" on its own is not enough, it needs "for"');
ok(!EXAM_RE.test(''), 'an empty line does not count');

// ---- examBacked with missing or odd input
ok(examBacked({ evidence: '', refs: [] }, []) === false, 'an item with no words and no lines is not exam information');
ok(examBacked({}, []) === false, 'an item with no evidence and no refs does not throw and is not exam information');
ok(examBacked({ refs: [99] }, [{ id: 1, text: 'the exam' }]) === false, 'a ref to a line that is not there backs nothing');
ok(examBacked({ refs: [1] }, [{ id: 1 }]) === false, 'a line with no text backs nothing');
ok(examBacked({ evidence: 'a quiz next week', refs: null }, []) === true, 'evidence alone is enough, even when refs is null');
ok(examBacked({ evidence: 'no', refs: [3, 1] }, [{ id: 1, text: 'on the test' }, { id: 3, text: 'hello' }]) === true, 'any one line in refs that mentions a test is enough');

console.log(`\n${pass} checks passed`);
