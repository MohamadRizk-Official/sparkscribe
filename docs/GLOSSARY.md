# Glossary

Words that are used in the code and docs with a specific meaning. Each entry links to the guide that explains it in
detail.

| term | meaning |
|---|---|
| **segment / line** | one timestamped piece of a transcript: `{ id, start, end, speaker, text }`. The `id` is the line number that citations point at (`[12]`). |
| **Unknown** | the speaker label for speech the detector could not attribute to a person (`UNKNOWN` in `src/engine/diarize.js`). It is never counted as a person. |
| **dominant speaker / "the lecturer"** | the one speaker who says nearly everything in a recording. Study items write them as "the lecturer" instead of a speaker code. See [study-item-guards.md](modules/study-item-guards.md). |
| **speaker code** | `{{S1}}`, `{{S2}}`, … in AI output. The page replaces each code with the speaker's current name, so renaming a speaker needs no new generation. See [speaker-refs.md](modules/speaker-refs.md). |
| **basis** | a small fingerprint of a transcript, `{ n, text, parts }` (line count, a hash of the words, a hash of who said what). Two bases that match mean a stored AI result is still valid even if the version number changed. |
| **grounding** | checking model output against the transcript before it is stored or shown: citations must point at real lines, quotes must appear word for word, and items without valid lines are dropped. See [grounding.md](modules/grounding.md). |
| **full vs retrieval mode** | how Ask chooses what to send. A short transcript (about 7000 tokens or less) is sent whole (`full`); a longer one is searched and only the best passages go to the model (`retrieval`). See [retrieve.md](modules/retrieve.md). |
| **chunk** | a run of consecutive lines (at most 75 seconds or 170 words) that retrieval scores as one unit. |
| **study map** | the list of topics and concepts of a recording, built section by section and stored with the result so flashcards, quizzes and the study guide share the same concepts. See [studymap-pipeline.md](modules/studymap-pipeline.md). |
| **concept** | one idea in the study map, with an importance (`core`, `supporting`, `minor`), a clarity (`unreliable` concepts are never tested), a stance (`own`, `attributed`, `criticized`, …) and the lines that explain it. |
| **Across** | questions and combined study guides over several recordings at once (2 to 12). Recordings are labelled `R1`, `R2`, …. See [across-selection-and-saved-items.md](modules/across-selection-and-saved-items.md). |
| **Focused Review** | after a quiz, the concepts the learner missed are listed in one of four states (`review`, `reviewed`, `cleared`, `check`) and can be practised again. See [focus-review.md](modules/focus-review.md). |
| **SRS** | spaced review of flashcards: a rated card comes back after 1, 3, 7, 16, 35 or 80 days. See [srs.md](modules/srs.md). |
| **meter** | the per-request usage record for AI calls (tokens, latency, estimated cost). It never contains prompts, transcript text or answers. See [ai-usage.md](modules/ai-usage.md). |
| **capability / entitlement** | what a plan is allowed to do on the server (for example follow-up practice needs a higher tier). See [entitlements.md](modules/entitlements.md). |
| **mock provider** | the local stand-in for the AI (`AI_PROVIDER=mock`), ignored on production. Used for testing without an API key. |
