# `POST /api/across`

Source: `api/across.js`. Questions and study guides across several of a user's recordings (the "Thunder" plan). Logic is in `server/ai/across.js` and `server/ai/service.js`.

`POST` only. The body's `ids` is read as an array and cut to the first **50** entries; anything that is not an array is `[]`.

| `action` | returns |
|---|---|
| `status` | `{ recordings: [{ label, id, title, createdAt, duration, hasSummary, hasMap }], limits }` |
| `ask` | Server-Sent Events: `names`, `status`, `delta`, `done`, `error` |
| `guide` | `{ item, saved }`, or `409 needs_maps` with `details.needs` listing recordings to prepare first |
| `history` | `{ sets }`: the selections that have saved work, newest first |
| `thread` | `{ items }`: saved answers and guides for this selection, newest first |
| `delete` | `{ deleted: true }` |
| anything else | `400 bad_request` "Unknown action." |

`guide` takes `focus`: only the exact string `"exam"` selects the exam focus; everything else is `"balanced"`. `ask` and `guide` also take a `requestId` (used to save the result once).

## Plan checks
Asking and creating guides need Thunder. The check runs on the server before anything is read (`403 plan_required`). Saved work stays readable and deletable on every plan.

## Streaming only when the answer is ready to stream
For `ask`, the SSE headers are sent lazily, by `begin()`, on the first event (or just before `done`). Everything that can fail before the model runs, the plan check above all, therefore comes back as a plain JSON error with a real status code. After streaming has begun, errors are sent as an `error` event and include `details` when the `AIError` carries them.

## Row Level Security
Every recording is read as the signed-in user, so ids that are not theirs simply do not exist: `404` with `details.missing`.

## What a request looks like on the wire (checked with the mock AI provider)
**`ask` stream.** Events arrive in this order: `status {status: "searching"}`, `names {titles, speakers}`, `status {status: "answering"}`, then
many `delta {text}`, then one `done`. `names` maps the labels the answer text uses (`R1`, `R2.S1`) to recording titles and speaker
names, so the page can show names while the text is still arriving. `done` is `{ item, saved, ... }`: the saved item has `kind: "ask"`,
the `question`, and `content: { answer, refs }`, where each ref names its recording (`label`, `transcriptionId`, `title`) and the line. A
failure after the first byte is an `error` event (`{ error, message }`, plus `details` for a known error) with HTTP status 200, because the
headers have already gone; a failure before that is plain JSON with its own status.

**Search words.** When the chosen recordings hold **more than 40 lines in all**, one small extra model call (`across:keywords`) widens the
search words before the answer is written; at 40 or fewer the answer is the only model call. If the keyword call fails, the question's own
words are still used. (Both calls show up as `[ai-usage]` lines with their `task`; see `tests/across-keywords-step-test.mjs`.)

**`guide`.** Needs each recording's own study map. Maps are made by `POST /api/tools { action: "prepare" }`, which the Create tab sends
when it opens; without them the answer is `409 needs_maps` with the recordings still to prepare. The guide it returns is
`{ item: { kind: "guide", question: null, content }, saved: true, dropped }` where `content` has `overview`, `themes` (each with `title`,
`summary`, `recordings`, a `comparison` only when it spans two or more recordings, and `sources` giving label, recording id, title,
concept, line, start and `available`), `definitions`, `recurring` (the number of themes that span more than one recording) and `focus`.
A failed model call is `502 ai_error` "The combined study guide couldn't be written. Try again." with the provider's own text never
passed on, and nothing is saved, so the history count does not change. The `requestId` is used to save the result once, but only when it is a UUID: the same UUID sent twice saves one guide
(the second request is not saved again and comes back with the first one's item `id`); anything else that is not a UUID is replaced by a fresh id, so each such
call saves its own guide (see `tests/api-across-guide-flow-test.mjs`).
