# The first speaker engine: `diarize()` step by step

`src/engine/diarize.js` answers "who spoke when" with the pyannote segmentation model and the WeSpeaker voice-fingerprint model. It is shared by the
transcription worker (`src/worker.js`) and the accuracy lab (`accuracy/diarize-eval.mjs`), so what is measured is what ships. The caller loads
the models and hands them over with `configureDiarizer({ segModel, segProcessor, embModel, embProcessor, Tensor, status, lap, post, … })`.
The second engine (Nemotron) and the way the two results are joined are in [nemotron-diarization.md](nemotron-diarization.md) and
[combine-speakers.md](combine-speakers.md). The small energy helpers it also exports are in [speech-energy.md](speech-energy.md).

`diarize(audio, numSpeakers)` takes 16 kHz mono samples and an optional number of speakers (`0`/`undefined` = find out). It returns
`{ segments, stats }` with `segments = [{ start, end, speaker }]`. Speakers are named `SPEAKER_00`, `SPEAKER_01`, … in order of first appearance, and speech
that could not be given to anybody is `Unknown` (the exported `UNKNOWN`).

## The steps

1. **Segmentation** (`segmentChunks`). The audio is cut into 10 s chunks (the length the model was trained on), the last one zero-padded, and run in
   batches (32 on WebGPU, 8 otherwise). Each chunk comes back as stretches with a *local* label that only means something inside that chunk
   (`SPEAKER_00`, `SPEAKER_01 + SPEAKER_02` for overlap, `NO_SPEAKER`). Progress is reported as "Finding speech…".
2. **Speech the model missed.** `frameEnergy` and `energyRuns` find stretches of clearly loud audio of at least 1 s (`MIN_GAP_SPEECH_S`); `subtract`
   removes what segmentation already covered. What is left is kept as `Unknown` stretches marked `fill: true`, so a laugh or a missed word is
   transcribed and checked later instead of being dropped.
3. **One person.** If `numSpeakers === 1` nothing else is needed: every stretch and every fill is `SPEAKER_00` (`stats.mode === 'single'`).
4. **Voice fingerprints** (`collectVoices`, `embedClips`). For every (chunk, local voice) the parts where that voice speaks *alone* are collected
   (overlap and silence are skipped). A voice with less than 0.5 s of clean speech (`EMB_MIN_S`) gets no fingerprint. Otherwise `clipForVoice`
   joins its stretches into exactly 5 s (cropped, or looped when the voice spoke for less) so the clips can be batched, and the model's output
   is normalised to length 1.
5. **Clustering** (`clusterVoices`). Only fingerprints with at least 1.2 s of speech decide the groups. They are merged by *average linkage* on cosine distance
   (the comment in the code explains why: centroid linkage snowballs everything into one group). With no chosen count the merging stops when the
   closest groups are 0.7 apart (`LINK_DIST`). With a chosen count and too few substantial groups, the merge history is searched for the point where that many
   exist, and used only if the split it undoes is a real voice difference (distance at least 0.5, `K_SPLIT_MIN_DIST`), so one person is never cut in two to reach a number.
6. **Labels** (`labelVoices`). A "person" needs a meaningful share of the speech: 15 s, but at most 15 % of a short recording and at least 1 % of a long one
   (and with a chosen count, at most a third of an even share). Smaller groups are not people: each of their pieces joins the closest person if it is at least 0.25 cosine-similar
   (`ASSIGN_SIM`), otherwise it stays `Unknown`. With a chosen count, the N groups with most speech are the people and the rest are dissolved
   the same way. Pieces too short to fingerprint inherit the label of a voice running across the same chunk edge in the neighbouring chunk. Names follow
   first appearance, and each person gets a centroid (their average voice).
7. **Segments.** Each chunk stretch takes the label of its first local voice (`parts(label)[0]`), so overlap is credited to the first speaker named.
8. **Context smoothing** (`smoothSpeakers`). Runs of one label (gaps up to 0.3 s joined) are re-checked when they are *suspicious*: an `Unknown` run up to 3 s, or a run of up to 1.5 s
   that sits between two stretches of the same other person within 1.5 s. Each gets its own fingerprint (from 0.25 s) and moves only if another speaker
   is at least 0.1 more similar. A voice found only in short moments can become a new person (Auto only) when it has enough speech in total, enough
   share of all speech, and moments that agree with each other (the `NEW_VOICE_*` constants).
9. **Identity verification** (`verifySpeakers`). Runs of one label are cut into windows of about 4 s (stretches under 1.5 s keep their label: too little audio to judge). Each window is compared
   with every person's average voice, built from all that person's windows. A window moves only to a speaker who is at least 0.12 more similar and at least 0.3 similar in absolute terms; a window
   that is below 0.1 similar to its own speaker and to everyone else becomes `Unknown`, because Unknown is better than the wrong person. This is done twice (`VERIFY_PASSES`), recomputing the voices between passes.

`stats` reports what smoothing and verification did (`candidates`, `reassigned`, `newSpeakers`, `pending`, `verify`), and `env.lap(…)` times each stage for the log.

## Things that are easy to misread
- The local labels of step 1 are per chunk. `SPEAKER_00` in one chunk is not `SPEAKER_00` in the next; only step 6 makes labels global.
- All the thresholds are in the constants at the top of the file, chosen on development recordings. They are not user settings.
- `fill: true` stretches are marked so the caller transcribes them as their own clips and requires them to pass the no-speech check.
- The only pure, exported helpers are `frameEnergy`, `energyRuns`, `subtract` and `embedClips` (which needs the embedding model); the clustering and labelling
  functions are not exported, so they are tested through `tests/diarize-embed-clips-test.mjs` and the accuracy lab, not directly.
