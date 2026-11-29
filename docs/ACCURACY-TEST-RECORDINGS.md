# Generated accuracy recordings

Two folders under `accuracy/` build test recordings from text-to-speech, so the checks can be repeated with no private
audio. All output goes to `accuracy/testset/`, which is git-ignored. Both generators need Windows PowerShell with
`System.Speech`; the Node steps are deterministic (seeded). Text-to-speech is much easier than real speech, so absolute
WER on these sets says nothing about real-world accuracy; they are for regression checks.

## "Never invent words": `accuracy/regression/`

```
powershell -ExecutionPolicy Bypass -File accuracy/regression/generate.ps1
```

`generate.ps1` makes a few speech pieces (a normal paragraph, "No, no, no", "very, very important", "Hmm, let me think",
"I will call you back later tonight"). `build.mjs` then combines them with room tone, noise, tapping and humming into
16 kHz mono 16-bit WAV files with a `.ref.txt` and `.meta.json` each.

Everything that is not speech has an **empty reference**, so any word the engine prints there counts as an insertion.
The meta file marks those items `nonSpeechOnly: true`.

| id | content |
|---|---|
| `normal_speech` | normal English speech over room tone |
| `silence` | 10 s of room tone |
| `background_noise` | 12 s of noise only |
| `tapping` | 10 s of taps on a table |
| `humming` | 8 s of humming |
| `thinking_sounds` | "mmm" sounds, then speech |
| `no_no_no` | legitimate repetition that the clean view must keep |
| `very_very` | an emphasised repeated word |
| `low_volume` | the normal speech, 30 dB quieter |
| `speech_then_silence` | speech, then 20 s of silence |
| `pause_then_speech` | a 15 s pause, then speech |
| `noise_while_speaking` | noise under speech at about 5 dB signal-to-noise |
| `speech_then_taps` | speech, then tapping (the voice-note pattern) |
| `speech_then_hum` | speech, then humming |

The room tone is very quiet pinkish noise rather than digital zero, so "silence" resembles a phone recording.

## Synthetic conversations: `accuracy/synthetic/`

```
powershell -ExecutionPolicy Bypass -File accuracy/synthetic/generate.ps1
```

`manifest.json` lists four voices (A and C use the David voice, B and F the Zira voice, with different rates and pitch)
and the clean items, each with its lines, speaker count and category. `generate.ps1` speaks them and then runs
`degrade.mjs`, which writes degraded copies named `<id>-<suffix>`.

Clean items: `two_speakers_clean`, `vocabulary_names`, `fast_speaker`, `three_speakers`, `lecture_long`,
`one_speaker_pitch_word`, `one_speaker_variations` and `two_speakers_interjections`.

Variants in the manifest (the source items are named in its `from` list): `noisy` (10 dB signal-to-noise, from
`two_speakers_clean` and `lecture_long`), `quiet` (gain of -32 dB), `phone` (telephone-style filtering), `echo`, `car`
(low rumble plus noise at 18 dB), and `clipped`. `degrade.mjs` uses a fixed noise seed and simple filters, so a
rebuild gives the same files. After generating, run `node accuracy/make-index.mjs accuracy/testset/synthetic` so the
eval page can list them.
