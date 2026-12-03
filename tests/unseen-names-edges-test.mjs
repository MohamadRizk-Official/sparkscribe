// unseenNames (server/ai/studymap.js): finds names in a written item that the transcript never contains, so the item
// can carry a "spelled differently in the transcript" caution. Checked against a small word set from transcriptWordSet.
import assert from 'node:assert/strict';
import { unseenNames, transcriptWordSet } from '../server/ai/studymap.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const words = transcriptWordSet([{ text: 'Keynes argued that Keynesian policy helps. Ibn Khaldun wrote about Cairo and Béla Bartók.' }]);
const names = (s) => unseenNames(s, words);

ok(names('What did Friedman argue?').join() === 'Friedman', 'a name the transcript never says is reported');
ok(names('What did Keynes argue?').length === 0, 'a name the transcript says is not reported');
ok(names('Then Smith spoke.').join() === 'Smith', 'the same holds for any capitalised word in the middle of a sentence');
ok(names('Friedman said so.').length === 0, "a sentence's first word is not judged (it is capitalised anyway)");
ok(names('Yes. Friedman. Smith').length === 0, 'each sentence start is skipped, so lone one-word sentences are not names');
ok(names('Cairo\nFriedman').length === 0 && names('Cairo\nSee Friedman').join() === 'Friedman', 'a new line starts a new sentence');
ok(names("Keynes's view").length === 0, "a possessive 's is ignored when looking the name up");
ok(names('See Keynesians now').length === 0, 'a close form of a known word (Keynesians / Keynesian) counts as seen');
ok(names('Bela Bartok and Cairo').length === 0, 'accents do not matter: Bela Bartok matches Béla Bartók');
ok(names('The al-Khaldun idea').length === 0, 'a prefixed name is seen when its main part is in the transcript');
ok(names('The al-Ghazali idea').join() === 'al-Ghazali', 'a prefixed name whose main part is missing is reported whole');
ok(names('Ibn Rushd wrote').join() === 'Rushd', 'a first name-prefix word like Ibn is skipped; the unseen part is reported');
ok(names('So Roy is here').length === 0, 'short capitalised words (under 4 letters) are not judged');
ok(names('The {{S1}} said Friedman').join() === 'Friedman', 'speaker codes like {{S1}} are removed before looking');
ok(names('see Cairo and friedman').length === 0, 'lower-case words are never reported');
ok(names('').length === 0 && names(null).length === 0 && names(undefined).length === 0, 'empty and missing text give an empty list');
ok(names('Smith met Smith again').length === 1, 'a name used twice is reported once');
ok(Array.isArray(names('What did Friedman say?')), 'the result is a plain array');
ok(unseenNames('What did Friedman argue?', transcriptWordSet([{ text: 'Friedman spoke.' }])).length === 0, 'with the name in the transcript it is not reported');

console.log(`\n${pass} checks passed`);
