// continuationMarks (src/lib/continuation.js), which pairs of lines count as one sentence cut by a speaker change: the timing gap, the same speaker, the end of the first line and the start of the second.
import assert from 'node:assert/strict';
const { continuationMarks } = await import(new URL('../src/lib/continuation.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const line = (start, end, speaker, text) => ({ start, end, speaker, text });
const flags = (m) => m.map((x) => `${x.cut ? 'cut' : '-'}/${x.cont ? 'cont' : '-'}`).join(' ');

ok(continuationMarks([]).length === 0, 'no lines give no marks');
ok(flags(continuationMarks([line(0, 1, 'A', 'x')])) === '-/-', 'one line has nothing to continue');
ok(flags(continuationMarks([line(0, 1, 'A', 'I went to the'), line(1, 2, 'B', 'store yesterday')])) === 'cut/- -/cont', 'a different speaker carrying on a sentence in lower case marks a cut and a continuation');
ok(flags(continuationMarks([line(0, 1, 'A', 'Done.'), line(1, 2, 'B', 'next')])) === '-/- -/-', 'a line that ends a sentence is not cut');
ok(flags(continuationMarks([line(0, 1, 'A', 'and so'), line(1.2, 2, 'B', 'on')])) === '-/- -/-', 'a pause of more than 0.05 s is not a cut');
ok(flags(continuationMarks([line(0, 1, 'A', 'and so'), line(1.04, 2, 'A', 'on')])) === '-/- -/-', 'the same speaker is never marked');
ok(flags(continuationMarks([line(0, 1, 'A', 'and so'), line(1, 2, 'B', 'On')])) === '-/- -/-', 'a capital letter starts a new sentence, so it is not a continuation');
ok(flags(continuationMarks([line(0, 1, 'A', 'He said "go."'), line(1, 2, 'B', 'then')])) === '-/- -/-', 'a closing quote after the full stop still ends the sentence');
const three = continuationMarks([line(0, 1, 'A', 'one of the'), line(1, 2, 'B', 'ones that'), line(2, 3, 'A', 'we like')]);
ok(flags(three) === 'cut/- cut/cont -/cont', 'a sentence passed across three speakers is marked at both cuts');

console.log(`\n${pass} checks passed`);
