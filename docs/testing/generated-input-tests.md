# Tests that generate their own input

Most tests here check one hand-written example per line. A few instead build **many** inputs and check a rule that must
hold for all of them. They are plain Node scripts like the rest of `npm test`, and they are deterministic: the "random"
numbers come from a tiny seeded generator, so the same inputs run every time and a failure can be reproduced.

| test | rule checked over the generated inputs |
|---|---|
| `tests/merge-overlap-roundtrip-test.mjs` | cut a word list into two chunks that share 2 to 7 words; `mergeOverlap` gives the original text back and reports exactly the overlap size |
| `tests/align-words-properties-test.mjs` | `alignWords` maps identical lists to themselves; matches only go forward and always join words that read the same; every word that was heard is found; a word that was not heard is never matched |
| `tests/continuation-invariants-test.mjs` | `continuationMarks` returns one mark per line; each cut is paired with a continuation; cuts only happen between different speakers with no pause; the input is not modified |

## The pattern
```js
let seed = 12345;
const rand = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
```
- Never use `Math.random()`: a failure must come back on the next run.
- Build inputs whose words are **unique** (for example a counter in each word). Otherwise a rule such as "the merged text
  equals the original" can be broken by an honest coincidence, and the test would fail for the wrong reason.
- Count how many generated inputs satisfied each rule and assert the count equals the number of inputs, so the message
  says how many were checked. Add one check that the interesting case really occurred (for example `anyMarked > 0`), so a
  generator that stopped producing cuts cannot make the test pass by checking nothing.
- Keep the loop small (a few hundred inputs): each of these runs in well under a second.

## When one fails
Print the generated input for the first failing case before asserting (the loop index is enough to find it again), copy it
into a normal one-example test, and decide whether the code or the rule is wrong. A real bug is written up in
[../FOUND-ISSUES.md](../FOUND-ISSUES.md) instead of being fixed inside a test.
