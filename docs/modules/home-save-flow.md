# Home page: saving to My Library (`src/main.js`)

After a transcript is shown, the home page saves it to the signed-in user's library and keeps the saved copy in step with
speaker edits. Everything here is text: the audio stays on this device. The save helpers are described in
[transcripts-save.md](transcripts-save.md); the page code itself has no test.

## State (`save`)
`{ id, clientId, status, error, timer, gen, editedWhileSaving, audioKept }`.
- `clientId` is one `crypto.randomUUID()` per transcript (`saveId()`), kept across retries and the sign-in round trip, so
  a retried save cannot create a duplicate.
- `gen` is a counter bumped by `resetSave()` (start over). Every `await` compares the `gen` it started with; a stale
  answer is dropped, so the screen never shows another recording's state.

`status` values and what the **save bar** shows for them:
| status | bar |
|---|---|
| `signed-out` | invitation: "Keep this recording and unlock the AI tools" with Create free account / Sign in |
| `saving` | "Saving to My Library…" |
| `pending`, `syncing` | "Saving your changes…" |
| `saved` | "Saved to your Library" with a link to the saved copy, and a note: audio kept on this device (so it can play along later) or "transcript text only, audio stays on this device" |
| `error` | "Couldn't save to your library: …" with Retry; the transcript stays and can be exported |
| `quota` | "Not saved: this recording is longer than the transcription time left on your plan…" with See plans |
| `sync-error` | "Couldn't save your latest edits: …" with Retry |

## First save (`autoSave` → `doSave`)
- Nothing happens without Supabase configured or without lines. Signed out → status `signed-out`.
- `doSave` calls `syncNow` instead if the recording already has an id. If a save is already running it returns, so Retry
  while saving cannot insert twice.
- The payload is `{ id, title, durationSeconds, language, text (the original-view text), segments, recordingType }`.
- On success, the original file is stored in IndexedDB under the new id (`putAudio`; never uploaded), the status becomes
  `saved`, and if the page is at `/` the address is replaced with `/transcript?id=<id>` so Back from Pricing or a reload
  returns to the saved recording. Insights and the usage line are refreshed.
- If the person renamed a speaker **while** the first save was running (`editedWhileSaving`), a sync is scheduled right
  after.
- An error whose message contains `quota_exceeded` (the database refused it) becomes `quota`; anything else becomes
  `error` with the message.

## Keeping the copy in step (`scheduleSync` → `syncNow`)
Speaker renames and reassignments after saving are debounced by 1.2 s (`pending`), then `updateTranscriptText(id, text,
segments)` runs (`syncing`). Success → `saved` and `insights.transcriptChanged()` so earlier summaries show as out of date.
Failure → `sync-error`.

## Coming back from sign-in (`resumePendingSave`)
A transcript made while signed out is parked (`peekPending`, kept for up to an hour). It is offered **only** on the explicit
return from sign-in (`/?save=pending`) or when called with `confirmed`; an ordinary visit by whoever uses the browser next
never sees or saves it.
- No session yet: stays parked. A parked transcript made under another account (`pending.owner` differs) is cleared.
- A card asks "Save “title” to My Library? It was transcribed in this browser N min ago." with Discard / Save.
- Saving calls `saveTranscript(pending)`, clears the parked copy but keeps its audio (`clearPending({ keepAudio: true })`),
  re-keys the parked audio to the new id (`rekeyAudio`), and goes to `/transcript?id=<id>`.
- `quota_exceeded` here is final (retrying will not help): the card explains the recording is longer than the time left
  this month and offers **Download text** (a `.txt` named after the title with unsafe characters removed) or Discard.
  It stays parked for the rest of the hour in case time frees up.
- Any other error shows the message with Retry.
