// Speaker codes across recordings (acrossSpeakers in src/lib/across-refs.js, built on origCodes/origResolver): which code a speaker gets and which current name it resolves to.
// Pure functions over transcript lines; nothing is mocked.
import assert from 'node:assert/strict';
import { acrossSpeakers } from '../src/lib/across-refs.js';
import { origCodes, origResolver } from '../src/lib/speaker-refs.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const line = (id, speaker, orig, text = 'x') => ({ id, speaker, orig, text, start: id });

// ---- codes: "Speaker N" keeps its number, other labels take the next free number
const mixed = [line(0, 'Dana', 'Speaker 2'), line(1, 'Guest', 'Guest'), line(2, 'Lee', 'Speaker 5'), line(3, 'Sam', 'Host')];
const codes = origCodes(mixed);
ok(codes.get('Speaker 2') === 'S2' && codes.get('Speaker 5') === 'S5', 'an automatic "Speaker N" label keeps its own number');
ok(codes.get('Guest') === 'S6' && codes.get('Host') === 'S7', 'other labels are numbered after the highest automatic one, in order of first appearance');
ok(new Set(codes.values()).size === codes.size, 'no two speakers share a code');

// ---- Unknown never gets a code
const withUnknown = [line(0, 'Unknown', 'Unknown'), line(1, 'Dana', 'Speaker 1')];
ok(origCodes(withUnknown).size === 1 && !origCodes(withUnknown).has('Unknown'), 'lines nobody could be matched to get no code');
ok(origCodes([]).size === 0 && origCodes(null).size === 0, 'no lines, no codes');

// ---- a line without orig falls back to its current name
ok(origCodes([line(0, 'Dana', undefined)]).get('Dana') === 'S1', 'a line with no original label uses its current speaker as the label');

// ---- the name a code resolves to is the one most of that speaker's lines carry now
const renamed = [line(0, 'Dana', 'Speaker 1'), line(1, 'Dana', 'Speaker 1'), line(2, 'Lee', 'Speaker 1'), line(3, 'Unknown', 'Speaker 2')];
const resolve = origResolver(renamed);
ok(resolve('S1') === 'Dana', 'the most common current name wins');
ok(resolve('S2') === 'an unidentified speaker', 'a speaker whose lines are all Unknown reads as "an unidentified speaker"');
ok(resolve('S9') === 'a speaker', 'a code nobody has reads as "a speaker"');

// ---- across recordings: labels keep the recordings apart
const a = acrossSpeakers('R1', renamed);
const b = acrossSpeakers('R2', [line(0, 'Kai', 'Speaker 1')]);
ok([...a.keys()].join() === 'R1.S1,R1.S2' && [...b.keys()].join() === 'R2.S1', 'the recording label is the prefix of each code');
ok(a.get('R1.S1') === 'Dana' && b.get('R2.S1') === 'Kai', 'the same S1 in two recordings can be two different people');

console.log(`\n${pass} checks passed`);
