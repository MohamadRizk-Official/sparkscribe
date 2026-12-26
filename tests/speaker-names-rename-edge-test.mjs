// nameMapFromSegments / renameInText (src/lib/speaker-names.js): which renames carry over into AI results.
import assert from 'node:assert/strict';
import { nameMapFromSegments, renameInText } from '../src/lib/speaker-names.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };
const seg = (orig, speaker) => ({ orig, speaker });

same([...nameMapFromSegments([seg('Speaker 1', 'Hadi'), seg('Speaker 1', 'Hadi'), seg('Speaker 1', 'Hadi')])], [['Speaker 1', 'Hadi']], 'a clear rename is mapped');
same([...nameMapFromSegments([seg('Speaker 1', 'Hadi'), seg('Speaker 1', 'Hadi'), seg('Speaker 1', 'Speaker 1')])], [], '2 of 3 lines (67 %) is not enough to call it a rename');
same([...nameMapFromSegments([seg('Speaker 1', 'Hadi'), seg('Speaker 1', 'Hadi'), seg('Speaker 1', 'Hadi'), seg('Speaker 1', 'Speaker 1')])], [['Speaker 1', 'Hadi']], '3 of 4 lines (75 %) is enough');
same([...nameMapFromSegments([seg('Speaker 2', 'Sam'), seg('Speaker 2', 'Lee')])], [], 'a split between two new names is ambiguous');
same([...nameMapFromSegments([seg('Unknown', 'Sam'), seg('Speaker 3', 'Unknown')])], [], 'Unknown is never mapped from or to');
same([...nameMapFromSegments([seg('Speaker 1', 'Speaker 1')])], [], 'an unchanged name is not a rename');
same([...nameMapFromSegments([{ speaker: 'Sam' }, { orig: 'A' }])], [], 'lines missing orig or speaker are skipped');
same([...nameMapFromSegments(null)], [], 'null segments give an empty map');

const map = new Map([['Speaker 1', 'Hadi']]);
assert.equal(renameInText('Speaker 1 spoke to Speaker 10 and Speaker 1.', map), 'Hadi spoke to Speaker 10 and Hadi.'); pass++;
console.log('ok - whole names only: Speaker 10 is untouched');
assert.equal(renameInText('x', new Map()), 'x'); pass++; console.log('ok - an empty map returns the text as is');
assert.equal(renameInText('Speaker 1: hi', new Map([['Speaker 1', 'A$&B']])), 'A$&B: hi'); pass++;
console.log('ok - the new name is inserted literally');
assert.equal(renameInText('The (Speaker 1) said', new Map([['Speaker 1', 'Hadi']])), 'The (Hadi) said'); pass++;
console.log('ok - punctuation next to a name does not block the rename');
assert.equal(renameInText('Speaker 1 and Speaker 1b', map), 'Hadi and Speaker 1b'); pass++;
console.log('ok - a name followed by a letter is not matched');

console.log(`\n${pass} checks passed`);
