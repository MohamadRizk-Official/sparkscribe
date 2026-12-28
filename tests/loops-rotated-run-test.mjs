// cutTextLoop (src/engine/loops.js): a loop that stopped mid-phrase is the same run rotated, so the cut extends it backwards.
import assert from 'node:assert/strict';
import { cutTextLoop } from '../src/engine/loops.js';

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };
const rep = (s, n) => Array(n).fill(s).join(' ');

const clean = cutTextLoop('Thanks everyone. ' + rep('I hope so', 7));
eq(clean, { text: 'Thanks everyone. I hope so', loop: { unit: 'i hope so', repeats: 7, removedWords: 18 } }, 'a loop that ends on a whole phrase keeps one copy of the phrase');

const cutMid = cutTextLoop('Thanks everyone. ' + rep('I hope so', 7) + ' I');
eq(cutMid.text, 'Thanks everyone. I hope so', 'a loop cut off after one extra word still keeps one clean copy');
eq(cutMid.loop.repeats, 7, 'the stray word is not counted as another repeat');

const lead = cutTextLoop('Thanks everyone. so ' + rep('I hope so', 7));
eq(lead.text, 'Thanks everyone. so I hope', 'when the word before the run matches the end of the unit the run is extended back over it');
eq(lead.loop.removedWords, 19, 'the extended run removes one more word than the plain one');

eq(cutTextLoop('x ' + rep('ha', 9) + ' ha'), { text: 'x', loop: { unit: 'ha', repeats: 10, removedWords: 10 } }, 'a one-word loop is removed completely, not kept once');
eq(cutTextLoop('I hope so I hope so'), null, 'two repeats are below the threshold and the text is left alone');

console.log(`\n${pass} checks passed`);
