// nameMapFromSegments / renameInText (src/lib/speaker-names.js): the 70 % rule and names with special characters.
import assert from 'node:assert/strict';
import { nameMapFromSegments, renameInText } from '../src/lib/speaker-names.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const lines = (orig, speaker, n) => Array.from({ length: n }, () => ({ orig, speaker }));

ok(nameMapFromSegments([...lines('Speaker 1', 'Hadi', 7), ...lines('Speaker 1', 'Speaker 1', 3)]).get('Speaker 1') === 'Hadi', '7 of 10 lines with one new name counts as a rename');
ok(nameMapFromSegments([...lines('Speaker 1', 'Hadi', 6), ...lines('Speaker 1', 'Speaker 1', 4)]).size === 0, '6 of 10 is too uncertain to rename');
ok(nameMapFromSegments([...lines('Speaker 1', 'Hadi', 5), ...lines('Speaker 1', 'Lina', 5)]).size === 0, 'a split between two new names is never renamed');
ok(nameMapFromSegments(lines('Speaker 1', 'Speaker 1', 5)).size === 0, 'an unchanged name is not a rename');
ok(nameMapFromSegments(lines('Speaker 1', 'Unknown', 5)).size === 0, 'a speaker turned Unknown is not a rename');
ok(nameMapFromSegments(lines('Unknown', 'Bob', 5)).size === 0, 'lines that were originally Unknown are not mapped');
ok(nameMapFromSegments([{ speaker: 'Bob' }, { orig: 'Speaker 2' }]).size === 0, 'lines missing a label are skipped');
ok(nameMapFromSegments(null).size === 0 && nameMapFromSegments([]).size === 0, 'no segments gives an empty map');
const two = nameMapFromSegments([...lines('Speaker 1', 'Hadi', 3), ...lines('Speaker 2', 'Lina', 3)]);
ok(two.size === 2 && two.get('Speaker 2') === 'Lina', 'each original speaker is mapped on its own');

const map = new Map([['Speaker 1', 'Hadi'], ['Speaker 10', 'Lina']]);
ok(renameInText('Speaker 1 and Speaker 10', map) === 'Hadi and Lina', 'the longer name wins where two share a start');
ok(renameInText('Speaker 100 spoke', map) === 'Speaker 100 spoke', 'a longer number is never partly renamed');
ok(renameInText("Speaker 1's turn", map) === "Hadi's turn", 'an apostrophe after a name still counts as the edge of the word');
ok(renameInText('Speaker 1, Speaker 1.', map) === 'Hadi, Hadi.', 'every occurrence is renamed');
ok(renameInText('text', new Map()) === 'text', 'an empty map returns the text as it is');
ok(renameInText('a.b axb', new Map([['a.b', 'Z']])) === 'Z axb', 'regex characters in a name are matched literally');

console.log(`\n${pass} checks passed`);
