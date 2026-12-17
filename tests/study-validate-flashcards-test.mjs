// Flashcard validation (study.js validateFlashcards): which model-written cards are kept, repaired or dropped, and why.
// Covers the two-cards-per-concept and card-count ceilings, and what the returned dropped number counts (over the limit counts; repairs do not).
import assert from 'node:assert/strict';
const S = await import(new URL('../server/ai/study.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const segs = [0, 1, 2].map((id) => ({ id, start: id * 10, end: id * 10 + 9, speaker: 'Speaker 1', text: 'x' }));
const concept = (id, extra = {}) => ({ id, importance: 'core', clarity: 'clear', stance: 'own', held_by: null, evidence: 'ev', refs: [0], ...extra });
const card = (over = {}) => ({ concept: 'c1', front: 'What moves across a semipermeable membrane in osmosis?', back: 'Water moves toward the side with the higher solute concentration', explanation: null, refs: [0], ...over });
const run = (cards, concepts = [concept('c1'), concept('c2'), concept('c3')], opts = {}) => {
  const c = { concepts, cards };
  const dropped = S.validateFlashcards(c, segs, { count: 10, dominant: null, ...opts });
  return { c, dropped, q: c.quality };
};

// ---- a good card
let r = run([card()]);
ok(r.c.cards.length === 1 && r.dropped === 0 && r.q.kept === 1, 'a well-formed card is kept and nothing is counted as dropped');
ok(r.c.cards[0].concept === 'c1' && r.c.cards[0].front.startsWith('What moves') && r.c.cards[0].explanation === null && !('caution' in r.c.cards[0]), 'it keeps its concept and text; no caution field appears unless the model gave one');
ok(run([card({ caution: 'The lecturer was unsure.' })]).c.cards[0].caution === 'The lecturer was unsure.', 'a caution written by the model is carried onto the card');

// ---- drops, one reason each
ok(run([card({ front: 'Too short' })]).q.empty === 1, 'a front of fewer than 10 characters is dropped as empty');
ok(run([card({ back: '   ' })]).q.empty === 1, 'a blank back is dropped as empty');
ok(run([card()], [concept('c1', { importance: 'minor' })]).q.minor_concept === 1, 'a card on a minor concept is dropped');
ok(run([card()], [concept('c1', { clarity: 'unreliable' })]).q.unreliable_source === 1, 'a card on an unreliable concept is dropped');
ok(run([card({ concept: 'zzz' })], undefined, { rawConceptIds: new Set(['zzz']) }).q.ungrounded_concept === 1, 'a concept removed by grounding drops its card');
ok(run([card({ concept: 'zzz' })], undefined, { rawConceptIds: new Set(['c1']) }).q.unmapped === 1, 'a concept the model never listed is kept, and counted as unmapped');
ok(run([card({ front: 'What is the capital of France?', back: 'The capital of France' })]).q.circular === 1, 'a back that only repeats the front is dropped as circular');
ok(run([card({ front: 'What did he say about osmosis in class?' })]).q.vague === 1, 'a front that leans on "he" is dropped as vague');

// ---- repeated cards
const a = card({ front: 'What does a phospholipid bilayer form in the cell?', back: 'The cell membrane' });
r = run([a, { ...a, front: 'What does the phospholipid bilayer form in a cell?' }]);
ok(r.c.cards.length === 1 && r.q.duplicate === 1, 'a second card asking nearly the same thing is dropped as a duplicate');
const third = [
  card({ front: 'What moves across a semipermeable membrane in osmosis?' }),
  card({ front: 'Which direction does water travel when solute concentration differs?', back: 'Toward the higher solute concentration' }),
  card({ front: 'Why does no ATP get spent during simple osmosis?', back: 'Water follows its concentration gradient passively' }),
];
r = run(third);
ok(r.c.cards.length === 2 && r.q.duplicate === 1 && r.c.cards.every((x) => x.concept === 'c1'), 'only two cards are kept per concept: the third on the same concept counts as a duplicate');
ok(run([third[0], { ...third[1], concept: 'c2' }, { ...third[2], concept: 'c3' }]).c.cards.length === 3, 'cards on different concepts are not limited by that rule');

// ---- the card-count ceiling
const many = [card({ concept: 'c1' }), card({ concept: 'c2', front: 'How does active transport differ from diffusion in cells?', back: 'It spends ATP to move molecules against a gradient' }),
  card({ concept: 'c3', front: 'What organelle makes most of the cell energy?', back: 'The mitochondrion' })];
r = run(many, undefined, { count: 2 });
ok(r.c.cards.length === 2 && r.q.over_limit === 1 && r.q.kept === 2, 'more good cards than the ceiling: the extra one is cut and counted as over_limit');
ok(r.dropped === 1, 'cards cut by the ceiling are part of the returned dropped number');
ok(r.c.cards.map((x) => x.concept).join() === 'c1,c2', 'the first cards in the model\'s order are the ones kept');
ok(!('over_limit' in run(many, undefined, { count: 3 }).q), 'exactly as many cards as the ceiling: nothing is over the limit');

// ---- repairs that are not counted as dropped
r = run([card({ explanation: 'Because.' })]);
ok(r.c.cards[0].explanation === null && r.q.explanation_removed === 1 && r.dropped === 0, 'an explanation that adds nothing is removed; the card stays and the drop count is unchanged');
r = run([card({ explanation: 'The membrane blocks dissolved solutes, so only water can even out the two concentrations.' })]);
ok(typeof r.c.cards[0].explanation === 'string' && !('explanation_removed' in r.q), 'an explanation with new content is kept');
r = run([card({ front: 'According to {{S1}}, what moves across a membrane in osmosis?', back: '{{S1}} says that water moves toward the higher solute concentration' })], undefined, { dominant: 'S1' });
ok(!/\{\{S1\}\}/.test(r.c.cards[0].front + r.c.cards[0].back) && /the lecturer/.test(r.c.cards[0].back), 'with one dominant speaker, {{S1}} is written as "the lecturer" on both sides');
ok(r.q.speaker_reference_fixed === 1 && r.dropped === 0, 'the repaired front is counted as a fix, not as a drop');

// ---- coverage figure
r = run([card({ concept: 'c1' })], [concept('c1'), concept('c2'), concept('c3', { importance: 'supporting' }), concept('c4', { clarity: 'unreliable' })]);
ok(r.q.core_uncovered === 1, 'core_uncovered counts core, reliable concepts with no kept card (supporting and unreliable ones are not counted)');
ok(S.validateFlashcards({ concepts: [], cards: undefined }, segs, { count: 5, dominant: null }) === 0, 'a result with no cards at all is valid and drops nothing');
console.log(`\n${pass} checks passed`);
