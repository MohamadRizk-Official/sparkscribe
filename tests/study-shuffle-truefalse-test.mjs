// Study helpers in server/ai/study.js: shuffle (deterministic), shuffledKeys (balanced), pickTrueFalse (chooses the version asked).
import assert from 'node:assert/strict';
const S = await import(new URL('../server/ai/study.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

const a = S.shuffle([1, 2, 3, 4, 5], 'seed');
eq(S.shuffle([1, 2, 3, 4, 5], 'seed'), a, 'the same seed gives the same order');
eq([...a].sort(), [1, 2, 3, 4, 5], 'a shuffle is a permutation of the input');
ok(S.shuffle([1, 2, 3, 4, 5], 'other').join() !== a.join(), 'a different seed gives a different order');
eq(S.shuffle([], 'x'), [], 'an empty list stays empty');
const src = [1, 2, 3]; S.shuffle(src, 'x');
eq(src, [1, 2, 3], 'the input array is not modified');

eq(S.shuffledKeys(0), [], 'zero keys is an empty list');
for (const n of [1, 5, 6, 10]) {
  const k = S.shuffledKeys(n);
  ok(k.length === n && k.filter((x) => x === 'True').length === Math.ceil(n / 2), `${n} keys: ${Math.ceil(n / 2)} True and ${Math.floor(n / 2)} False`);
}
eq(S.shuffledKeys(4, () => 0).slice().sort(), ['False', 'False', 'True', 'True'], 'whatever the random source, only True and False appear');

const items = [
  { type: 'true_false', question: 'A is B', answer: 'True', false_statement: 'A is not B' },
  { type: 'multiple_choice', question: 'q', false_statement: 'z' },
  { type: 'true_false', question: 'same', answer: 'True', false_statement: 'same' },
  { type: 'true_false', question: 'x', answer: 'False', false_statement: 'y' },
  null,
];
const out = S.pickTrueFalse(items, (q, i) => (i === 0 ? 'False' : 'True'));
eq(out[0], { type: 'true_false', question: 'A is not B', answer: 'False' }, 'asked for False: the false version replaces the question and false_statement is removed');
eq(out[1], { type: 'multiple_choice', question: 'q' }, 'other question types only lose false_statement');
eq(out[2], { type: 'true_false', question: 'same', answer: 'True' }, 'a false version identical to the question is not used');
eq(out[3], { type: 'true_false', question: 'x', answer: 'False' }, 'an item already marked False is left as written');
eq(out[4], {}, 'a null item becomes an empty object');
eq(S.pickTrueFalse([{ type: 'true_false', question: 'A is B', answer: 'True', false_statement: 'A is not B' }], () => 'True')[0].answer, 'True', 'asked for True: the item keeps its text and stays True');
eq(S.pickTrueFalse(null, () => 'True'), [], 'null items give an empty list');
console.log(`\n${pass} checks passed`);
