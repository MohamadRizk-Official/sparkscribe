// The study-engine evaluation measures (qa/ai-eval/metrics.mjs): itemsOf flattens flashcards and quizzes, measure counts the quality problems and the planted concepts, referenceCoverage scores a result against a written reference list.
import assert from 'node:assert/strict';
const M = await import(new URL('../qa/ai-eval/metrics.mjs', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// ---- itemsOf
const cards = { cards: [{ front: 'What is CPI?', back: 'A price index.', explanation: 'Fixed basket.', refs: [1] }, { front: 'Define GDP', back: 'Output.' }] };
let items = M.itemsOf('flashcards', cards);
ok(items.length === 2 && items[0].q === 'What is CPI?' && items[0].a === 'A price index.' && items[0].x === 'Fixed basket.', 'flashcards become { q, a, x } from front, back and explanation');
ok(items[0].type === 'card' && items[0].opts.length === 0 && items[0].refs.length === 1 && items[1].refs.length === 0 && items[1].x === '', 'a card has type "card", no options, and refs/explanation default to empty');
const quiz = { questions: [{ type: 'multiple_choice', skill: 'recall', question: 'Pick one', answer: 'B', options: ['A', 'B'], explanation: 'because', refs: [] }] };
items = M.itemsOf('quiz', quiz);
ok(items.length === 1 && items[0].type === 'multiple_choice' && items[0].skill === 'recall' && items[0].opts.join() === 'A,B', 'quiz questions keep their type, skill and options');
ok(M.itemsOf('quiz', null).length === 0 && M.itemsOf('flashcards', {}).length === 0 && M.itemsOf('quiz', {}).length === 0, 'missing content gives no items');

// ---- measure: counts
let m = M.measure('flashcards', { cards: [] });
ok(m.n === 0 && m.answerWords === 0 && m.questionWords === 0 && m.duplicates === 0, 'an empty set measures as zeros, with no divide-by-zero');
m = M.measure('flashcards', { cards: [{ front: 'What is the consumer price index?', back: 'It tracks the cost of a fixed basket of goods.', explanation: 'Used to measure inflation.' }, { front: 'Define demand-pull inflation', back: 'Spending grows faster than output.' }] });
ok(m.n === 2 && m.withExplanation === 1, 'items and items with an explanation are counted');
ok(m.questionWords === 4.5 && m.answerWords === 7.5, 'average question and answer length are in words, rounded to one decimal');
ok(m.withRefs === 0 && !('skills' in m), 'flashcards have no skills line and no refs by default');

m = M.measure('flashcards', { cards: [{ front: 'What did the speaker say about money?', back: 'x y' }, { front: 'According to the lecturer, what matters?', back: 'x' }, { front: 'Speaker 2 asked what?', back: 'x' }] });
ok(m.sentenceRecall === 1, 'a question that asks what someone "said" counts as sentence recall');
ok(m.speakerRefs === 3, 'questions that name a speaker or "according to the lecturer" count as speaker references');

// duplicates: the second question reuses the first one's content words
m = M.measure('flashcards', { cards: [
  { front: 'What causes demand-pull inflation in an economy?', back: 'a' },
  { front: 'What causes demand-pull inflation in an economy?', back: 'b' },
  { front: 'Name the central bank target rate', back: 'c' },
] });
ok(m.duplicates === 1, 'a repeated question is counted as a duplicate once, the first is kept');

// quiz: true/false restating, giveaway answers, skills
m = M.measure('quiz', { questions: [
  { type: 'true_false', question: 'The speaker said inflation is bad.', answer: 'True', skill: 'recall' },
  { type: 'true_false', question: 'Prices rising together is inflation.', answer: 'True', skill: 'understand' },
  { type: 'multiple_choice', question: 'Which is it?', answer: 'The long and obviously detailed correct answer here', options: ['The long and obviously detailed correct answer here', 'No', 'Nope'], skill: 'recall' },
  { type: 'multiple_choice', question: 'Which is it?', answer: 'Alpha', options: ['Alpha', 'Beta', 'Gamma'], skill: 'recall' },
] });
ok(m.trueFalse === 2 && m.trueFalseRestating === 1, 'true/false items are counted, and those that restate "the speaker said" are flagged');
ok(m.giveaway === 1, 'a multiple-choice answer far longer than every other option is a giveaway; a similar-length one is not');
ok(m.skills === 'recall 3, understand 1', 'the quiz skills line counts items per skill');

// ---- measure: planted truth
const kase = {
  traps: [['homework'], ['projector']],
  concepts: [['inflation', [['sustained', 'price']]], ['cpi', [['consumer', 'price', 'index'], ['cpi']]], ['velocity', [['velocity']]]],
  positions: [{ about: [/money supply/], holder: /monetarist/ }],
};
m = M.measure('flashcards', { cards: [
  { front: 'When is homework due?', back: 'Friday' },
  { front: 'What is inflation?', back: 'A sustained rise in the price level.' },
  { front: 'What does the CPI track?', back: 'A fixed basket.' },
  { front: 'Who ties inflation to the money supply?', back: 'Monetarists' },
  { front: 'What about the money supply?', back: 'It grows' },
] }, kase);
ok(m.trapHits === 1, 'an item that matches a trap word group is a trap hit');
ok(m.coverage === '2/3' && m.missed.join() === 'velocity', 'concepts are covered when any one keyword group matches; the missed ones are named');
ok(m.attributionChecked === 2 && m.attributionLost === 1, 'an item about a position must name its holder; one that does not is a lost attribution');
m = M.measure('flashcards', { cards: [{ front: 'The location of the cat', back: 'x' }] }, { concepts: [['cat', [['cat']]], ['loc', [['location']]]] });
ok(m.coverage === '2/2', 'a keyword matches at the start of a word ("location" for "location")');
m = M.measure('flashcards', { cards: [{ front: 'A location', back: 'x' }] }, { concepts: [['cat', [['cat']]]] });
ok(m.coverage === '0/1', 'a keyword does not match inside another word ("cat" is not in "location")');
m = M.measure('flashcards', { cards: [{ front: 'Monetarist views', back: 'x' }] }, { concepts: [['money', [['monetar']]]] });
ok(m.coverage === '1/1', 'a word start matches a longer word ("monetar" matches "monetarist")');
ok(!('trapHits' in M.measure('flashcards', cards)) && !('coverage' in M.measure('flashcards', cards)), 'planted-truth measures appear only when the case plants them');

// ---- speaker names are shown as the names they had
m = M.measure('flashcards', { speakers: { S1: { name: 'Prof Lee' } }, cards: [{ front: 'What did S1 say?', back: 'x' }] });
ok(M.itemsOf('flashcards', { speakers: { S1: { name: 'Prof Lee' } }, cards: [{ front: 'Hi', back: 'x' }] })[0].q === 'Hi', 'text without a speaker code is left as it is');
ok(m.sentenceRecall === 1, 'a card with speaker codes is still measured');

// ---- referenceCoverage
const reference = { concepts: [
  { id: 'a', tier: 1, name: 'A', groups: [['inflation']] },
  { id: 'b', tier: 1, name: 'B', groups: [['consumer', 'price']] },
  { id: 'c', tier: 2, name: 'C', groups: [['velocity'], ['quantity theory']] },
] };
let r = M.referenceCoverage('flashcards', { cards: [{ front: 'What is Inflation?', back: 'x' }, { front: 'The quantity theory', back: 'y' }] }, reference);
ok(r.refCovered === 2 && r.refTotal === 3 && r.refIds.join() === 'a,c' && r.refMissed.join() === 'b', 'reference concepts are covered when one group has every word; ids covered and missed are listed');
ok(r.tier1Covered === 1 && r.tier1Total === 2, 'tier-1 concepts are counted separately');
r = M.referenceCoverage('flashcards', { cards: [{ front: 'Naïve ’tis', back: 'x' }] }, { concepts: [{ id: 'n', tier: 1, name: 'n', groups: [['naive', 'tis']] }] });
ok(r.refCovered === 1, 'accents and curly apostrophes are flattened before matching');
r = M.referenceCoverage('quiz', { questions: [{ type: 'multiple_choice', question: 'q', answer: 'a', options: ['Velocity of money', 'b'] }] }, reference);
ok(r.refIds.join() === 'c', 'answer options count as text for coverage');
r = M.referenceCoverage('quiz', { questions: [] }, { concepts: [] });
ok(r.refCovered === 0 && r.refTotal === 0 && r.tier1Total === 0, 'an empty reference and an empty result give zeros');

console.log(`\n${pass} checks passed`);
