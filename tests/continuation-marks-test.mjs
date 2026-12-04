// Speaker changes inside a sentence (src/lib/continuation.js continuationMarks): a cut and its continuation are marked only when a different
// speaker follows with no pause, the first part does not end a sentence and the next part starts in lower case.
import assert from 'node:assert/strict';
import { continuationMarks } from '../src/lib/continuation.js';

let pass = 0;
const same = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };
const L = (start, end, speaker, text) => ({ start, end, speaker, text });
const N = { cut: false, cont: false };

same(continuationMarks([]), [], 'no lines: no marks');
same(continuationMarks([L(0, 1, 'A', 'I was going to')]), [N], 'a single line is never marked');
same(continuationMarks([L(0, 1, 'A', 'I was going to'), L(1, 2, 'B', 'say that')]), [{ cut: true, cont: false }, { cut: false, cont: true }], 'an unfinished sentence carried on by another speaker is a cut and a continuation');
same(continuationMarks([L(0, 1, 'A', 'I was going to'), L(1.04, 2, 'B', 'say')]), [{ cut: true, cont: false }, { cut: false, cont: true }], 'a gap of 0.04 s still counts as no pause');
same(continuationMarks([L(0, 1, 'A', 'I was going to'), L(1.2, 2, 'B', 'say that')]), [N, N], 'a pause of 0.2 s is not a cut');
same(continuationMarks([L(0, 1, 'A', 'I was going to'), L(0.97, 2, 'B', 'say that')]), [{ cut: true, cont: false }, { cut: false, cont: true }], 'an overlap of 0.03 s counts as no pause');
same(continuationMarks([L(0, 1, 'A', 'Done.'), L(1, 2, 'B', 'say that')]), [N, N], 'a line that ends a sentence is not cut');
same(continuationMarks([L(0, 1, 'A', 'Done?!'), L(1, 2, 'B', 'and then')]), [N, N], '? and ! end a sentence too');
same(continuationMarks([L(0, 1, 'A', 'Done…'), L(1, 2, 'B', 'and then')]), [N, N], 'an ellipsis ends a sentence');
same(continuationMarks([L(0, 1, 'A', 'He said "done."'), L(1, 2, 'B', 'and then')]), [N, N], 'a closing quote after the full stop still ends the sentence');
same(continuationMarks([L(0, 1, 'A', 'I was going to'), L(1, 2, 'B', 'Say that')]), [N, N], 'a next part that starts in upper case is a new sentence');
same(continuationMarks([L(0, 1, 'A', 'I was going to'), L(1, 2, 'A', 'say that')]), [N, N], 'the same speaker carrying on is not a cut');
same(continuationMarks([L(0, 1, 'A', 'we could'), L(1, 2, 'B', 'try'), L(2, 3, 'A', 'again')]), [{ cut: true, cont: false }, { cut: true, cont: true }, { cut: false, cont: true }], 'a middle line can be both a continuation and a cut');

const lines = [L(0, 1, 'A', 'we could'), L(1, 2, 'B', 'try')];
const copy = JSON.stringify(lines);
continuationMarks(lines);
same(JSON.stringify(lines), copy, 'the lines themselves are not changed');

console.log(`\n${pass} checks passed`);
