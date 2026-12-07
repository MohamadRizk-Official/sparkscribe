# Home page: the transcript view (`src/main.js`)

How a fresh transcript is drawn and clicked on the home page, before it is opened from the library. The saved-recording page
has its own copy of much of this ([transcript-page.md](transcript-page.md)); the two intentionally look the same. No test
covers it (needs a DOM); the helpers it calls do (`continuationMarks`, `splitSentences`, `cleanText`).

## Original and Clean (`setView`, `lineText`)
The toggle switches `state.view` and redraws at the same scroll position. In **Clean**, each line goes through `cleanText`
(filler words and stutters removed); results are cached per distinct line text (`cleanCache`) so toggling is instant. Clean is
display, copy and export only; the lines in `state.lines` and the copy saved to the library are never changed.

## Blocks (`groups`, `renderTranscript`)
- Consecutive lines by the same speaker form one block with an avatar (initials), a speaker button ("Change speaker") and a
  timestamp button (plays the block's first line).
- Text direction is decided **per block**: right-to-left when it has more Arabic/Hebrew-range letters (U+0590–U+08FF) than Latin,
  Latin-extended or Cyrillic ones. This works for mixed recordings.
- Each line is a paragraph (`p.seg`), each sentence a span (`.snt`, numbered `data-k`) that is its own click target. Lines the
  model was unsure about get `uncertain` (shown underlined with dots, with a tooltip "low model confidence, worth
  double-checking"). A speaker change inside a sentence adds the `cut` and `cont` classes ("…" at the cut, from
  `continuationMarks`); the words are unchanged.
- Search highlights wrap matches in `<mark>` inside the escaped sentence text; the query is regex-escaped (`escRe`) so
  characters like `(` or `.` are searched literally, case-insensitively. The count reads "N match(es)".
- An empty result reads "No speech was recognised in this file."
- After drawing, the active-line state resets and the line at the current playback time is highlighted.

## Clicking and playing
- A click on a paragraph or sentence plays from there, **unless text is selected** (so copying a passage never starts audio).
- `playParagraph(i, k)` times the paragraph first if it has not been word-timed yet (about a second at most), and **the latest
  click wins** if several arrive. It starts just before the first word (`timing.startOf`, see [sentence-timing.md](sentence-timing.md))
  and pins the paragraph highlighted through the short lead-in (from 0.1 s before the start until 1 s after the later of the
  line start and the click time). Seeking elsewhere (`seek` without `keepPin`) clears the pin.
- `lineAt(t)`: the line being spoken is found by binary search as the last line whose `start <= t + 0.05`; if `t` is more than
  1.5 s past that line's `end` there is no active line (`-1`). A pinned line wins while the pin is valid.
- Follow: when on, the active line is scrolled into view while playing, but not for 4 seconds after the person scrolled by hand.

## Renaming and "who said this" (block menu)
Clicking a name opens a menu: **Edit name…** first (not for Unknown), "This part was said by" with the other known speakers,
**Someone new** and **Unknown**. `editSpeakerName` asks for a name (max 60 characters); an empty or unchanged name does
nothing. **Someone new** (`newSpeaker`) creates a speaker with the next free "Speaker N": one higher than any "Speaker N"
used by a current name **or** an original label, so a name is never reused. Every change re-renders and schedules a sync of the
saved copy ([home-save-flow.md](home-save-flow.md)).
