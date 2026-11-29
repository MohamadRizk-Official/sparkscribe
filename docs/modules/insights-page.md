# Result-page tabs (`src/insights/insights.js`)

`mountInsights` builds the tabs of a result page: **Transcript**, **Summary**, **Notes**, **Ask** and **Create**, plus
the recording-type control in the page header. It is used by the live result page (`src/main.js`) and the saved
transcript page (`src/pages/transcript.js`). The transcript is the source of truth: everything on the other tabs is
generated from it on request, stored with it, and every reference points back to a real line and timestamp.

The module imports the browser DOM, Supabase and the API client, so it is not unit-tested under plain Node. The
data it shows is shaped by tested modules: `src/lib/segments.js`, `src/lib/speaker-refs.js`, `src/lib/tool-settings.js`,
`src/insights/answer-format.js` and `server/ai/prompts.js`.

## What the page supplies: `ctx`

`mountInsights({ tabBar, transcriptEls, host, ctx })`. `tabBar` holds the tab buttons, `transcriptEls` are the existing
elements that make up the Transcript tab, and `host` is where the other panels are inserted. `ctx` is a set of hooks:

| hook | returns / does |
|---|---|
| `getId()` | the saved transcription id, or `null` |
| `isSignedIn()`, `signIn()` | whether the user has an account; `signIn` is optional |
| `getSegments()` | `[{ id, start, end, speaker, text }]` |
| `seek(seconds)`, `playbackTime()` | move playback; the current time or `null` |
| `getRecordingType()`, `setRecordingType(type)` | the recording type or `null`; saves a new one |
| `duration()` | recording length in seconds |
| `savedNote()` | saved-note HTML, or `null` |
| `typeSlot()` | the element that holds the compact recording-type control |

## Constants worth knowing

- `CONSENT_KEY` is `sparkscribe.aiConsent`. Starting a generation records consent; it is kept in
  `localStorage` (reads and writes are wrapped so a blocked storage cannot break the page).
- `POLL_MS` is 3000: while a result is still being generated, its state is fetched again every 3 seconds. Polling gives
  up after 150 seconds.
- `CHAPTER_MIN_S` is 8 minutes (480 s): the Summary intro only mentions chapters for recordings at least this long.
- Automatic generation (`ctx.autoGenerate`) only runs when consent has already been given.
