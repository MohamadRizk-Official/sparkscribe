# Worker: Whisper decoding and retries (`src/worker.js`)

How one batch of clips is decoded and how doubtful results are retried. The control logic itself lives in
`src/engine/decoding.js` (`WhisperControl`, `TokenLogprobRecorder`, `compressionRatio`; see [decoding.md](decoding.md),
tested by `tests/whisper-control-test.mjs`). This guide covers the worker code around it.

## `decodeBatch(audio, turns, idx, opts)`
One batched Whisper pass over the turns listed in `idx`.
- **English only.** Language and task are forced token by token: `<|en|>`, `<|transcribe|>`, then `<|notimestamps|>`
  unless `timestamps` is on (the accuracy lab switches it on). Forcing them one at a time lets the no-speech
  probability be read at the first step.
- **Prompt.** `[...vocabIds, <|startoftranscript|>]`. "Important words" become `<|startofprev|>` + the words joined with
  commas (`vocabularyPrompt`), capped at the last 100 tokens (`MAX_PROMPT_TOKENS`); Whisper allows about 224.
- **Token budget per clip**: `ceil(seconds × 7) + 12` (`TOKENS_PER_S`). Fast English speech is 4–5 tokens a second, so
  a clip cannot "say" more than that. `max_new_tokens` is derived from the longest clip in the batch.
- **Features.** `featuresFor` computes the log-mel spectrogram only for the real frames of each clip and fills the rest
  of Whisper's 30 s window with `max − 2`, the value silence normalises to, instead of computing 30 s for a 2 s clip.
- **Reading the output.** Each row is read only up to its own `<|endoftext|>`; Transformers.js keeps generating for
  finished rows until the whole batch ends, and what follows is not transcript (it used to produce "so, so, so…").
  Timestamp tokens are filtered out of the text ids.
- **Loops.** If the control stopped the row as `loop`, the whole run of the repeated unit is cut from the end
  (`tailRepetition`, `cutTextLoop`, `tidyCut`). Otherwise the same word-level check runs for loops the token check did
  not stop, and `tidy` cleans the text. See [loop-detection.md](loop-detection.md).
- **Result per clip**: `text`, `avgLogprob`, `compression`, `noSpeech`, `loop`, `hitLimit` (token budget reached),
  `language: 'en'`.

## Is it speech? (`isNoSpeech`)
A clip yields no text when any of these holds:
- `noSpeech > 0.6` **and** `avgLogprob < -1.0` (OpenAI's rule);
- the stretch was only loud (`turn.fill`) and `noSpeech > 0.5`, or `avgLogprob < -0.5`, or the text is one of the stock
  silence phrases (`HALLUCINATIONS`: "thank you", "thanks for watching", "you", dots, "subtitles by …",
  "please subscribe …");
- the text is a single word with `avgLogprob < -0.7` (a hum decoded as "Oum."; a real "Yes." scores far higher).

large-v3-turbo's no-speech probability is near 0 even for humming, so in Best Accuracy the confidence and stock-phrase
checks are what catch non-speech.

## Does it need a second look? (`needsRetry`)
Never for empty text or for no-speech. Otherwise yes when the clip looped, hit its token limit, has a compression ratio
above 2.4, or an average log-probability below -1.0. A clip under 4 s whose words are all from the "important words" list
(two or more words) is also retried: that is the prompt leaking back, not speech.

## `transcribeTurns`
1. Turns are sorted **longest first** so a batch holds clips of similar length (a batch takes as long as its longest).
2. Every turn is decoded greedily (temperature 0). Progress is reported in seconds of audio done.
3. With `secondPass` (Best Accuracy) the flagged turns are retried, up to three attempts: without the vocabulary prompt
   (only when one was used), then at temperature 0.2, then 0.5. After each attempt, turns that no longer need a retry
   drop out.
4. A retry replaces the first result only if `betterThan` says so: a result with no repetition problem beats one with,
   and only then does the higher average log-probability win. Loops are very confident, so "no loop" must be decided
   before confidence.
5. The function returns `{ results, stats: { retried, improved } }`; the accuracy lab can also pass a `trace` array to
   record every attempt.
