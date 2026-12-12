# Writing flashcards and quiz questions (`studyItems`, `followupQuestions` in `server/ai/studyrun.js`)

How a flashcard set or practice quiz is produced once the study map exists (see [studymap-pipeline.md](studymap-pipeline.md)),
and how the extra questions for a learner's wrong answers are made. Written from the code; the scripted-AI tests are
`tests/study-items-flashcards-test.mjs`, `tests/study-items-quiz-test.mjs` and `tests/followup-questions-test.mjs`.

## `studyItems({ kind, tool, db, transcriptionId, segments, speakers, basis, ctx, call, started })`
`kind` is `flashcards` or `quiz`; `tool` is the entry in `server/ai/tools.js` (`itemsKey` is `cards` or `questions`).

1. **Map**: `studyMap` reuses a stored map or builds one. The result says whether it was reused.
2. **Selection**: `selectConcepts(map, ctx.count, { focus })` picks the concepts. A few **spares** (a quarter of the count,
   rounded up) are selected too, so an item the writer skips or a check drops is replaced without another round of calls.
3. **Batches**: selected concepts plus spares are sorted by their first line and cut into batches of **2**. Each batch is
   written and checked at the same time as the others. A mixed quiz may contain at most two true/false questions in all:
   one each in the first two batches (`tfLimit`).
4. **Write**: one `<task>:write` call per batch, with only the lines that explain its concepts (plus a little context;
   gaps are shown as `…`). Items that come back without lines inherit their concept's lines, then grounding drops anything
   that points at a line that does not exist. For quizzes, `pickTrueFalse` makes about half of the true/false answers False.
5. **Validate**: `tool.validate` (the checks in [study-validation.md](study-validation.md)) per batch.
6. **Check**: one `<task>:verify` call per batch. Items the check repaired are checked once more (`:recheck`) with no
   further fixes allowed. Two safety rules:
   - after **200 seconds** since `started`, the check is skipped and the batch ships unchecked (`verify_skipped`);
   - if the check call **throws**, flashcards and short-answer questions are kept, but multiple-choice and true/false
     questions are **dropped** (`verify_failed`, `ambiguous_dropped`): unchecked options are never shipped.
7. **Trim and order**: more items than asked for? Spares go first, then the last ones. The final list is ordered by first
   line and validated again as a whole (duplicates across batches, the count).
8. **Names**: a name in an item that the transcript never contains gets a caution ("Spelled differently in the
   transcript: …") and counts as `unseen_names`.

The returned `content` has the items (under `cards` or `questions`), the `map`, `coverage` and `quality`.
`coverage.topics` and `core` come from the selection; `topics_covered` and `missing_topics` are recomputed from the
items that were actually kept. `quality` carries the drop reasons, `map_reused`, `sections` and `selected`.

## `followupQuestions({ concepts, map, segments, speakers, ctx, existing, call })`
New questions on the same ideas for a learner who got some wrong ([focus-review.md](focus-review.md)). No map is built.
- Questions already seen on these concepts (`existing`, matched by concept id) are listed in the writer's instructions
  under "never reword these", and any near-duplicate that still comes back (`sameQuestion`) is dropped **before** any
  check is paid for.
- One write call and one check call; a repaired question gets one more re-check.
- If the check call throws, **nothing** is returned (an empty list): unchecked choices are never shipped.
- Every returned question carries `followup: true`.

## The re-check of a repaired item, as tested
`tests/study-recheck-paths-test.mjs` follows one flashcard that the first check re-words (`fixed_question`):
1. The repaired card is sent for **one** more check (`<tool>:recheck`), which accepts no further fixes.
2. Confirmed by the re-check → shipped with its new wording.
3. The re-check throws, comes back with no verdict for the card, or finds it unsupported → the repaired card is **not**
   shipped and is counted in `quality.recheck_dropped`. Cards the first check left alone are unaffected.
4. The re-check only runs if less than 240 seconds have passed since the request started (the first check is skipped
   from 200 seconds on). If the first check took the time up, the re-check is not even attempted and the repaired card is
   dropped rather than shipped unchecked.
A failed re-check logs `[study] recheck failed: …`, so that line in a test's output is expected.
