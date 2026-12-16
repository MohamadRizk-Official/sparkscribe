// The transcript fingerprint (transcriptBasis in src/lib/speaker-refs.js): what it ignores (names, ids, spacing) and what it must notice.
// Checks the hash shape, line order, line boundaries, who-shares-a-speaker structure and the Unknown label.
import assert from 'node:assert/strict';
const { transcriptBasis, sameBasis } = await import(new URL('../src/lib/speaker-refs.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const L = (id, speaker, text) => ({ id, speaker, text, start: id, end: id + 1 });

const base = [L(0, 'A', 'one two'), L(1, 'B', 'three'), L(2, 'A', 'four'), L(3, 'C', 'five six')];
const b = transcriptBasis(base);

ok(b.n === 4 && /^[0-9a-f]{8}$/.test(b.text) && /^[0-9a-f]{8}$/.test(b.parts), 'basis has a line count and two 8-digit hex hashes');
ok(JSON.stringify(transcriptBasis(base)) === JSON.stringify(b), 'the same transcript always gives the same basis');

// names and ids are not part of the basis
ok(sameBasis(b, transcriptBasis(base.map((s) => ({ ...s, speaker: { A: 'Zed', B: 'Yan', C: 'Xi' }[s.speaker] })))), 'renaming every speaker to different names keeps the basis');
ok(sameBasis(b, transcriptBasis(base.map((s) => ({ ...s, id: s.id + 100, start: 0, end: 0 })))), 'ids and times are not part of the basis');
ok(sameBasis(b, transcriptBasis(base.map((s) => ({ ...s, speaker: { A: 'B', B: 'A', C: 'C' }[s.speaker] })))), 'swapping two speakers\' names keeps the basis: only who-shares-a-voice matters');

// what it must notice
ok(!sameBasis(b, transcriptBasis([base[1], base[0], base[2], base[3]])), 'putting two lines in another order changes the basis');
ok(!sameBasis(b, transcriptBasis([L(0, 'A', 'one'), L(1, 'B', 'two three'), base[2], base[3]])), 'moving a word across a line boundary changes the text hash');
ok(transcriptBasis([L(0, 'A', 'a b'), L(1, 'B', 'c')]).text !== transcriptBasis([L(0, 'A', 'a'), L(1, 'B', 'b c')]).text, 'line breaks are part of the text hash (the same words split differently differ)');
ok(!sameBasis(b, transcriptBasis(base.map((s, i) => (i === 3 ? { ...s, speaker: 'A' } : s)))), 'merging a speaker into another changes only the parts hash');
ok(transcriptBasis(base.map((s, i) => (i === 3 ? { ...s, speaker: 'A' } : s))).text === b.text, 'a speaker change leaves the text hash alone');
ok(transcriptBasis(base.map((s, i) => (i === 0 ? { ...s, text: 'one twp' } : s))).parts === b.parts, 'a word edit leaves the parts hash alone');

// Unknown and missing speakers behave as one "Unknown" speaker
const u1 = transcriptBasis([L(0, undefined, 'x'), L(1, 'Unknown', 'y'), L(2, '', 'z')]);
const u2 = transcriptBasis([L(0, 'Unknown', 'x'), L(1, 'Unknown', 'y'), L(2, 'Unknown', 'z')]);
ok(sameBasis(u1, u2), 'missing, empty and "Unknown" speakers all count as the same speaker');
ok(transcriptBasis([L(0, 'Unknown', 'x'), L(1, 'A', 'y')]).parts !== transcriptBasis([L(0, 'Unknown', 'x'), L(1, 'Unknown', 'y')]).parts, 'a named speaker is not the same part as Unknown');

// missing text
ok(sameBasis(transcriptBasis([{ id: 0, speaker: 'A' }, L(1, 'A', '  ')]), transcriptBasis([L(0, 'A', ''), L(1, 'A', '')])), 'missing text and blank text both hash as an empty line');
ok(transcriptBasis([]).n === 0 && sameBasis(transcriptBasis([]), transcriptBasis(undefined)), 'an empty transcript equals no transcript');

console.log(`\n${pass} checks passed`);
