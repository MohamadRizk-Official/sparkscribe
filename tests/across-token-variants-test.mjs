// tokenizeAcross, renderAcross and renderAcrossStreaming (src/lib/across-refs.js): the spellings of a recording or speaker reference that become {{R1}} tokens, references the model was never given, repeated titles and names, and tokens cut off while streaming.
import assert from 'node:assert/strict';
const A = await import(new URL('../src/lib/across-refs.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const labels = new Set(['R1', 'R2']);
const speakers = new Set(['R1.S1', 'R2.S1']);
const tok = (s, o = {}) => A.tokenizeAcross(s, { labels, speakers, ...o });

ok(tok('see {R1}, [[R2]] and {{ R1 }}') === 'see {{R1}}, {{R2}} and {{R1}}', 'single braces, double brackets and spaced braces all become {{R1}} tokens');
ok(tok('R1.S1 agreed; R2.S1 disagreed; R2.S9 unknown') === '{{R1.S1}} agreed; {{R2.S1}} disagreed; R2.S9 unknown', 'a bare speaker code becomes a token only when that speaker exists');
ok(tok('{{R7}} and {{R7.S1}} and {{R1.S5}}') === 'a recording and a speaker and a speaker', 'a label or speaker the model was not given becomes "a recording" or "a speaker"');
ok(tok('as in R1 and R2:45 and R2.c5') === 'as in {{R1}} and R2:45 and R2.c5', 'a bare label becomes a token, but citations (R2:45) and concept references (R2.c5) are left alone');
ok(tok(null) === '' && tok(undefined) === '', 'no text gives an empty string');

const titles = new Map([['R1', 'Lecture 2']]);
ok(tok('R1 (Lecture 2, Oct 1)', { titles }) === '{{R1}} (Oct 1)', 'a title the model repeated is dropped but the extra detail stays');
ok(tok('R1 (Lecture 2)', { titles }) === '{{R1}}', 'a repeated title with nothing else leaves just the token');
ok(tok('R1 (other)', { titles }) === '{{R1}} (other)', 'brackets that are not the title are kept');
ok(tok('Lecture 5 (R2) said') === 'Lecture 5 said', 'a label in brackets after a title is removed');
ok(tok('Lecture 5 (R9) said') === 'Lecture 5 (R9) said', 'but not when that label is unknown');
ok(tok('Speaker {{R1.S1}} spoke; the speaker {{R1.S1}} too') === '{{R1.S1}} spoke; the speaker {{R1.S1}} too', 'the word "Speaker" before a token is dropped, except after "the"');

const names = new Map([['R1.S1', 'Maya']]);
ok(tok('{{R1.S1}} (Maya) spoke', { names }) === '{{R1.S1}} spoke', 'a name repeated in brackets right after its token is removed');
ok(tok('{{R1.S1}} (Other) spoke', { names }) === '{{R1.S1}} (Other) spoke', 'a different name in brackets is kept');

const show = { title: (l) => ({ R1: 'Lecture 2', R2: 'Intro' })[l], speaker: (c) => ({ 'R1.S1': 'Maya' })[c] };
ok(A.renderAcross('{{R1}} said {{R1.S1}} and {{R2.S1}} and {{R9}}', show) === 'Lecture 2 said Maya and a speaker and a recording', 'tokens show the current title or name, and a neutral word when unknown');
ok(A.renderAcross('{{R1}} (Lecture)', show) === 'Lecture 2', 'brackets that the title already says are not shown twice');
ok(A.renderAcross('{{R1}} (Oct)', show) === 'Lecture 2 (Oct)', 'brackets with new information stay');
ok(A.renderAcross(null, show) === '', 'null text renders as empty');

ok(A.renderAcrossStreaming('so {{R1', show) === 'so ' && A.renderAcrossStreaming('so {{R1.S', show) === 'so ', 'a token that has only partly arrived is hidden');
ok(A.renderAcrossStreaming('so {{R1}}', show) === 'so Lecture 2', 'a finished token is shown');
ok(A.renderAcrossStreaming('use {x', show) === 'use {x', 'an opening brace that cannot be a token is left as text');

console.log(`\n${pass} checks passed`);
