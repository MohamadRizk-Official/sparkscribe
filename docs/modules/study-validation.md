# Study item validation and prompts (`server/ai/study.js`)

The model writes flashcards and quiz questions; the server checks every item before the user sees it. Items that fail a
check are dropped and counted in `content.quality`, a map of reason → count (plus `kept`, `over_limit`,
`core_uncovered`, `explanation_removed`, `speaker_reference_fixed`). Both validators return the number of dropped items
(the counters that are not drops are not included). Covered by `tests/study-validate-quiz-test.mjs` (quiz),
`tests/study-test.mjs` (flashcards and helpers) and `tests/study-instructions-test.mjs` (prompts).

## Prompts
- `flashcardInstructions({ count, settings, dominant })` and `quizInstructions(...)`: the count is "a ceiling, not a target". `settings.focus` (`essentials`, `balanced`, `deep`) and `settings.explain` (`helpful`, `every`, `brief`) pick text from `FOCUS` and `EXPLAIN`; unknown values fall back to `balanced` / `helpful`. Quizzes also take `settings.types` (`mixed`, `multiple_choice`, `true_false`, from `QUIZ_TYPES`) and `settings.difficulty` (`harder` or standard).
- `STYLE_RULES` is appended to both: questions are self-contained, test understanding, avoid transcription errors, keep attribution, and claim only what the recording supports.
- `speakerNote({ dominant })`: when one speaker says almost everything they are "the lecturer" (never "According to {{S1}}"); otherwise speakers are named only when it matters, by code in double braces.

## Quiz checks (`validateQuiz`), in order
For each question: `empty` (question under 8 characters, or no answer) → `ungrounded_concept` (the concept was removed by grounding; a concept the model never listed is kept as `unmapped`) → `minor_concept` → `unreliable_source` → `wrong_type` (when a single type was chosen) → `vague` (starts with a bare "he", "it", "this"…). Then by type:

- **multiple_choice**: duplicate options are merged; 3–5 options with exactly one matching the answer (else `malformed`); no "all/none of the above" (`all_none_option`); the correct option may not be at least 1.8× as long as the longest other and 25+ characters longer (`giveaway_length`). Options are shuffled deterministically from the question text, so the order is stable.
- **true_false**: the answer must be true or false (`malformed`), normalised to `True`/`False`. In a mixed quiz only `distinction` or `misconception` skills are allowed and at most two (`trivial_true_false`).
- **short_answer**: answer of at most 120 characters (`malformed`), not `circular`; `accept` keeps up to six trimmed, non-empty alternatives.
- any other type is `malformed`.

Finally: `attribution_lost` (a criticised or attributed position must keep who holds it), `duplicate` (similar to an earlier question, or a third question on one concept), then the explanation is removed if it merely restates the answer. A dominant speaker's code in a question becomes "the lecturer" and counts as `speaker_reference_fixed`. At most `count` questions are kept; the rest are `over_limit`. `core_uncovered` counts core concepts with no question.

## How a true/false question gets its answer (`pickTrueFalse`, `shuffledKeys`)

Asked to vary True and False itself, the writer made nearly every statement False-looking or all of one kind, so the code decides. The writer is told to write each true/false statement as a **true** one (`answer: "True"`) and to add `false_statement`: the same claim made false by one meaningful change.

`shuffledKeys(n)` makes the plan: a list of `n` answers, `True` and `False` alternating and then shuffled, so a set of `n` questions has `ceil(n / 2)` True and the rest False, in random order. `pickTrueFalse(items, keyFor)` then applies `keyFor(item, index)` to each true/false item (the index is the item's position in the whole list):

- key `False`: the question text becomes the trimmed `false_statement` and the answer `False`;
- key `True`: the statement stays as written, with the answer `True`;
- the item is left as written (answer `True`) when there is no usable false version: the answer was not already `True` (any letter case counts), `false_statement` is missing, blank, or identical to the question;
- other question types pass through unchanged;
- `false_statement` is removed from every item, and the input items are never modified.

Covered by `tests/study-true-false-test.mjs` (and one case in `tests/studymap-test.mjs`).
