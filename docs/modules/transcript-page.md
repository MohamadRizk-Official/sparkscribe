# Recording page (`src/pages/transcript.js`)

`/transcript?id=<uuid>` shows one saved recording. This guide covers the page as a whole; the audio side is in
[transcript-play-along.md](transcript-play-along.md) and speaker edits in [transcript-speaker-edits.md](transcript-speaker-edits.md).
No test covers the page itself (it needs a DOM, Supabase and audio); the helpers it uses are tested separately
(`tests/segments-rows-test.mjs`, `tests/continuation-test.mjs`, `tests/clean-filler-test.mjs`, …).

## URL parameters
| parameter | effect |
|---|---|
| `id` | required; must look like a UUID (`/^[0-9a-f-]{36}$/i`), otherwise "That link doesn't point to a transcript." |
| `t` | seconds; opens the page positioned at that moment (negative values clamp to 0) |
| `line` | segment index from a Library search; used with `t` |
| `tab` | `summary`, `notes`, `ask` or `create` opens that tab |
| `tool` | with `tab=create`, `flashcards` or `quiz` opens that tool (the "retake missed questions" link from the study home) |

## Start-up order
1. No Supabase configured → redirect to `/auth`. Otherwise `requireUser()`, then the account menu and mascot are mounted.
2. `getTranscript(id)`. A load error shows "Couldn't load it: …". **No row** shows "It may have been deleted, or it
   belongs to a different account": row-level security returns nothing for other people's recordings, so "not yours" is
   indistinguishable from "does not exist" on purpose.
3. The title is shown and `markOpened(id)` records the visit (this feeds the Library's Recent view and Continue Studying).
4. `segmentsFromRow(row)` returns `{ segments, coarse }`. `coarse` means the recording was saved before line-level
   timestamps existed, so each paragraph is one segment; speaker names are then read-only and a note explains that links
   point at the start of each paragraph.
5. Insights (`mountInsights`: Summary, Notes, Ask, Create, Export) are mounted with a context object. `autoGenerate` is
   `false`: reopening a saved transcript never starts AI work by itself.
6. The saved audio, if this device kept it, is loaded from IndexedDB (`getAudio`).
7. `t`/`line` positioning happens last (instant seek, no playback). With `line`, the segment at that index is used only
   if its start is within 1 s of `t` (and the recording is not `coarse`); otherwise the last segment starting at or before
   `t` is used.

## The header
One line: length, number of speakers (excluding Unknown) and the saved date, a recording-type control and a Details
popover (length, speakers, type, language, word count, saved date, and whether the audio is on this device). Course chips
under the title link to `/library?folder=<id>` and use `courseTone(id)` for their colour.

## The transcript view
- Segments are grouped into blocks of consecutive lines by the same speaker. Each speaker has a colour that stays the
  same across the whole page (ten colours; Unknown is grey `#8a93b9`; renames keep the colour).
- **Original / Clean** toggle: Clean passes each line through `cleanText` (filler words and repeats removed). It changes
  the display, copy and export only; the stored text is never changed.
- A speaker change in the middle of a sentence shows "…" at the cut (`continuationMarks`); the words are unchanged.
- Right-to-left languages (`ar`, `fa`, `ur`, `he`, `yi`, `ps`, `sd`, `ug`) set `dir="rtl"` on each block.
- A saved transcript that is not in the segment format is shown as plain text (`<pre>`) with the toggle hidden.
- Every sentence is its own click target (`.snt`) for play-along.

## Actions
- **Copy** writes the saved text, or the clean version when Clean is on, using the same layout (`[m:ss] Speaker:` header
  then the text). **Export** opens the export dialog with `transcript` or `transcript_clean`.
- **Rename**: inline editing from the pencil or a double-click on the title (max 300 chars). Enter or blur saves, Esc
  cancels, an empty or unchanged name is ignored, and a failed save restores the old title.
- **Favourite** toggles optimistically and reverts on error. **Courses** opens `folderPicker`
  ([library-dialogs.md](library-dialogs.md)). Failing to load favourites and courses never blocks the transcript.
- **Delete** uses `confirmDeleteRecordings(1, title)`; on success it goes to `/library`, on failure the button comes back.
