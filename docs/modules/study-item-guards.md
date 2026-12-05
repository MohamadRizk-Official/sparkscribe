# Study item guards (`server/ai/study.js`)

Small pure functions that decide whether a generated flashcard or quiz question is good enough to keep. They run
after the model has written items and after the lines they cite have been grounded (see [study-validation.md](study-validation.md)
for the full pipeline). None of them calls the AI. Covered by `tests/study-wording-guards-test.mjs`,
`tests/study-attribution-coverage-test.mjs` and `tests/study-shuffle-truefalse-test.mjs`.

## Wording guards
| function | what it decides |
|---|---|
| `isCircular(question, answer)` | the answer adds nothing the question did not already say (compared as stemmed content words) |
| `vagueStart(question)` | the question opens on a bare pronoun it never explains ("What did he say…", "This is…") |
| `restates(explanation, answer, question)` | the explanation is under 20 characters or adds fewer than two new content words |
| `sameQuestion(a, b)` | two questions are duplicates (word overlap of 0.7 or more) unless both name speakers and the speakers differ |

`isCircular` has deliberate exceptions so good items are not thrown away: a plain yes/no or number answer, a short
answer (six words or fewer) to a "term / name / called / known as" question, and picking one of the alternatives the
question itself names ("fixed or flexible?" → "Fixed"). An answer made only of generic words ("different", "important")
and at most eight content words long counts as circular too.

`vagueStart` allows "this" and "that" when they name something ("What does this lecture say?" is fine; "What does this
mean?" is not).

## Speaker wording
When one speaker says nearly everything (the `dominant` speaker), they are written as "the lecturer".
- `lecturerWord(text, dominant)` swaps every `{{S1}}`-style token for the dominant speaker with "the lecturer".
- `dropNeedlessAttribution(text, dominant)` rewrites question text: a leading "According to {{S1}}," becomes "According
  to the lecturer," (the scope stays), a trailing "as explained by {{S1}}" is removed, "what {{S1}} said" becomes "what
  the lecturer explained", and the first letter is capitalised.
- With no dominant speaker both return the text unchanged.

## Attribution (`keepsAttribution(item, concept, dominant)`)
A concept whose stance is `attributed`, `criticized` or `quotation` is somebody's position, so the item must keep who
holds it. It passes when any of these is true:
- the concept has another stance, or no `held_by` recorded;
- a criticized claim is tested as a False true/false item, or answered "No" (testing the rejected claim is the criticism);
- the holder is a participant token (`{{S2}}`) and the item names any participant, or the holder is the dominant speaker;
- the item mentions the holder's name by a short stem (so "Keynes" matches "Keynesian");
- for a criticized stance, the text uses criticism wording (reject, flaw, disagree, refute…).

## Coverage and reuse
- `uncoveredConcepts(concepts, items, { supporting })` lists reliable concepts no kept item tests: core ones only, or core
  first and then supporting when `supporting` is true. Concepts marked `unreliable` are never listed.
- `inheritRefs(items, content)` gives an item with no cited lines the lines of its concept (done before grounding).
- `shuffle(arr, seedText)` is a deterministic shuffle (the same seed gives the same order, the input is not changed).
- `shuffledKeys(n)` returns a balanced True/False list (`ceil(n / 2)` True) in random order, and `pickTrueFalse(items, keyFor)`
  uses it to choose, per true/false item, whether the true or the false version of the statement is asked.
