// Speaker renames in AI results (src/lib/speaker-names.js): the original-to-current name map only keeps unambiguous renames
// (70% rule), and renameInText replaces whole names only, longest first, with no regex or "$&" surprises.
import assert from 'node:assert/strict';
import { nameMapFromSegments, renameInText } from '../src/lib/speaker-names.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const seg = (orig, speaker, n = 1) => Array.from({ length: n }, () => ({ orig, speaker }));

ok(nameMapFromSegments(null).size === 0 && nameMapFromSegments([]).size === 0, 'no segments: an empty map');
ok(nameMapFromSegments([...seg('Speaker 1', 'Hadi', 7), ...seg('Speaker 1', 'Speaker 1', 3)]).get('Speaker 1') === 'Hadi', 'a rename carried by 70% of the lines is kept');
ok(nameMapFromSegments([...seg('Speaker 1', 'Hadi', 6), ...seg('Speaker 1', 'Speaker 1', 4)]).size === 0, 'a rename carried by only 60% is ambiguous and left out');
ok(nameMapFromSegments(seg('Speaker 1', 'Speaker 1', 5)).size === 0, 'a speaker that kept its name is not a rename');
ok(nameMapFromSegments(seg('Speaker 1', 'Unknown', 5)).size === 0, 'a rename to Unknown is ignored');
ok(nameMapFromSegments([{ orig: 'Unknown', speaker: 'X' }, { speaker: 'Y' }, { orig: 'S', speaker: '' }]).size === 0, 'Unknown originals, missing originals and empty names are skipped');
const two = nameMapFromSegments([...seg('Speaker 1', 'Hadi', 2), ...seg('Speaker 2', 'Dana', 3)]);
ok(two.get('Speaker 1') === 'Hadi' && two.get('Speaker 2') === 'Dana' && two.size === 2, 'each speaker is mapped on its own');

const map = new Map([['Speaker 1', 'Hadi'], ['Speaker 10', 'Dana'], ['A.B', 'Ann']]);
ok(renameInText('Speaker 1 and Speaker 10', map) === 'Hadi and Dana', 'Speaker 1 does not touch Speaker 10');
ok(renameInText('Speaker 11 spoke', map) === 'Speaker 11 spoke', 'Speaker 11 is not renamed by Speaker 1');
ok(renameInText('Speaker 1: hi, Speaker 1.', map) === 'Hadi: hi, Hadi.', 'punctuation next to a name still counts as a whole name');
ok(renameInText('A.B; xA.B; AxB', map) === 'Ann; xA.B; AxB', 'regex characters in a name are literal, and a name inside a longer word is left alone');
ok(renameInText('speaker 1', map) === 'speaker 1', 'matching is case-sensitive');
ok(renameInText('Speaker 1', new Map()) === 'Speaker 1', 'an empty map returns the text unchanged');
ok(renameInText('Speaker 1: hi', new Map([['Speaker 1', '$&']])) === '$&: hi', 'a new name containing "$&" is inserted literally');
ok(renameInText('Speaker 1 said Speaker 1', new Map([['Speaker 1', 'Speaker 2'], ['Speaker 2', 'X']])) === 'Speaker 2 said Speaker 2', 'a replacement is not renamed again');

console.log(`\n${pass} checks passed`);
