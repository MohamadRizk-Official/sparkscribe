// The clean reading view (src/lib/clean.js cleanText): it removes hesitation sounds, immediate repeats and stutters, but keeps words that can
// carry meaning, emphasis, numbers and other languages, and never turns a line into nothing.
import assert from 'node:assert/strict';
import { cleanText } from '../src/lib/clean.js';

let pass = 0;
const is = (input, want, m) => { assert.equal(cleanText(input), want, m); pass++; console.log('ok -', m); };

is('Um, I think so.', 'I think so.', 'a hesitation at the start goes');
is('We, uh, need it.', 'We need it.', 'a hesitation between commas goes with its commas');
is('Er, the plan', 'The plan', 'the word after a leading filler is capitalised');
is('ummm what', 'What', 'a long filler spelling is recognised');
is('Ahh, fine', 'Fine', 'a stretched ah is a filler');
is('She said hmmm and left', 'She said and left', 'a filler in the middle leaves single spaces');
is('the the cat', 'the cat', 'a directly repeated word is collapsed');
is('I think I think we should', 'I think we should', 'a repeated short phrase is collapsed');
is('I mean the the the end', 'I mean the end', 'three repeats collapse to one');
is('I- I think', 'I think', 'a stutter fragment goes');
is('no, no, no', 'no, no, no', 'repetition with commas is emphasis and stays');
is('2 2 apples', '2 2 apples', 'repeated numbers are left alone');
is('Well, you know, actually', 'Well, you know, actually', 'words that can carry meaning stay');
is('Это это тест', 'Это тест', 'repeats are collapsed in other alphabets too');
is('user is human', 'user is human', 'words that merely contain uh or um are untouched');
is('Hmm.', 'Hmm.', 'a line that is only a filler stays visible');
is('uh', 'uh', 'a lone filler is not erased');
is('', '', 'an empty line stays empty');
is('  ', '  ', 'a blank line is returned as it was');
assert.equal(cleanText(null), '', 'null gives an empty string'); pass++; console.log('ok - null gives an empty string');
assert.equal(cleanText(undefined), '', 'undefined gives an empty string'); pass++; console.log('ok - undefined gives an empty string');

console.log(`\n${pass} checks passed`);
