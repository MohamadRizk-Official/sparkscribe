# What SparkScribe keeps in the browser

Read from `src/`. Everything here stays on the person's own device; none of it is sent to the server by the storage
itself. Keys start with `sparkscribe.`. `tests/browser-storage-doc-test.mjs` keeps this list complete: a key added to
the code without a row here fails the suite.

Every read and write is wrapped in `try/catch`, so a browser that blocks storage (private mode, blocked site data)
still works; a choice then lasts only for that page.

## `localStorage` (stays until cleared)
| key | holds | set by |
|---|---|---|
| `sparkscribe.theme` | Appearance: `system`, `light` or `dark` (default `dark`). Also copied to the account when signed in | `src/lib/theme.js`, `src/lib/prefs.js` |
| `sparkscribe.mascot` | mascot mode: `on` (default), `quiet` or `off`. Also copied to the account when signed in | `src/lib/prefs.js` |
| `sparkscribe.prefs` | the home page's last transcription choices (mode, model, speakers, custom vocabulary), version 2. An older `neuralscribe.prefs` is moved to this key | `src/main.js` |
| `sparkscribe.modelsCached` | a list of speech models already downloaded to this browser, so the page can say so | `src/main.js` |
| `sparkscribe.keepAudio` | `1` (default) or `0`: keep the original recording on this device for playback | `src/lib/audio-store.js` |
| `sparkscribe.quizSounds` | `1` (default) or `0`: quiz sound effects | `src/lib/quiz-sound.js` |
| `sparkscribe.aiConsent` | `1` once the person has agreed to AI processing of a transcript | `src/insights/insights.js` |
| `sparkscribe.nextSteps.done` | `1` once the "next steps" checklist has been dismissed | `src/main.js` |
| `sparkscribe.pendingSave` | an unsaved transcript parked while the person signs in (kept at most one hour; its audio waits in IndexedDB) | `src/lib/transcripts.js` |

## `sessionStorage` (one tab, gone when it closes)
| key | holds | set by |
|---|---|---|
| `sparkscribe.volume` | playback volume. An older `neuralscribe.volume` is moved to this key | `src/main.js` |
| `sparkscribe.mascot.pos` | where the mascot stands, as a fraction of the page width | `src/mascot/mascot.js` |
| `sparkscribe.mascot.travel` | the time the mascot last left a page, so it can walk in on the next | `src/mascot/bus.js` |
| `sparkscribe.mascot.intro` | the time the introduction was shown, so it is shown once per visit | `src/mascot/mascot.js` |
| `sparkscribe.resetLink` | the password-reset link while the person is on the reset form (valid for one hour) | `src/lib/recovery.js` |
| `sparkscribe.resetDone` | a note that a new password was saved, read once by the sign-in page | `src/pages/auth.js` |
| `sparkscribe.verified` | a note that an email address was confirmed, read once by the sign-in page | `src/pages/callback.js` |
| `sparkscribe.consentAt` | the time the terms box was ticked on the sign-up tab before going to Google | `src/pages/auth.js` |
| `sparkscribe.afterUpgrade` | the page to return to after choosing a plan (a same-site path only) | `src/pages/pricing.js` |

## Other storage
- **IndexedDB `sparkscribe-audio`** (store `audio`): original recordings kept for playback, and the audio of a parked
  unsaved transcript under the key `pending` (`src/lib/audio-store.js`).
- **Cache Storage `transformers-cache`**: the downloaded speech models, stored in parts (`src/engine/model-cache.js`).
- **Account metadata** (not the browser): `sparkscribe_mascot` and `sparkscribe_theme` in the signed-in person's auth
  user metadata, so the two preferences follow them to another browser ([modules/prefs.md](modules/prefs.md)).

## What signing out and "forget this browser" remove
- **Sign out** removes `sparkscribe.pendingSave` and its audio, and any `sparkscribe.across.*` keys that older versions
  kept (answers across recordings are now saved to the account).
- **Forget this browser** (`forgetThisBrowser`, used on shared computers and after deleting an account) removes every
  `sparkscribe*` key from both storages **except** `sparkscribe.theme` and `sparkscribe.modelsCached`, which are
  device settings, and deletes all stored original recordings.
