# Home page: the result of a run (`src/main.js`)

What the page does when the worker posts `complete`, and how the speaker list and header are built. The worker side of the
same message is in [worker-messages.md](worker-messages.md). No test covers this code (needs a DOM).

## `onComplete({ lines, language, ms, device, stats, speakerRefine })`
1. The stage becomes `done`, and the model/device combination is remembered as cached (`markCached`), so the next run's
   load step says "Get ready" instead of "First-time setup".
2. **Speakers are named by order of first appearance**: each distinct `speaker` in the lines becomes "Speaker 1",
   "Speaker 2", … and takes the next colour from a ten-colour palette. `Unknown` keeps the name "Unknown" and a grey colour,
   and does not use up a number. Each speaker keeps its `orig` label (the name it started with) for Ask.
3. `state` is extended with the lines, speakers, language, processing time, device and stats.
4. An object URL for the original file is set as the player source (the audio never leaves the device), speed is reset to 1×.
5. The title is the file name without its extension; the waveform is marked done; the mascot is told.
6. After a **900 ms** pause (so the finished bar is seen), the results panel is shown, **unless** the person cancelled or
   started over meanwhile (`state !== shownFor`). Then `renderAll`, the "next steps" card, `autoSave()` (a failure never
   touches what is on screen, see [home-save-flow.md](home-save-flow.md)) and `refineSpeakers` (the page splits lines where
   the speaker changes, once its timing model is loaded) run, and the mascot's `results-shown` signal fires 700 ms later.

## `renderAll`
Removes speakers that no line uses any more, then decides the layout: with **one real voice** (Unknown does not count) the
speaker timeline and sidebar add nothing, so they wait behind a "Speaker details" button (`solo`); with two or more the full
speaker tools show. Then the header, speaker list, transcript and timeline are drawn, and paragraphs on screen are
word-timed before anyone clicks one.

## Header (`renderMeta`)
One quiet line: length, "N speaker(s)", the recording type, then buttons as they apply: **Audio <quality>** (opens the
quality explanation), **N part(s) to double-check** (lines the worker marked `uncertain`; clicking scrolls to the first and
explains that the model reported low confidence for those passages, shown underlined with dots), **Speaker details** (solo
only) and **Details**. Details lists length, speakers ("plus some unclear parts" when Unknown exists), recording type,
language (English only in V1), word count, mode, speech model, how long processing took and on what (graphics card or
processor), audio quality and "Audio: Stays on your device".

## Speaker list
`talkStats()` adds up each speaker's speaking time and number of lines. `speakerOrder()` sorts by speaking time, most
first, with Unknown always last. Each card shows initials (`S1`, `S2`; two letters from a typed name; `?` for Unknown), an
editable name, "time · share % · N parts" and a share bar.
- Typing in the name box renames live (an empty value is ignored and restored on blur; Enter commits), updates the
  transcript and timeline, and schedules a sync of the saved copy.
- The "…" menu offers **Play their first line** and **Merge <name> into…** for every other speaker (`reassign` moves all of
  that speaker's lines).
