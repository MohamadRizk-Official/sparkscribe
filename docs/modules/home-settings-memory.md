# Home page: remembered settings (`src/main.js`)

What the home page keeps in the browser between visits, and what it never stores. Everything is best-effort: every storage
read and write is wrapped in `try/catch`, so private mode or blocked storage only means nothing is remembered. No test
covers it (needs a DOM and storage); the account-synced display preferences are a different thing, see [prefs.md](prefs.md).

## Keys
| key | store | holds |
|---|---|---|
| `sparkscribe.prefs` | `localStorage` | `{ v: 2, mode, model, speakers, vocab }` |
| `sparkscribe.modelsCached` | `localStorage` | JSON list of `"<model or mode>|<device>"` keys whose models finished a run here |
| `sparkscribe.volume` | `sessionStorage` | `{ level, muted }` for the player |
| `sparkscribe.nextSteps.done` | `localStorage` | `'1'` once the "Your recording is ready" suggestions were used or closed |

## Preferences (`savePrefs`, load at start)
- `mode` (`fast` or `best`, default `best`), `model` (`''` = automatic, otherwise `tiny`/`base`/`small`/`turbo`), `speakers`
  (`auto`, `off` or a number) and `vocab` (the important words, comma-separated) are saved on every change.
- On load, `mode`, `model` and `vocab` are applied **only when `v === 2`**: older saved settings used model names as
  "accuracy", so those people start on the new defaults. `speakers` is applied whenever present.
- The words list is read with `vocabulary()`: split on commas, semicolons and newlines, trimmed, empty ones dropped, at
  most **60** words.
- The collapsed "Advanced" summary reads e.g. "Auto speakers · 3 important words · Custom model".

## Rename migration
The app was renamed from NeuralScribe. `migrateKey` moves `neuralscribe.prefs` → `sparkscribe.prefs` and
`neuralscribe.volume` → `sparkscribe.volume` once: the value is copied only if the new key is empty, and the old key is
always removed. Nobody loses their mode, speakers, important words or volume.

## "Models already downloaded"
The speech model is downloaded once per mode (or chosen model) and device, then cached by the browser. After a successful
run the page records `<model or mode>|<device>` in `sparkscribe.modelsCached`. The next run with that combination says
"Get ready" rather than "First-time setup", and the speed note stops mentioning the one-time download. Approximate download
sizes used in that note (MB): Fast 200 (GPU) / 110 (CPU); Best Accuracy 600 / 280; plus the speaker double-check 400
(GPU, full precision) / 200 (GPU, half precision) / 105 (CPU), and 190 for the sentence-timing model, which is fetched in
the background after the first transcript. These are estimates for the note, not measurements the page checks.

## Volume
The player volume (0–100, default 100) and mute flag are stored per **tab session**. It only changes how loud playback is;
the samples used for transcription were read from the file before playback and are never affected. Clicking mute when the
level is 0 restores 50; moving the slider to 0 mutes; the `M` key toggles mute.

## The "next steps" card
After the first transcript the home page shows "Your recording is ready. The transcript is step one." with three buttons:
**Get the key points** (Summary), **Turn it into study material** (Create: Quiz · Flashcards · Study guide) and **Ask
anything about it** (Ask). Clicking one opens that tab and scrolls to the tab bar (instantly when the person prefers
reduced motion); the close button hides it. Either way `sparkscribe.nextSteps.done` is set, so the card never returns in
this browser. It is also not shown when there are no lines.

## What is never stored here
The audio, the transcript text and the file name are not written to `localStorage`. A transcript made while signed out can
be parked for up to an hour so it can be saved after sign-in; that is described in [home-save-flow.md](home-save-flow.md).
