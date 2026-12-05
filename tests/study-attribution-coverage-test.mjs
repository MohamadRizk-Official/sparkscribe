// Study item guards in server/ai/study.js: sameQuestion, restates, uncoveredConcepts, keepsAttribution, inheritRefs.
import assert from 'node:assert/strict';
const S = await import(new URL('../server/ai/study.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

// sameQuestion
eq(S.sameQuestion('What is the main cause of inflation in the economy?', 'What is the main cause of inflation within the economy?'), true, 'questions whose words mostly match are the same question');
eq(S.sameQuestion('What is a bond?', 'Why do cats purr?'), false, 'unrelated questions are different');
eq(S.sameQuestion('What did {{S2}} propose about the budget?', 'What did {{S3}} propose about the budget?'), false, 'the same wording about two different speakers is two viewpoints, not a duplicate');

// restates: the explanation adds nothing to the answer and question
eq(S.restates('too short', 'a', 'q'), true, 'an explanation under 20 characters counts as restating');
eq(S.restates('', 'a', 'q'), false, 'no explanation is not a restatement');
eq(S.restates('Because the central bank raised rates, borrowing became costly for firms', 'rates', 'What happened'), false, 'an explanation with new content is not a restatement');

// uncoveredConcepts
const concepts = [
  { id: 'a', importance: 'core', clarity: 'clear' },
  { id: 'b', importance: 'supporting', clarity: 'clear' },
  { id: 'c', importance: 'core', clarity: 'unreliable' },
  { id: 'd', importance: 'core', clarity: 'clear' },
];
eq(S.uncoveredConcepts(concepts, [{ concept: 'd' }]).map((x) => x.id), ['a'], 'only core, reliable concepts that no item tests are listed');
eq(S.uncoveredConcepts(concepts, [], { supporting: true }).map((x) => x.id), ['a', 'd', 'b'], 'with supporting: core ones first, then supporting; unreliable ones never');
eq(S.uncoveredConcepts(null, null), [], 'null input gives an empty list');

// keepsAttribution
const attributed = { stance: 'attributed', held_by: 'Keynes' };
eq(S.keepsAttribution({ question: 'What is X?' }, null), true, 'no concept: nothing to check');
eq(S.keepsAttribution({ question: 'What is X?' }, { stance: 'own' }), true, "the speaker's own view needs no attribution");
eq(S.keepsAttribution({ question: 'What is X?' }, { stance: 'attributed', held_by: '' }), true, 'with nobody recorded as holding the view there is nothing to check against');
eq(S.keepsAttribution({ question: 'What did Keynes argue?', answer: 'demand' }, attributed), true, 'naming the holder keeps the attribution');
eq(S.keepsAttribution({ question: 'What is demand?', answer: 'spending' }, attributed), false, 'an attributed view must say whose it is');
eq(S.keepsAttribution({ question: 'What did Keynesian economists argue?', answer: 'demand' }, attributed), true, 'the holder matches by a short stem (Keynes ~ Keynesian)');
eq(S.keepsAttribution({ type: 'true_false', question: 'Indexes always speed queries', answer: 'False' }, { stance: 'criticized', held_by: 'Someone' }), true, 'answering False to a criticized claim is itself the criticism');
eq(S.keepsAttribution({ question: 'What did {{S2}} say?', answer: 'x' }, { stance: 'attributed', held_by: '{{S2}}' }), true, 'a participant holder is satisfied by naming any participant');
eq(S.keepsAttribution({ question: 'What is it?', answer: 'x' }, { stance: 'attributed', held_by: '{{S2}}' }), false, 'a participant holder is not satisfied by no participant');
eq(S.keepsAttribution({ question: 'What is it?', answer: 'x' }, { stance: 'attributed', held_by: '{{S1}}' }, 'S1'), true, "the lecturer's own view needs no name");

// inheritRefs
const items = [{ concept: 'a' }, { refs: [3], concept: 'b' }, { refs: [], concept: 'zz' }];
S.inheritRefs(items, { concepts: [{ id: 'a', refs: [1, 2] }, { id: 'b', refs: [9] }] });
eq(items, [{ concept: 'a', refs: [1, 2] }, { refs: [3], concept: 'b' }, { refs: [], concept: 'zz' }], 'an item with no lines inherits its concept\'s lines; items with lines or an unknown concept are left alone');
S.inheritRefs(null, {});
eq(true, true, 'null items do not throw');
console.log(`\n${pass} checks passed`);
