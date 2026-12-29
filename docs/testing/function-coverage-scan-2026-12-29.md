# Function coverage scan, 2026-12-29

The result of running the method in [finding-untested-code.md](finding-untested-code.md) on the code base as it stood on
2026-12-29 (about 530 scripts in `npm test`). It lists the named functions in `src/` and `server/` that no script calls,
and says why each group is out of reach for a plain Node script. None of these is a bug.

One detail worth knowing when you repeat the scan: some tests import the same file several times with a different query
string (`?case=3`, `?second`) to get a fresh copy of its module state. Each copy appears in the coverage data as its own
file, so a function can look uncalled in most copies and still be covered in one. Strip the query string before
grouping (`url.split('?')[0]`) or the list is several times too long.

## What is not called, and why

| file | uncalled functions | why a Node script cannot reach them |
|---|---|---|
| `src/lib/captcha.js` | the Turnstile loader and the widget handle (`loadTurnstile`, `render`, `reset`, `retry`, `remove`, `take`, `settle`, `isCaptchaRejection`) | they need the Cloudflare script and a real widget on the page |
| `src/engine/diarize.js` | the first speaker model's pipeline (`diarize`, `segmentChunks`, `embedVoices`, `clusterVoices`, `labelVoices`, `verifySpeakers`, `smoothSpeakers`) | they run an ONNX model on audio |
| `src/lib/sentence-timing.js` | the click-to-time machinery inside `createSentenceTiming` (`ensureWorker`, `pump`, `activate`, `observe`) | they start a Web Worker and watch the page with an observer |
| `src/home/exam.js` | `renderExamCard`, `examDialog`, `loadCourse` | page and dialog markup; the planning functions beside them (`buildPlan`, `pace`, `parseTopics`, `daysUntil`) are tested |
| `src/pages/account.js` | `render`, `act`, `waitForActivation` | the account page itself; `meterHtml` is tested separately |
| `src/insights/tools.js`, `src/insights/export.js` | `createToolsUI`, `openExportDialog` | dialogs and card lists in the page |
| `src/lib/account.js` | `mountAccountMenu`, `loadProfile`, `initialsOf` | the header menu; `initialsOf` is not exported, so only the menu can reach it |
| `src/engine/word-timing.js` | `loadTiming` | downloads and starts the word-timing model; `timeClip` is tested with a stand-in model |
| `src/electric/*.js`, `src/mascot/model.js`, `src/audio.js` | observers, passive listeners and progress callbacks | browser APIs the stand-ins do not provide |
| `server/ai/service.js` | `transcriptHeader` and `fillCoverage` | not exported, so only a full generation reaches them |
| `server/ai/studyrun.js`, `server/ai/tools.js` | `tfKeyOf`, `beforeGrounding` | closures created while a run is being built |

## Reading the table

- A function that is not exported can only be covered through its caller. The cheapest gap to close is one where the
  caller is exported and has no test that reaches the branch. In this scan no exported pure function was left
  uncalled, which is why the remaining list is made of page code, model code and unexported helpers.
- Page code (`mountAccountMenu`, `renderExamCard`, `createToolsUI`) needs a browser to run; the browser suite is
  described in [browser-e2e-suite.md](browser-e2e-suite.md) and is not part of `npm test`.
- Exports whose name no script mentions at all (a faster check than the coverage run): `mountAccountMenu`, `runSpeakerCheck`,
  `loadTiming`, `openExportDialog`, `mountInsights`, `createToolsUI`, `mountDashboard`, `renderExamCard`, `examDialog`.
  Every one is page or model wiring.

## Repeating the scan

Follow [finding-untested-code.md](finding-untested-code.md), with the one change above (group by the file name without its
query string). The run takes a little over three minutes, almost all of it the suite itself.
