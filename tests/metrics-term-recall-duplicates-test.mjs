// termRecall (src/lib/metrics.js): how repeated, blank and punctuated terms are counted.
import assert from 'node:assert/strict';
import { termRecall } from '../src/lib/metrics.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const r = termRecall(['Mitosis', 'mitosis', '  ', 'Krebs cycle'], 'the krebs-cycle and MITOSIS');
ok(r.total === 3 && r.found === 3 && r.missing.length === 0, 'blank terms are ignored; the same term in two spellings counts twice');
ok(termRecall([], 'anything').total === 0 && termRecall([], 'anything').found === 0, 'no terms, nothing to find');
const part = termRecall(['alpha', 'beta'], 'alphabet soup');
ok(part.found === 0 && part.missing.join() === 'alpha,beta', 'a term inside a longer word is not a match');
ok(termRecall(['don\u2019t'], "I don't know").found === 1, 'a curly apostrophe matches a straight one');
ok(termRecall(['x'], '').missing.join() === 'x', 'an empty hypothesis misses everything');
console.log(`\n${pass} checks passed`);
