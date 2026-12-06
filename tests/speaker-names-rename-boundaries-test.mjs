// renameInText and nameMapFromSegments (src/lib/speaker-names.js): whole-name matching ("Speaker 1" never touches "Speaker 10"), the 70% rule for when a rename counts as clear, and which segments are ignored.
import assert from 'node:assert/strict';
const S = await import(new URL('../src/lib/speaker-names.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const seg = (orig, speaker, n = 1) => Array.from({ length: n }, () => ({ orig, speaker }));

const map = new Map([['Speaker 1', 'Hadi'], ['Speaker 10', 'Lena']]);
ok(S.renameInText('Speaker 1 and Speaker 10 and Speaker 11, Speaker 1.', map) === 'Hadi and Lena and Speaker 11, Hadi.', 'whole names only: Speaker 1 and Speaker 10 are each renamed, Speaker 11 is left');
ok(S.renameInText('xSpeaker 1', map) === 'xSpeaker 1', 'a name glued to a letter before it is not a match');
ok(S.renameInText('Speaker 1', new Map()) === 'Speaker 1', 'an empty map changes nothing');
ok(S.renameInText(5, map) === '5', 'a non-string is turned into text');
ok(S.renameInText('(Speaker 1) said', map) === '(Hadi) said', 'brackets around a name still match');
ok(S.renameInText('Speaker 1: hi\nSpeaker 10: yo', map) === 'Hadi: hi\nLena: yo', 'it works on every line of a multi-line text');
ok(S.renameInText('Speaker 1', new Map([['Speaker 1', '$& $1']])) === '$& $1', 'a new name containing $ patterns is inserted as written');
ok(S.renameInText('A.B and AxB', new Map([['A.B', 'Z']])) === 'Z and AxB', 'names are matched literally, not as patterns');

ok(S.nameMapFromSegments([...seg('Speaker 1', 'Hadi', 3), ...seg('Speaker 1', 'Sam')]).get('Speaker 1') === 'Hadi', '3 of 4 lines (75%) with the new name counts as a rename');
ok(S.nameMapFromSegments([...seg('Speaker 1', 'Hadi', 2), ...seg('Speaker 1', 'Sam')]).size === 0, '2 of 3 lines (under 70%) is too mixed to rename');
ok(S.nameMapFromSegments([...seg('Speaker 1', 'Speaker 1', 3)]).size === 0, 'a speaker that kept its name is not in the map');
ok(S.nameMapFromSegments([...seg('Unknown', 'Hadi'), ...seg('Speaker 2', 'Unknown'), ...seg('Speaker 3', ''), { speaker: 'Y' }]).size === 0, 'Unknown, empty names and lines without an original label are ignored');
ok(S.nameMapFromSegments(null).size === 0 && S.nameMapFromSegments(undefined).size === 0, 'no segments gives an empty map');
const two = S.nameMapFromSegments([...seg('Speaker 1', 'Hadi'), ...seg('Speaker 2', 'Lena')]);
ok(two.size === 2 && two.get('Speaker 2') === 'Lena', 'each original speaker gets its own entry');

console.log(`\n${pass} checks passed`);
