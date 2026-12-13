// The mock AI provider (server/ai/mock.js) for the small tasks the main mock test does not run: definitions, exam_points, meeting_recap, action_plan and study_guide. Each returns the shape the validators expect, with the planted flaws they must catch.
import assert from 'node:assert/strict';
const { mockProvider } = await import(new URL('../server/ai/mock.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const text = [
  '[1] 0:05 Alice: Photosynthesis converts light into chemical energy inside the chloroplast.',
  '[2] 0:20 Bob: The light reactions happen in the thylakoid membranes.',
  '[3] 1:10 Alice: Is this on the exam?',
].join('\n');
const p = mockProvider();
const run = async (task) => (await p.complete({ task, messages: [{ role: 'user', content: text }] })).json;
const said = (s) => text.includes(s);

const def = await run('definitions');
ok(def.definitions.length === 1 && def.definitions[0].refs[0] === 2, 'definitions: one definition, taken from line 2');
ok(said(def.definitions[0].evidence), 'definitions: the evidence is a sentence the speaker really said');

const exam = await run('exam_points');
ok(exam.explicit.length === 1 && Array.isArray(exam.worth_reviewing) && exam.worth_reviewing.length === 0, 'exam_points: one explicit claim, nothing to review');
ok(!/\bexam\b/i.test(exam.explicit[0].evidence), 'exam_points: the claim is planted without exam words in its evidence, so the check must reject it');

const recap = await run('meeting_recap');
ok(recap.overview.startsWith('[Mock] Photosynthesis'), 'meeting_recap: the overview starts from the first line');
ok(recap.topics[0].start_ref === 99999, 'meeting_recap: the topic points at a line that does not exist, so grounding is exercised');
ok(['decisions', 'action_items', 'open_questions', 'follow_ups', 'important_dates'].every((k) => Array.isArray(recap[k]) && recap[k].length === 0), 'meeting_recap: the other sections are empty lists');

const plan = await run('action_plan');
ok(plan.tasks.length === 2, 'action_plan: two tasks');
ok(plan.tasks[0].status === 'open' && plan.tasks[0].owner === null && plan.tasks[0].owner_basis === 'none', 'action_plan: the first is open with no owner');
ok(plan.tasks[1].status === 'completed_in_recording' && plan.tasks[1].owner === 'Alice' && plan.tasks[1].resolution_refs.length === 1, 'action_plan: the second is done in the recording, owned by the first speaker, with a cited resolution');

const guide = await run('study_guide');
ok(guide.topics[0].start_ref === 1 && guide.concepts[0].refs[0] === 2, 'study_guide: topics start at line 1 and concepts come from line 2');
ok(guide.definitions.length === 2 && !said(guide.definitions[1].evidence), 'study_guide: a second, invented definition carries evidence nobody said');
ok(guide.processes[0].steps.length === 1, 'study_guide: a one-step process is planted for the validator to drop');
ok(guide.exam_info.length === 1, 'study_guide: an exam claim is planted for the validator to check');

const again = await run('study_guide');
ok(JSON.stringify(again) === JSON.stringify(guide), 'the same input always gives the same answer');
console.log(`\n${pass} checks passed`);
