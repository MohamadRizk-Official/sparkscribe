# Home page: timeline, search and speaker splitting (`src/main.js`)

Smaller parts of the results panel that work on `state.lines` (the lines the worker returned). No test covers them (they
need a DOM and a canvas). The speaker menu on the saved-recording page is a separate implementation, described in
[transcript-speaker-edits.md](transcript-speaker-edits.md).

## Speaker timeline (`drawTimeline`)
A canvas with one lane per speaker (`speakerOrder()`: most speaking time first, Unknown last).
- Layout (`timelineLayout`): lane height 14 px, gap 6 px, total height `lanes × 20 − 6`. A 118 px label column shows the
  speaker's colour dot and name (shortened with "…" to fit); under **560 px** wide the label column is dropped (0 px) and the
  lanes use the full width.
- The canvas is sized to the element's CSS width times `devicePixelRatio`, so it is sharp on high-density screens. The lane
  background and the name ink follow the light or dark theme.
- Every line is a rounded bar from `start/duration` to `end/duration` of the lane width, **at least 1.5 px wide** so a very
  short "yeah" is still visible. No glow: positions have to read precisely.
- Click → `seek(timeAt(x), play=true)`; hovering shows the time under the pointer (`m:ss`). The playhead is placed at
  `labelW + t/duration × (width − labelW)`.
- Window resizes are debounced by 120 ms before the timeline (and the progress waveform) are redrawn.

## Search
Typing in the search box (140 ms debounce) stores `state.query` and redraws the transcript with `<mark>` highlights; focusing
it brings the Transcript tab forward. **Enter** moves to the next match and **Shift+Enter** to the previous, wrapping
around, scrolls it to the centre and shows "n / total".

## Reassigning lines
`reassign(pred, to)` sets `speaker = to` on every line the predicate selects (creating the Unknown speaker entry if needed),
re-renders while keeping the scroll position, toasts "Updated" and schedules a sync of the saved copy
([home-save-flow.md](home-save-flow.md)). `reassignGroup` does it for one block of consecutive lines; "Merge X into…" in the
speaker menu does it for all of a speaker's lines. Only the label changes, never the words.

## Splitting lines where the speaker changes (`refineSpeakers`)
The worker may return, next to the lines, a `refine` object: lines where the checked speaker result heard more than one voice,
with the clips to time ([worker-speaker-assignment.md](worker-speaker-assignment.md)). After the transcript is shown the page
asks its timing model for word times (`timing.alignForSpeakers`) and splits those lines:
- Nothing happens if timing fails (`catch → null`), if the person started over (`state !== shown`) or if there are no lines.
- Each line is only split if it is **unchanged** since the worker returned it (same `start`, `text` and `speaker`); an edited
  line is skipped. Lines are processed from the last to the first so earlier indexes stay valid.
- `splitLine` must return at least two pieces, otherwise the line stays as it was.
- Speakers that now appear for the first time get the next "Speaker N" name and colour. Word times cached for a split line
  are forgotten (they no longer fit its first piece), the stats record how many lines were word-timed and split, the panel
  re-renders at the same scroll position and a sync is scheduled.

## Text copy and export (`toTxt`)
The same layout is used for Copy and for the library: first line the file name (or "Transcript"), then
`Length: m:ss · Speakers: A, B` (a dash if none), then one block per run of lines by the same speaker:
`[m:ss] Name:` followed by the lines joined with spaces. Copy and Export follow the view on screen (Original or Clean); the
copy saved to the library is always Original. If the clipboard is refused the toast says "Copy failed — try .txt instead".
