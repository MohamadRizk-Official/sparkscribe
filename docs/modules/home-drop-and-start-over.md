# Home page: dropping a file, leaving and starting over (`src/main.js`)

How a recording gets into the page, which panel is visible, and when the page protects work that would be lost. No test
covers it (needs a DOM and a worker). What happens after a file is accepted is in [home-intake-and-limits.md](home-intake-and-limits.md).

## Ways in
- **Drop on the drop box**: `dragenter` and `dragover` show the "over" state; `dragleave` only ends it when the pointer
  really leaves the box (moving between its own children also fires `dragleave`). Dropping starts the **first** file.
- **Drop anywhere** on the home screen while the drop panel is visible (outside the box too).
- **Click or keyboard**: the box is a button; Enter or Space opens the file picker. After choosing, the input is cleared so
  the same file can be chosen again.
- **Paste** a file (for example from a file manager) while the drop panel is visible.
- "Upload a lecture" buttons elsewhere on the landing scroll to the drop box and open the picker, so the drop card stays the
  one place a recording starts.

Only one file is used even if several are dropped.

## Panels
`show(panel)` shows exactly one of: drop panel, progress panel, results panel, error panel, plan-limit gate panel, and
scrolls to the top. Errors from decoding or from the worker go to the error panel (and the mascot reacts); **Retry** there
restarts the worker (`reset({ restartWorker: true })`).

## Starting over (`startOver` → `reset`)
Two buttons lead here: **Cancel** (during processing) and **New** (on a result).
- If a save is waiting to sync (`pending`), the sync is sent immediately first.
- **Cancel** asks "Stop processing?" only when a run has been going for more than **20 seconds** and has no result yet.
- **New** asks "Start over without saving?" only when there is a transcript on screen that is **not saved** (anything but
  `saved`, `saving`, `syncing` or `pending`): signed out, a failed save, or accounts off. A saved transcript is never
  questioned.
- Declining the confirmation changes nothing.

`reset()` stops a conversion still in progress, pauses and detaches the player and frees the object URL, clears the state,
the timing worker and the save state (bumping the `gen` counter so late answers are ignored), puts the address back to `/`
if it had become `/transcript?id=…`, resets the tabs, the view (Original) and the search box, closes any open menu, shows
the drop panel and tells the mascot.

**The transcription worker is kept** between recordings so the loaded models are reused. It is only restarted to stop a run
in progress, or after an error, and a fresh `detect` message follows so the device chip stays right.

## Leaving the page
A `beforeunload` warning (the browser's generic "leave site?" prompt) appears when there is an unsaved transcript, a run
longer than 20 s in progress, or edits waiting to sync. It is skipped when the page is leaving on purpose: the sign-in
hand-off parks the transcript first (`leavingOnPurpose`).

## Landing page extras
- The plan cards read the real plans (`loadPlans`); if none load, the whole section is hidden. Each card links to
  `/pricing#<key>` and shows the name, price (or "Free"), hours of lectures a month and any intro price for the first
  month. There is no "popular" claim: nothing there is based on sales data.
- The example output cards fill in one by one the first time they scroll into view (a quarter visible); with reduced motion
  they are static.
- Drop-box spark animation: once per pointer entry, stronger when a file is dragged in, skipped for touch and reduced motion,
  and paused while the box is off screen or the window is hidden or unfocused.
- The hero word's soft "echo" drifts a few pixels against the mouse pointer (mouse only, fine pointers only, off with reduced
  motion, off when the landing is not showing). The word itself never moves.
- Ambient background light pauses while the tab is hidden. The speaker timeline is redrawn when the theme changes.
