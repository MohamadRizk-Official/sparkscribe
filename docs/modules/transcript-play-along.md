# Recording page: play along (`src/pages/transcript.js`)

Clicking a line or sentence plays the original recording from that spot, and the playing line is highlighted and followed.
The audio is **never uploaded**: it is the file kept on this device when the recording was transcribed
(`src/lib/audio-store.js`, IndexedDB), or a file the person attaches on this visit. No test covers the page code;
the timing and storage helpers have their own (`tests/sentence-timing-test.mjs`, `tests/audio-store-test.mjs`,
`tests/breath-envelope-test.mjs`).

## Where the audio comes from
`audioSource` is `'stored'` (kept on this device), `'attached'` (this visit only) or `null`.
- On load, `getAudio(id)` supplies `{ blob, env, align }`; with it the page calls `openAudio(blob, 'stored', env)`.
- With no stored audio the button reads **Attach audio**. Choosing a file calls `openAudio(file, 'attached')`.
- After metadata loads, the attached file's length is compared with the recording's `duration_seconds`. A difference of
  more than `max(3 s, 3 %)` shows a toast ("This file is X long, but this recording is Y, so the timestamps won't line
  up.") and the file is **not kept**. Otherwise, if the keep-audio preference is on (`keepAudioPref()`), it is stored with
  `putAudio` and the source becomes `'stored'`.
- The audio element's `error` event shows a toast that the browser can't play it; the transcript stays usable.

## Loudness envelope and sentence timing
- `env` is a loudness envelope (`envelopeFromSamples`, `src/lib/breath.js`) used to start a line in the pause before its
  first word. Audio kept before envelopes existed gets one built once when the page is idle
  (`requestIdleCallback`, else a 1.2 s timer) and saved with the audio if it is the stored copy.
- `createSentenceTiming` (`src/lib/sentence-timing.js`, see [sentence-timing.md](sentence-timing.md)) knows where each
  sentence starts. `openAudio` calls `timing.prepare()` so paragraphs on screen are word-timed before anyone clicks.

## Clicking (`playParagraph(i, k, sentenceEl)`)
- A click on a `.seg` paragraph does nothing when there is no audio, or while text is selected (so copying works).
- `k` is the sentence number (0 = the paragraph start). A paragraph not word-timed yet is timed first (about a second at
  most); if another click comes in meanwhile, **the latest click wins** (`clickSeq`).
- Playback starts at `timing.startOf(i, k, text)`. The clicked paragraph stays highlighted through the short lead-in
  (`pinned`, from 0.1 s before the start until 1 s after the later of the segment start and the click time); seeking
  elsewhere unpins it.
- The clicked sentence flashes (`snt-on` for 1.9 s).

## Following the active line (`showActiveLine`)
On every `timeupdate`: the active segment is the last one with `start <= currentTime + 0.05` (or the pinned one). Only
the element that changes gets the `active` class. Auto-follow scrolls it to the centre when it is near the top (< 80 px)
or bottom (< 120 px from the edge). Following pauses for **4 seconds** after the person scrolls by hand (wheel, touch or
a navigation key outside the player), and the Follow button toggles it for good.

## `seekTo(seconds, ref, { instant })`
Used by timestamps in Summary, Notes, Ask and Insights, and by opening a link into the recording.
- With audio open: find the segment (`ref` if it matches, else `paragraphIndexAt(seconds)`); a normal seek plays it, an
  `instant` one only moves the playhead.
- Without audio: switch to the Transcript tab, scroll to the line (or the first one at or after `seconds`) and flash it.
