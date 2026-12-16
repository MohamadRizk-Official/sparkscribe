// Speaker references in AI results (src/lib/speaker-refs.js) end to end: codes written by a model are stored as {{S1}} and shown with current names.
// A rename, a merge and lines moved to Unknown all show correctly without regenerating, and quotes stay untouched.
import assert from 'node:assert/strict';
const R = await import(new URL('../src/lib/speaker-refs.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const seg = (id, speaker, text) => ({ id, start: id * 10, speaker, text });
const made = [seg(0, 'Speaker 1', 'Welcome to the call.'), seg(1, 'Speaker 2', 'Thanks, glad to be here.'), seg(2, 'Speaker 1', 'Let us start with budgets.'), seg(3, 'Unknown', '(noise)'), seg(4, 'Speaker 3', 'Fine.')];
const { table, codeOf, shares } = R.speakerTable(made);

ok(Object.keys(table).join() === 'S1,S2,S3' && codeOf.get('Unknown') === undefined, 'speakers get S1, S2, S3 in order of first speech and Unknown gets no code');
ok(JSON.stringify(table.S1.lines) === '[[0,0],[2,2]]' && table.S1.name === 'Speaker 1', 'the table keeps each speaker\'s lines as ranges and the name at the time');
ok(Math.abs(Object.values(shares).reduce((a, b) => a + b, 0) - 15 / 16) < 1e-9 && Math.abs(shares.S1 - 9 / 16) < 1e-9, 'word shares are out of all 16 words: the coded speakers hold 15, the one Unknown word is the rest');
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
ok(R.codedLine(made[1], codeOf, clock) === '[1] 0:10 S2: Thanks, glad to be here.' && R.codedLine(made[3], codeOf, clock) === '[3] 0:30 Unknown: (noise)', 'the model sees codes, and Unknown lines keep the word Unknown');

// what a model might write
const modelOut = {
  summary: 'S1 said hello, and S2 replied. Speaker 3 agreed. Then {S2} added more; [[S1]] asked about S1 heart sounds.',
  items: [{ text: 'by S2', quote: 'Speaker 1 said hello' }],
  note: 'The S9 value is unrelated, as is Speaker 7.',
};
const stored = R.tokenizeSpeakers(modelOut, codeOf);
ok(stored.summary.startsWith('{{S1}} said hello, and {{S2}} replied. {{S3}} agreed.'), 'bare codes before a verb and automatic "Speaker N" labels become {{S#}} tokens');
ok(stored.summary.includes('Then {{S2}} added') && stored.summary.includes('{{S1}} asked'), 'brace and bracket variants are normalised to the same token');
ok(stored.summary.includes('about S1 heart sounds'), 'a code that is plainly a term in the content ("S1 heart sounds") is left alone');
ok(stored.items[0].text === 'by {{S2}}' && stored.items[0].quote === 'Speaker 1 said hello', 'a verbatim quote field is never rewritten');
ok(stored.note === 'The S9 value is unrelated, as is Speaker 7.', 'a code or label with no such speaker stays as written');
ok(R.hasTokens(stored.summary) && !R.hasTokens('S1 and Speaker 1'), 'hasTokens sees only the stored {{S#}} form');

// ---- showing it later
const shown = (content, segs) => R.resolveContent({ ...content, speakers: table }, segs);
const same = shown(stored, made);
ok(same.summary.startsWith('Speaker 1 said hello, and Speaker 2 replied. Speaker 3 agreed.'), 'with nothing changed the original names are shown');
ok(same.items[0].quote === 'Speaker 1 said hello' && same.speakers === table, 'quotes and the table itself pass through untouched');

const renamed = made.map((s) => (s.speaker === 'Speaker 1' ? { ...s, speaker: 'Professor Ahmad' } : s));
ok(shown(stored, renamed).summary.startsWith('Professor Ahmad said hello'), 'renaming a speaker shows the new name everywhere without regenerating');
const merged = made.map((s) => (s.speaker === 'Speaker 2' ? { ...s, speaker: 'Professor Ahmad' } : { ...s, speaker: s.speaker === 'Speaker 1' ? 'Professor Ahmad' : s.speaker }));
ok(shown(stored, merged).summary.startsWith('Professor Ahmad said hello, and Professor Ahmad replied'), 'merging two speakers shows the merged name for both codes');
const lost = made.map((s) => (s.speaker === 'Speaker 3' ? { ...s, speaker: 'Unknown' } : s));
ok(shown(stored, lost).summary.includes('an unidentified speaker agreed'), 'lines moved to Unknown read "an unidentified speaker"');
ok(shown(stored, []).summary.startsWith('Speaker 1 said hello'), 'if its lines no longer exist the name from when it was made is used');
ok(R.resolveContent({ a: '{{S1}}' }, made).a === '{{S1}}', 'a result without a speaker table is returned unchanged');
ok(R.renderSpeakers('{{ S2 }} and {{S9}}', R.speakerResolver(table, made)) === 'Speaker 2 and a speaker', 'spaces inside a token are allowed and an unknown code reads "a speaker"');

console.log(`\n${pass} checks passed`);
