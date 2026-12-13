# Testing the AI steps with a scripted `call`

The study and notes code never talks to a model directly. It receives a function, `call`, and asks it for work:
`call({ task, schema, body, instructions })` resolves to `{ json }`. In production `call` (from `server/ai/service.js`)
adds the transcript header, applies the shared rules and meters the cost. In a test it is a few lines you write, so a
whole generation run (write, check, repair, drop) can be exercised with no network and no cost.

Examples: `tests/followup-questions-test.mjs`, `tests/study-items-flashcards-test.mjs`, `tests/study-items-quiz-test.mjs`.
Other stand-ins (Supabase, `fetch`, the DOM) are in [stand-ins.md](stand-ins.md).

## The pattern
```js
const log = [];
const call = async (req) => {
  log.push(req.task);                       // e.g. 'flashcards:write', 'flashcards:verify', 'quiz:recheck'
  if (req.task.endsWith(':verify')) return { json: { checks: [/* one per item, by index */] } };
  return { json: { cards: [/* what the writer "wrote" */] } };
};
```
- **Branch on `req.task`.** The suffix names the step: `:write`, `:verify`, `:recheck`, and for map building
  `studymap:section` and `studymap:merge`. Asserting on the list of tasks called is how a test proves what was *not* paid for.
- **Throw to simulate an outage.** `throw new Error('down')` inside the verify branch checks the "unchecked choices are
  never shipped" rule. Production code logs `[study] verify failed: …` for this case, so that line in a test's output is expected.
- **Look at `req.body` and `req.instructions`** to prove what the model would have been shown: which lines were excerpted,
  which earlier questions were listed under "don't repeat", whether options were lettered `(A) … (B) …`.
- **Passing checks** need every boolean field of `VERIFY_SCHEMA` (`matches`, `clear`, `supported`, `explanation_supported`,
  `attribution_ok`, `distractors_ok`) set to `true`, `drop: false`, and, for multiple choice and true/false, an
  `option_checks` entry for **every** option marking the right one `yes` and the others `no`. An option that was not judged
  sends the item to a re-check; one that fits as well as the key makes the question ambiguous and drops it.

## The study map without AI calls
`studyMap` reuses a stored map when the database holds a ready engine-3 artifact with the same `basis`
(`{ n, text, parts }`). Give the test a database with only the method it uses:
```js
const db = { async listArtifacts() { return [{ kind: 'study_map', status: 'ready', updated_at: '2026-01-01T00:00:00Z',
  content: { engine: 3, basis, map, quality: { sections: 1 } } }]; } };
```
A concept in `map.concepts` needs `id`, `topic`, `name`, `summary`, `importance` (`core`), `clarity` (`clear`),
`stance` (`own`), `held_by`, and `refs` (line ids that exist in the `segments`). A topic needs `id`, `title`, `importance`.

## Things that look like bugs but are not
- A question whose `concept` is not in the map is not always dropped: an id the model invented can become an `u:…`
  "unmapped" concept and still pass validation (`quality.unmapped` counts them).
- `coverage.core` and `core_covered` describe the **selection**; only `topics_covered` and `missing_topics` are
  recomputed from the items that survived the checks.
- After 200 seconds (`started` older than that) the check is skipped, so a test that passes an old `started` expects
  `verify_skipped` and no `:verify` call.

## The local mock provider's small tasks
Not every test needs a hand-written `call`. With `AI_PROVIDER=mock` (never honoured when `VERCEL_ENV=production`),
`server/ai/mock.js` answers each task deterministically from the transcript lines in the prompt (`[1] 0:05 Alice: …`).
The same prompt always gives the same answer. Several answers contain a **planted flaw**, so the validators and grounding
checks always have something to reject. `tests/mock-provider-task-shapes-test.mjs` pins the small ones:

| task | what the mock returns | planted flaw |
|---|---|---|
| `definitions` | one definition from line 2 | none: the evidence is a sentence that was said |
| `exam_points` | one explicit exam claim, no "worth reviewing" | the evidence has no exam wording, so the exam check must reject it |
| `meeting_recap` | an overview starting `[Mock]`, one topic, every other list empty | the topic starts at line `99999`, which does not exist |
| `action_plan` | two tasks: one open with no owner, one completed in the recording and owned by the first speaker | none |
| `study_guide` | overview, one topic, one concept, definitions, one process, one exam item | a second definition whose evidence nobody said, a one-step process, and an exam claim without exam words |

The larger tasks (`overview`, quiz, flashcards, the grade verdicts, failure injection, streaming) are in
`tests/mock-provider-test.mjs`.
