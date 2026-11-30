# Mascot behaviour (`src/mascot/mascot.js`, `src/mascot/bus.js`)

The mascot is a small 3D audio companion that lives along the bottom edge of the page. The model is drawn by
[mascot-stage.md](mascot-stage.md) and animated by [mascot-motion.md](mascot-motion.md); `mascot.js` is its "mind": a
state machine, a task runner for multi-step behaviours, walking, throw physics, climbing, getting up, autonomy and the
reaction to app signals. Everything runs locally, with no network and no sound.

`mountMascot({ page })` takes `page` as `home`, `library`, `transcript` or anything else (`other`). Only one instance
ever exists: a second call returns the first.

## When it does not appear
- **Phones**: at a width of 767 px or less (`PHONE_Q`) `mountMascot` returns `null` and nothing is added to the page.
- **Off**: the preference `sparkscribe.mascot` (`MASCOT_KEY` in `src/lib/prefs.js`) has three values, `on`, `quiet` and
  `off`. The mode is read with `getMascotPref()`.
- **Reduced motion**: with `prefers-reduced-motion: reduce` the mascot stays still.
- It never moves while the user types or reads, and is quiet in dialogs and quizzes.

## What it does
- **The speaker is its eye**: it looks at the cursor, at a file being dragged, at the progress panel and similar. The
  body stays put unless the mascot decides to move. To move, it looks first, turns to face the way it goes, then walks or
  runs; the feet follow the distance travelled so they do not skate.
- **On its own**, every 8 to 20 seconds and often doing nothing: look around, tap a foot, stretch, sit, take a few
  steps, wander, inspect the upload panel, look at the page, climb a screen edge and hang there, dance.
- **Grab and throw**: it tumbles, bounces off the edges and lands upright, tilted or on its side. From its side it gets
  up by itself.
- Touch screens (hover-less or coarse pointer, or narrower than 640 px) get a smaller body and a `m-touch` class.

## Where it stands
- The floor is the bottom of the window. The fixed audio player counts as part of the floor: where it sits under the
  mascot, the mascot stands or peeks on the player's top edge, so it never covers a playback control. When the player
  opens under it, the mascot walks out of the way. It re-measures the player every 400 ms and on resize.
- With a player open, it keeps to the player's right.
- Its "home" is next to the page's content column, not a fraction of the window, so zoom or a wide screen does not
  leave it far from everything. On touch screens home is the right edge.
- Its size follows the window height (15 % of it, between 100 and 132 px; 72 px on touch screens). Device pixel ratio is
  capped at 1.5 because sharper antialiasing cost four times the pixels for no visible gain at this size.
- Position and travel are remembered with `sparkscribe.mascot.pos` and `sparkscribe.mascot.travel`.

## Signals from the app (`src/mascot/bus.js`)
App code calls `mascotSignal(type, detail)`, which dispatches a `sparkscribe:mascot` event on `window`. The app never
depends on the mascot: with none mounted, or with it off, nothing listens, and a failure to dispatch is swallowed.

`mascotTravel()` stores a timestamp in `sessionStorage` right before the app navigates to another page, so the mascot
runs in from the left on the next page instead of simply reappearing.

Signal names used by the app today:

| area | signals |
|---|---|
| upload and transcription | `file-accepted`, `working`, `stage`, `transcribe-done`, `results-shown`, `reset`, `error` |
| summaries and notes | `think-start`, `think-done`, `think-error` |
| Ask | `ask-start`, `ask-done`, `ask-error` |
| quizzes and cards | `quiz-start`, `quiz-next`, `quiz-correct`, `quiz-done`, `quiz-end`, `flashcard-flip` |
| audio and search | `audio-play`, `audio-pause`, `search-found` |
| attention | `look` |
