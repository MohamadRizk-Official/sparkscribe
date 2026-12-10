// tokenizeSpeakers (src/lib/speaker-refs.js): a model's written-out speaker mentions become {{S1}} tokens, but only
// where they plainly name a speaker. Real terms that look like codes ("the S1 heart sound") stay as written.
import assert from 'node:assert/strict';
const { tokenizeSpeakers } = await import(new URL('../src/lib/speaker-refs.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const codeOf = new Map([['Speaker 1', 'S1'], ['Grace', 'S2']]);
const tok = (v) => tokenizeSpeakers(v, codeOf);

// ---- bare codes: only where they name a speaker
ok(tok('S1 said hello') === '{{S1}} said hello', 'a code followed by a speech verb is a speaker');
ok(tok('S2: no way') === '{{S2}}: no way', 'a code followed by a colon is a speaker');
ok(tok("S1's idea") === "{{S1}}'s idea", 'a possessive code is a speaker');
ok(tok('S1’s idea') === '{{S1}}’s idea', '…with a typographic apostrophe too');
ok(tok('a point made by S1.') === 'a point made by {{S1}}.', '"by S1" names a speaker');
ok(tok('The S1 heart sound is louder') === 'The S1 heart sound is louder', 'a code in the middle of content ("the S1 heart sound") stays as written');
ok(tok('flip switch S1 first') === 'flip switch S1 first', '"switch S1" stays as written');
ok(tok('S3 said x') === 'S3 said x', 'a code that is not one of this recording\'s speakers stays as written');

// ---- braces in the forms a model tends to write
ok(tok('{S1} spoke') === '{{S1}} spoke', 'single braces become the token');
ok(tok('[[S2]] spoke') === '{{S2}} spoke', 'double brackets become the token');
ok(tok('{{ S1 }} spoke') === '{{S1}} spoke', 'spaces inside the braces are removed');
ok(tok('{S9} spoke') === 'a speaker spoke', 'a braced code that does not exist becomes the neutral "a speaker"');
ok(tok('{{S1}}') === '{{S1}}', 'a token that is already right is left alone');

// ---- "Speaker N" labels
ok(tok('Speaker 1 argued') === '{{S1}} argued', 'an automatic label becomes the token');
ok(tok('speaker 1.') === '{{S1}}.', '…whatever the capitalisation');
ok(tok('Speaker 2 agreed') === 'Speaker 2 agreed', 'a label that is not in this recording stays as written');
ok(tok('Speaker 10 and Speaker 1') === 'Speaker 10 and {{S1}}', 'Speaker 10 is not mistaken for Speaker 1');
ok(tok('Grace said it') === 'Grace said it', 'a name the person typed is never searched for: it may be an ordinary name in the content');

// ---- structure
const walked = tok({ quote: 'S1 said hi', text: 'S1 said hi', list: ['S2: yo', { evidence: 'S1: x', other: 'S1: x' }], n: 5, z: null });
ok(walked.quote === 'S1 said hi' && walked.list[1].evidence === 'S1: x', 'quote and evidence fields are verbatim transcript text and are never changed');
ok(walked.text === '{{S1}} said hi' && walked.list[0] === '{{S2}}: yo' && walked.list[1].other === '{{S1}}: x', 'every other string, at any depth, is converted');
ok(walked.n === 5 && walked.z === null, 'numbers and null pass through');
ok(tok('') === '' && tok(null) === null && tok(undefined) === undefined, 'empty values pass through');
const input = { text: 'S1 said hi' };
tok(input);
ok(input.text === 'S1 said hi', 'the input object is not modified');
console.log(`\n${pass} checks passed`);
