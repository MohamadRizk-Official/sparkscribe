# Home page: file intake and plan limits (`src/main.js`)

What happens between choosing a file and the worker starting. The page code has no test (it needs a DOM and a worker);
the billing it calls is covered in [billing-service.md](billing-service.md) and `tests/billing-client-calls-test.mjs`.

## What a file must be (`fileProblem`)
Checked **before anything is downloaded or decoded**, so a PDF or screenshot gets a clear answer instead of a 31 MB
converter download and "exit code 1". `start(file)` shows the message as a 7-second toast and stops.
| check | message (short) |
|---|---|
| no file, or `size` is 0 | "That file is empty." |
| MIME type does not start with `audio/` or `video/` **and** the name does not match the media extension list | "“name” isn’t an audio or video file…" |
| larger than 4 GB (`4 * 1024 ** 3` bytes) | "…larger than 4 GB, which a browser tab can’t process. Export just the audio…" |

The extension list (`MEDIA_EXT`, case-insensitive): m4a, mp3, mp4, wav, ogg, oga, opus, webm, aac, flac, mov, m4v, mkv,
amr, 3gp, wma, caf, aif, aiff. A file passes if *either* its MIME type or its extension is acceptable, so recordings
with an empty MIME type still work.

## Order inside `start(file)`
1. `fileProblem`. 2. If the build sets `VITE_REQUIRE_ACCOUNT=1` and nobody is signed in, show the sign-in gate (off by
default, as in production). 3. Reset the progress UI, note whether this is a **first run** (the chosen model is not in the
list of cached models, so the load step reads "Set up" instead of "Get ready"). 4. Decode to 16 kHz mono (browser decoder,
or FFmpeg when `?ffmpeg` is in the URL or the file needs it). 5. **Check the plan** with the real duration. 6. Draw the
waveform, build the loudness envelope, and post the `run` message to the worker with `samples.buffer` transferred (see
[worker-messages.md](worker-messages.md)).

After every `await`, the code compares `currentFile !== file` and returns if the person cancelled or started over while it
waited. A `cancelled` decode error is silent; a `converter_unavailable` error is shown as-is (a network problem, not a
problem with the file); anything else says the file may not contain audio.

URL options read here: `?k=N` (expected speakers when the selector is on Auto), `?debug`, `?speakers=v1` (first speaker
model only), `?ffmpeg`.

## Plan limits (`checkQuota(seconds)`)
A recording must fit in the signed-in user's remaining time. The server decides through `/api/billing`
(`action: authorize`), which allows everything while `billing_settings.enforce_quota` is off; the database checks again
when the transcript is saved.
- Signed out and not `REQUIRE_ACCOUNT`: allowed. Nothing is spent because nothing is saved.
- `authorizeTranscription` fails with HTTP 401: allowed (or, with `REQUIRE_ACCOUNT`, the sign-in gate).
- Any other failure (billing unreachable): **allowed**. Transcription is never blocked by an outage; the database still
  checks on save.
- `ok: false` shows a gate (`showGate`) with a title and an explanation, and returns `false`:
  - `limit_reached`: "You've reached your N-hour monthly transcription limit" (paid, with a billing interval) or "You've
    used your N for this month" (Free). Text says recordings and the library are still available, and when time resets
    (Free) or renews (paid).
  - otherwise "Not enough transcription time left": "This recording is about X, but you have Y remaining."
  - If the server names a next plan (`upgradeTo`) and upgrades are available, the gate offers **Upgrade to <plan> · N/month**
    (opens Stripe Checkout via `startCheckout`; the button says "Opening secure checkout…" and becomes "Try again" on an
    error) and a "Compare plans" link.
  - **Back** resets the page.

## The usage line (`refreshUsageLine`)
Shown under the drop zone for signed-in users only: "<Plan> · <used of allowance> used this month|period", plus "Get more
time" when the level is high or "Plans"/"Usage" otherwise (`usageLevel`, `usageText`). Hidden when signed out or when the
status call fails. Refreshed after a recording is saved.
