// Focused Review listing and practice (src/insights/focus-review.js): supportsReview, reviewList order, practiceItems, needsNewQuestions.
import assert from 'node:assert/strict';
const F = await import(new URL('../src/insights/focus-review.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

const content = {
  map: { topics: [{ id: 't1', title: 'Money' }], concepts: [{ id: 'c1', topic: 't1', name: 'Inflation' }, { id: 'c2', topic: 't1', name: 'Interest' }, { id: 'c3', topic: 'zz', name: 'Orphan' }] },
  questions: [{ concept: 'c1' }, { concept: 'c1' }, { concept: 'c2' }, { concept: null }],
  followups: [{ concept: 'c2' }],
};
eq(F.allQuestions(content).length, 5, 'allQuestions lists the quiz questions and then the follow-ups');
eq(F.allQuestions({}), [], 'allQuestions of nothing is empty');
eq([F.supportsReview(content), F.supportsReview({ map: { concepts: [] }, questions: [{ concept: 'c1' }] }), F.supportsReview({ map: content.map, questions: [{}] }), F.supportsReview(null)], [true, false, false, false], 'a review needs a study map with concepts and at least one question that names its concept');

const state = F.readState({ review: { v: 1, c: {
  c2: { s: 'review', m: 1, ok: 0, q: [2], t: 5 },
  c1: { s: 'cleared', m: 2, ok: 1, q: [0], t: 9 },
  gone: { s: 'review', m: 1, ok: 0, q: [1], t: 1 },
}, flag: [] } });
const list = F.reviewList(state, content);
eq(list.map((x) => x.id), ['c1', 'c2'], 'the list follows the order the map teaches the concepts, and drops ids the map does not have');
eq(list.map((x) => x.topic), ['Money', 'Money'], 'each entry carries its topic title');
eq(list[1], { id: 'c2', state: 'review', missed: 1, rightAfter: 0, questions: [2], concept: content.map.concepts[1], topic: 'Money' }, 'an entry has its state, miss count, questions and concept');
eq(F.reviewList(state, {}), [], 'no study map means an empty list');
eq(F.counts(list), { review: 1, reviewed: 0, cleared: 1, check: 0 }, 'counts are per state');
eq(F.openConcepts(list).map((x) => x.id), ['c2'], 'only review / reviewed concepts are still open');

eq(F.practiceItems({ c: { c1: { s: 'review', m: 1, ok: 0, q: [0], t: 1 } }, flag: [] }, content, ['c1']), [1, 0], 'practice puts questions not yet missed first, then the missed ones');
eq(F.practiceItems({ c: {}, flag: [1] }, content, ['c1']), [0], 'flagged questions are never used for practice');
eq(F.practiceItems({ c: {}, flag: [] }, content, ['c2']), [2, 4], 'follow-up questions count as practice for their concept');
eq(F.practiceItems({ c: {}, flag: [] }, content, []), [], 'no concepts means no practice');

eq(F.needsNewQuestions({ c: {}, flag: [] }, content, ['c1', 'c2']), [], 'concepts with an unused question need no new ones');
eq(F.needsNewQuestions({ c: { c1: { s: 'review', m: 2, ok: 0, q: [0, 1], t: 1 } }, flag: [] }, content, ['c1']), ['c1'], 'a concept whose every question was already missed needs new ones');
eq(F.needsNewQuestions({ c: {}, flag: [] }, content, ['c9']), ['c9'], 'a concept with no questions at all needs new ones');
console.log(`\n${pass} checks passed`);
