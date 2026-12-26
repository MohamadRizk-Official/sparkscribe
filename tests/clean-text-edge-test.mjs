// cleanText (src/lib/clean.js): what the reading view removes and, as important, what it keeps.
import assert from 'node:assert/strict';
import { cleanText } from '../src/lib/clean.js';

let pass = 0;
const c = (input, want, msg) => { assert.equal(cleanText(input), want, msg); pass++; console.log('ok -', msg); };

c('Um, hello there', 'Hello there', 'a leading filler goes and the next word is capitalised');
c('We, uh, need this', 'We need this', 'a filler between commas goes with its commas');
c('It was, um, fine.', 'It was fine.', 'a filler mid-sentence goes');
c('Hmm... okay', 'Okay', 'a leading hmm with an ellipsis goes');
c('the the cat', 'the cat', 'a directly repeated word collapses');
c('I think I think so', 'I think so', 'a repeated short phrase collapses');
c('no, no, no', 'no, no, no', 'comma-separated emphasis is kept');
c('I- I think', 'I think', 'a stutter fragment is dropped');
c('2 2 apples', '2 2 apples', 'repeated numbers are left alone');
c('Um.', 'Um.', 'a line that is only filler stays visible');
c('', '', 'empty text stays empty');
c('Nothing to clean here.', 'Nothing to clean here.', 'clean text is unchanged');
assert.equal(cleanText(null), ''); pass++; console.log('ok - null becomes an empty string');
assert.equal(cleanText(undefined), ''); pass++; console.log('ok - undefined becomes an empty string');
const once = cleanText('Um, we, uh, we need this this thing');
assert.equal(cleanText(once), once); pass++; console.log('ok - cleaning twice changes nothing more');

console.log(`\n${pass} checks passed`);
