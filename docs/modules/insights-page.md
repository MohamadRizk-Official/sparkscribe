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

## Ask tab

One conversation per page, shown newest at the bottom. Each turn is a question and its answer.

- **Starter questions** (`STARTERS`) depend on the recording type, for example meetings offer "What decisions were made?"
  and lectures "Was anything mentioned about the exam?". Once playback is past zero a further starter appears:
  "Explain the part at m:ss more simply".
- **Input**: a textarea limited to 500 characters that grows up to 140 px. Enter sends, Shift+Enter adds a line, and an
  IME composition never sends. The unsent draft is kept while the tab is redrawn (`st.askDraft`).
- **Asking** (`ask`): ignores an empty question or one sent while another is still being answered, records consent, and
  then calls `askQuestion` with the recording id, the question and a playback time. The playback time is passed only when
  the question refers to the part being played (`refersToPlayback` in `src/lib/segments.js`, for example "this part" or
  "right now"); otherwise it is `null`.
- **While waiting**: the status first shows "Finding the moments that answer this…" (`searching`) and then the answer
  streams in word by word. Redraws are batched to one per animation frame.
- **When it fails**: the turn shows an error box with a retry button that asks the same question again. An error whose
  code is `not_configured` marks AI as not set up on this deployment.
- **Finished answers** are added to the thread with their line references and a `found` flag, tagged with the content
  version (`sourceVersion`) they were answered from, so an answer made before the transcript was edited can be told apart.
- **Citations**: each numbered citation opens a popover (a bottom sheet at 640 px wide or less) listing the cited moments
  with time, speaker and the sentence that best matches the claim. Choosing a moment shows it in the transcript and
  plays from just before it when the audio is on this device. Escape, a click outside, or the same number closes it.
- **Across recordings**: a link opens `/across?ids=<id>`. On a plan without the `across_ask` feature the link opens the
  Thunder upgrade dialog instead of a page that would refuse.

## Loading and generating

- **Loading** (`ensureLoaded`): needs a saved recording id and a signed-in user. It fetches the stored state once
  (content version, analyses, earlier questions, Create results); a repeat call does nothing unless forced. Anything
  that was still `generating` when the page opened is polled again. A failed load is kept as a state error and shown by
  the gate instead of the panel.
- **Automatic generation** (`maybeAuto`): after a fresh transcription on the live page, once consent exists, the overview is
  made without a click, and the type-specific insights too when a recording type was chosen up front. It runs at most
  once per transcription.
- **Generating** (`generate(kind, { force })`): one request per kind and recording type at a time (a second click while one
  is busy is ignored). The result is stored in the page state; if the server answers `generating`, the page polls.
- Results are keyed by kind and recording type, so changing the type shows (or creates) a different set of notes
  without discarding the first.
- **Stale results**: when the transcript text or speakers are saved again, `transcriptChanged` re-fetches the state and
  results made from the older text are marked out of date (the exports call them "(out of date)").

## Create tab

`renderCreate` hands the panel to the tools UI (`createToolsUI` in `src/insights/tools.js`). Opening Create also asks the
server once per recording per page to build the recording's study map in the background (`prepareStudyMap`), so a quiz
or flashcards started next skip that step. This is only a head start: if the request fails it is ignored and the tools
build the map themselves.

## What the returned object offers

`mountInsights` returns the hooks the host page calls:

| member | purpose |
|---|---|
| `showTab(name)` | switch tab |
| `setTranscription()` | a transcript was saved or opened: clear everything and load what exists for it |
| `transcriptChanged()` | text or speakers were saved: fetch the new content version so stale banners appear |
| `refresh()` | redraw the current tab |
| `openTool(kind)` | open a Create tool and show the Create tab |
| `reset()` | forget all results and return to the Transcript tab (a new recording) |
| `openExport(preselect)` | the page's own Export button; works signed out (transcript only) and adds saved results once loaded |
| `refreshType()` | redraw the recording-type control after the page re-rendered its header |

A click on a numbered citation opens its sources popover; a click on an element with `data-seek` calls `ctx.seek`.

## Summary tab

- **Before anything exists**: an intro card with a "Summarize" button. It mentions chapters only for recordings of
  `CHAPTER_MIN_S` or longer. A privacy line explains that the text is created once from the transcript and saved with it.
- **The overview** shows "The short version", the key points with a count, and the chapters (each a button that seeks to
  the chapter's first line, labelled with its time; a chapter whose start line no longer exists is skipped).
- **A failed update keeps the previous summary** on screen, with the error and a retry beside it. A stale summary (made
  from older text) shows an out-of-date box with a refresh action.
- **Detailed summary** is on demand and only offered once the overview is ready (or one already exists). It is made per
  recording type, so the heading carries the type's label when the type is not `general`. Its open or closed state is
  remembered while the page is open.

## Export from this page (no AI)

`openExport(preselect)` builds the export dialog's list from what the page has already loaded, in the browser; nothing
is requested from the server. The sources are:

- **Original transcript** and **Clean transcript** (hesitations removed with `cleanText`). Consecutive lines by the same
  speaker are joined under one `[m:ss] Speaker` heading.
- **Summary** (overview plus detailed summary), **Notes** (topic notes and structured sections, in the same order as the
  tab) and, for podcast, interview and general recordings with an overview, **Episode notes**: summary, chapter
  outline, takeaways and quotes word for word, put together from results that already exist.
- One entry per ready Create tool result. Flashcards and quizzes made before study engine 2 are kept and listed as
  "(earlier version)"; results made from older text are labelled "(out of date)".
- Results that store speaker codes have them replaced by each speaker's current name when exported; results already
  resolved are not renamed a second time.

The Export button works signed out too (transcript only); saved results are added once they have loaded. The dialog
itself is described in [export-dialog.md](export-dialog.md).
