// splitSentences and paragraphIndexAt (src/lib/breath.js): the sentence split the transcript and play-along share.
import assert from 'node:assert/strict';
import { splitSentences, paragraphIndexAt } from '../src/lib/breath.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

same(splitSentences('Hello there. How are you? Fine!').map((s) => s.text.trim()), ['Hello there.', 'How are you?', 'Fine!'], 'splits on . ? !');
same(splitSentences('Hello there. How are you?').map((s) => s.at), [0, 13], '`at` is the character offset of each sentence');
same(splitSentences('Dr. Smith paid 3.5 dollars. Next one!').map((s) => s.text.trim()), ['Dr. Smith paid 3.5 dollars.', 'Next one!'], 'an abbreviation and a decimal do not end a sentence');
same(splitSentences('Wait... what?! Yes.').map((s) => s.text.trim()), ['Wait...', 'what?!', 'Yes.'], 'runs of punctuation end one sentence');
same(splitSentences('No end').map((s) => s.text), ['No end'], 'text without a full stop is one sentence');
same(splitSentences(''), [{ text: '', at: 0 }], 'empty text still gives one empty sentence');
same(splitSentences(null), [{ text: '', at: 0 }], 'null text gives one empty sentence');
same(splitSentences('He said "stop." Then left.').map((s) => s.text.trim()), ['He said "stop."', 'Then left.'], 'a closing quote stays with its sentence');
assert.equal(splitSentences('A. B. C.').map((s) => s.text).join(''), 'A. B. C.'); pass++; console.log('ok - the parts always join back to the text');

const segs = [{ start: 0 }, { start: 10 }, { start: 20 }];
assert.equal(paragraphIndexAt(segs, -1), -1); pass++; console.log('ok - before the first paragraph is -1');
assert.equal(paragraphIndexAt(segs, 0), 0); pass++; console.log('ok - the first start is paragraph 0');
assert.equal(paragraphIndexAt(segs, 9.97), 1); pass++; console.log('ok - 0.05 s of slack before a start counts as inside it');
assert.equal(paragraphIndexAt(segs, 15), 1); pass++; console.log('ok - mid paragraph');
assert.equal(paragraphIndexAt(segs, 999), 2); pass++; console.log('ok - past the end is the last paragraph');
assert.equal(paragraphIndexAt([], 5), -1); pass++; console.log('ok - no paragraphs is -1');

console.log(`\n${pass} checks passed`);
