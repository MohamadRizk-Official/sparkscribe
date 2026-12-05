// Question-quality guards in server/ai/study.js: isCircular, vagueStart, lecturerWord, dropNeedlessAttribution.
import assert from 'node:assert/strict';
const S = await import(new URL('../server/ai/study.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.equal(got, want, msg); pass++; console.log('ok -', msg); };

// isCircular: the answer adds nothing the question did not already say
eq(S.isCircular('What is inflation?', 'Inflation'), true, 'an answer that only repeats the question is circular');
eq(S.isCircular('What causes inflation?', 'Too much money chasing goods'), false, 'an answer with new content is not circular');
eq(S.isCircular('Is it fixed or flexible?', 'Fixed'), false, 'choosing one of the alternatives named in the question is fine');
eq(S.isCircular('Is X true?', 'Yes, because the data says so'), false, 'a yes/no answer is never circular');
eq(S.isCircular('What is the term for it?', 'Menu costs'), false, 'a short answer naming a term is fine');
eq(S.isCircular('How many were there?', '42%'), false, 'a bare number answers the question');
eq(S.isCircular('Q', ''), true, 'an empty answer adds nothing');

// vagueStart: the question leans on a pronoun it never explains
for (const q of ['What did he say about it?', 'What does this mean?', 'This is important.', 'It is cold', 'Why do they do it?']) eq(S.vagueStart(q), true, `"${q}" is vague`);
for (const q of ['What does this lecture say?', 'How is the economy affected?']) eq(S.vagueStart(q), false, `"${q}" names its subject`);

// lecturerWord / dropNeedlessAttribution: the dominant speaker is just "the lecturer"
eq(S.lecturerWord('{{S1}} said {{S1}} hi', 'S1'), 'the lecturer said the lecturer hi', 'every token of the dominant speaker becomes "the lecturer"');
eq(S.lecturerWord('{{S1}} hi', null), '{{S1}} hi', 'with no dominant speaker the text is unchanged');
eq(S.dropNeedlessAttribution('According to {{S1}}, what is a bond?', 'S1'), 'According to the lecturer, what is a bond?', 'a leading "according to" keeps its scope');
eq(S.dropNeedlessAttribution('What is a bond, as explained by {{S1}}?', 'S1'), 'What is a bond?', 'a trailing "as explained by" is dropped');
eq(S.dropNeedlessAttribution('what {{S1}} said matters', 'S1'), 'What the lecturer explained matters', '"what X said" becomes "what the lecturer explained" and the first letter is capitalised');
eq(S.dropNeedlessAttribution('x', null), 'x', 'with no dominant speaker the text is returned as given');
console.log(`\n${pass} checks passed`);
