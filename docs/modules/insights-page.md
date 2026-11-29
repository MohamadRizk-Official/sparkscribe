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

## Recording type

The page header holds a recording-type control. The types are `general`, `lecture`, `meeting`, `interview`, `podcast`
and `voice_message` (`RECORDING_TYPES` in `src/lib/segments.js`); a stored value that is not one of them is read as
`general` (`normalizeRecordingType`).

When the user has not chosen a type, the page guesses one from the transcript (`detectType`), checked in this order:

1. no lines: `general`
2. 3 minutes or shorter with at most one named speaker: `voice_message`
3. at most one speaker and 10 minutes or longer: `lecture`
4. exactly two speakers, 5 minutes or longer, and at least 12 % of lines ending in a question mark: `interview`
5. three or more speakers: `meeting`
6. anything else: `general`

"Unknown" does not count as a speaker. The duration comes from `ctx.duration()`, or from the last line's end when that is
missing. A type the user picked always wins over the guess, and the control shows whether the current type is automatic.
`podcast` is never guessed; it is only chosen by hand.

## Notes tab

Notes are built from two stored analyses of the recording: topic notes (kind `notes`) and the structured extraction
(kind `insights`). A voice message needs only the structured part; every other type uses both (`NOTES_PARTS`). Topic notes
saved earlier for a voice message still show when nothing else exists.

- **Order**: for interviews and voice messages the structured part comes first; for the others the topic notes do.
- **No duplicates**: when both parts exist, each fact is shown once. `HIDE_SECTIONS` drops structured sections the topic
  notes already cover (lecture: key concepts and important topics; interview: major topics; podcast: main topics), and
  `HIDE_NOTE_TYPES` drops note types that the structured sections show with evidence (meeting: decision, open issue,
  follow-up; lecture: definition, exam; interview: question, response; podcast: takeaway).
- **Section order** per type is fixed by `SECTION_ORDER`; empty sections are skipped. Each section has a label
  (`SECTION_LABEL`), an optional one-line note (`SECTION_NOTE`, for example decisions: "Only where agreement or a
  decision was stated, with the words that show it") and, for some, an accent colour (`SECTION_ACCENT`: actions cyan,
  dates violet, decisions blue, questions pink).
- **Note labels** (`NOTE_TYPE_LABEL`) such as "Said", "Concept", "Decision" appear in front of a note; plain points
  and details get none. Notes of type decision, exam, follow-up and definition always get a timestamp
  (`NOTE_ALWAYS_TIMED`), even when the model did not mark them as key.
- A failed update keeps the previous notes on screen, with the error shown next to them.
- Chips on an item link back to the transcript lines it came from (`ctx.seek`).
