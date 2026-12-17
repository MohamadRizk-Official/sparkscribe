// keepsAttribution (server/ai/study.js) on the stances and spellings the first test does not reach: criticized claims answered "No", criticism wording, quotations, accents and apostrophes in the holder's name, short or stop-word holders.
import assert from 'node:assert/strict';
const S = await import(new URL('../server/ai/study.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };
const keeps = S.keepsAttribution;
const crit = { stance: 'criticized', held_by: 'Behaviourism' };
const attr = { stance: 'attributed', held_by: 'Behaviourism' };
const quote = { stance: 'quotation', held_by: 'Churchill' };

// stances that are never checked
for (const stance of ['own', 'supporting', 'fact', undefined, '']) eq(keeps({ question: 'What is X?', answer: 'y' }, { stance, held_by: 'Someone' }), true, `stance ${JSON.stringify(stance)} is never checked`);
eq(keeps({ question: 'What is X?' }, undefined), true, 'a missing concept passes');
eq(keeps({ question: 'What is X?' }, { stance: 'attributed', held_by: '   ' }), true, 'a holder of only spaces counts as nobody recorded');
eq(keeps({ question: 'What is X?' }, { stance: 'attributed' }), true, 'no holder field at all passes');

// criticized: a true/false answered False is the criticism; True is not
eq(keeps({ type: 'true_false', question: 'Learning is only conditioning', answer: 'False' }, crit), true, 'a criticized claim answered False passes');
eq(keeps({ type: 'true_false', question: 'Learning is only conditioning', answer: 'True' }, crit), false, 'the same claim answered True needs the holder or a criticism word');
eq(keeps({ type: 'multiple_choice', question: 'Learning is only conditioning', answer: 'False' }, crit), false, 'only true/false items get the False shortcut');
eq(keeps({ type: 'true_false', question: 'Learning is only conditioning', answer: 'False' }, attr), false, 'the shortcut is for criticized claims, not attributed ones');

// criticized: a flashcard or question whose answer starts with "No"
eq(keeps({ front: 'Do indexes always help?', back: 'No. They slow writes.' }, crit), true, 'a card answered "No." passes');
eq(keeps({ front: 'Do indexes always help?', back: '  no, never' }, crit), true, 'leading spaces and lower case are fine');
eq(keeps({ question: 'Is it so?', answer: 'No' }, crit), true, 'a question answered "No" passes');
eq(keeps({ front: 'Is it so?', back: 'Nobody agrees' }, crit), false, '"Nobody" does not count as "No"');
eq(keeps({ front: 'Is it so?', back: 'No' }, attr), false, 'answering "No" only helps a criticized claim');

// holder named: short stems, accents, apostrophes
eq(keeps({ question: 'What did the behaviorist school claim?', answer: 'x' }, attr), true, 'Behaviourism is matched by "behaviorist" (a stem of five letters)');
eq(keeps({ question: 'What did Bohr argue?', answer: 'x' }, { stance: 'attributed', held_by: 'Bohr' }), true, 'a four-letter holder name is matched whole');
eq(keeps({ question: 'What did Mao argue?', answer: 'x' }, { stance: 'attributed', held_by: 'Mao' }), false, 'a holder name of three letters or fewer is too short to match, so the item fails');
eq(keeps({ question: 'What did Nietzsche argue?', answer: 'x' }, { stance: 'attributed', held_by: 'Nietzsche' }), true, 'a long name matches itself');
eq(keeps({ question: "What did O'Neill write?", answer: 'x' }, { stance: 'attributed', held_by: 'ONeill' }), true, 'an apostrophe in the item does not break the match');
eq(keeps({ question: 'What did Émile Durkheim say?', answer: 'x' }, { stance: 'attributed', held_by: 'Emile Durkheim' }), true, 'accents are ignored');
eq(keeps({ question: 'What did Durkheim say?', answer: 'x' }, { stance: 'attributed', held_by: 'The Durkheim school' }), true, 'stop words in the holder ("the") are skipped; another word still matches');
eq(keeps({ question: 'Who said it?', answer: 'The lecture said so' }, { stance: 'attributed', held_by: 'the lecturer' }), false, 'a holder made only of stop words matches nothing');
eq(keeps({ question: 'Explain it', answer: 'x', explanation: 'Churchill said this' }, quote), true, 'the holder may appear in the explanation');
eq(keeps({ question: 'Explain it', answer: 'x', options: ['Churchill', 'Orwell'] }, quote), true, 'or in an option');
eq(keeps({ question: 'Explain it', answer: 'x', options: ['Nobody', 'Orwell'] }, quote), false, 'a quotation that names nobody fails');

// criticized: wording that says it is criticized
for (const word of ['They reject this idea', 'It is criticised widely', 'He argues against it', 'A weakness is cost', 'Evidence refuted it', 'It is a mistaken view', 'Many object to it', 'A flaw in the design']) {
  eq(keeps({ question: word, answer: 'x' }, { stance: 'criticized', held_by: 'Zeno' }), true, `a criticized view passes when the text says "${word}"`);
}
eq(keeps({ question: 'What is the idea?', answer: 'Spending drives output' }, { stance: 'criticized', held_by: 'Zeno' }), false, 'a criticized view with no holder and no criticism wording fails');
eq(keeps({ question: 'They reject this idea', answer: 'x' }, { stance: 'attributed', held_by: 'Zeno' }), false, 'criticism wording does not rescue an attributed view that names nobody');

// participants ({{S2}})
eq(keeps({ question: 'What did {{S1}} ask?', answer: 'x' }, { stance: 'attributed', held_by: '{{S2}} and {{S3}}' }), true, 'any participant code satisfies a participant holder');
eq(keeps({ question: 'What is it?', answer: 'x' }, { stance: 'attributed', held_by: '{{S1}}' }, 'S2'), false, "the lecturer shortcut applies only to the dominant speaker's own code");
eq(keeps({ question: 'What is it?', answer: 'x' }, { stance: 'attributed', held_by: '{{S1}} {{S2}}' }, 'S1'), false, 'the lecturer shortcut needs every holder to be the lecturer');
eq(keeps({ question: 'What is it?', answer: 'x', explanation: 'Raised by {{S3}}' }, { stance: 'attributed', held_by: '{{S2}}' }), true, 'a participant code in the explanation counts');

console.log(`\n${pass} checks passed`);
