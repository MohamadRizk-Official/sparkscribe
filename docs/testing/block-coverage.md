# Finding lines no test runs (block coverage)

[finding-untested-code.md](finding-untested-code.md) lists **functions** that no test calls. That misses the more common
hole: a function that is called, but whose `catch` block, `if` branch or early return never runs. V8 also reports those, as
nested ranges with a count of 0. This page turns them into line numbers.

The idea is small: for each source file, mark every character that was executed in **any** test process, then print the
lines that are almost entirely unexecuted.

## Steps
1. Run the suite with coverage on, from a clean checkout, and write the files outside the repository:
   ```bash
   rm -rf /tmp/cov && NODE_V8_COVERAGE=/tmp/cov npm test
   ```
2. Save this as `/tmp/blk.mjs` (outside the repository) and run `node /tmp/blk.mjs` from the repository root:
   ```js
   import { readdirSync, readFileSync } from 'node:fs';
   const D = '/tmp/cov';
   const root = 'file://' + process.cwd() + '/';
   const cov = new Map();
   for (const f of readdirSync(D)) for (const r of JSON.parse(readFileSync(D + '/' + f)).result) {
     if (!r.url.startsWith(root) || r.url.includes('node_modules') || r.url.includes('/tests/')) continue;
     const u = r.url.slice(root.length).split('?')[0];          // some tests import a module with ?case=1
     let src; try { src = readFileSync(u, 'utf8'); } catch { continue; }
     let entry = cov.get(u);
     if (!entry) { entry = { src, hit: new Uint8Array(src.length) }; cov.set(u, entry); }
     const flags = new Uint8Array(src.length);
     // ranges are listed outer first; a nested range overrides the one around it
     for (const fn of r.functions) for (const rg of fn.ranges) flags.fill(rg.count > 0 ? 1 : 0, rg.startOffset, Math.min(rg.endOffset, src.length));
     for (let i = 0; i < flags.length; i++) if (flags[i]) entry.hit[i] = 1;   // covered in any process counts
   }
   for (const [u, { src, hit }] of cov) {
     if (!/^(src\/(lib|engine|insights)|server|api)\//.test(u)) continue;
     let off = 0; const miss = [];
     src.split('\n').forEach((line, i) => {
       const t = line.trim(); let total = 0, none = 0;
       for (let j = 0; j < line.length; j++) if (line[j] !== ' ') { total++; if (!hit[off + j]) none++; }
       off += line.length + 1;
       if (t && !t.startsWith('//') && total && none / total > 0.8) miss.push(i + 1);
     });
     if (miss.length) console.log(u, miss.length, miss.slice(0, 25).join(','));
   }
   ```
3. Read the lines it prints. A run of consecutive line numbers is usually one `catch`, one `if` branch or one function.

## Reading the result
- **A file with hundreds of lines** (`src/insights/tools.js`, `src/engine/diarize.js`) is mostly browser-only or model-only
  code (see the table in [finding-untested-code.md](finding-untested-code.md)); skip it.
- **A handful of lines inside a tested file** is the useful kind. Examples found this way: the part-by-part analysis of a
  very long recording in `server/ai/service.js`, the cache-hit and damaged-cache paths of `src/engine/fetch-model.js`,
  the account-sync branch of `src/lib/prefs.js` and the `AI_USAGE_LOG` file output in `server/ai/usage.js`. Each now has a
  test (`tests/long-recording-parts-test.mjs`, `tests/fetch-model-cache-test.mjs`, `tests/prefs-account-sync-test.mjs`,
  `tests/usage-log-file-test.mjs`).
- The threshold (more than 80% of the characters on a line unexecuted) hides lines that are only partly run, such as a
  ternary whose second arm never runs. Lower it to see those, and expect noise.

## Caveats
- Coverage URLs can end in a query string, so strip it before reading the file (the script does).
- It says a line ran, not that anything checked the result. Open the test before assuming a branch is verified.
- Keep `/tmp/cov` and the script out of the repository: some tests read the repository, and a stray file there can change
  what they see.

## Run of 2026-12-13: what was left in the pure server and library code
A run with the script above, ignoring the browser-only and model-only files from the table in
[finding-untested-code.md](finding-untested-code.md), left these places in code that plain Node can reach. The ones marked with a test
have one; the rest are listed so the next run starts from them.

| where | what was not run | now |
|---|---|---|
| `src/engine/speaker-words.js` `splitLine` | the loop that merges pieces shorter than `minWords` and rejoins neighbours of one person | `tests/speaker-words-split-merge-test.mjs` |
| `server/db.js` `settleAi` | the once-only warning when `AI_LIMITS_REQUIRED=1` and no secret is set | `tests/db-settle-secret-warning-test.mjs` |
| `server/ai/mock.js` | the `definitions`, `exam_points`, `meeting_recap`, `action_plan` and `study_guide` answers | `tests/mock-provider-task-shapes-test.mjs` |
| `server/ai/service.js` `generateDetailedSummary` | the whole function (a detailed summary through `generate`) | `tests/service-detailed-summary-test.mjs` |
| `server/ai/service.js` | the coverage pass `fillCoverage` that runs only while less than 150 s of the budget is used; the `prepareStudyMap` failure branch | not yet |
| `server/ai/studyrun.js` | trimming a quiz that came back with more items than asked for; the second check of items marked for re-checking | not yet |
| `server/ai/across.js` | the keyword-expansion call for recordings longer than 40 words; the failure branch of the combined guide | not yet |
| `server/db.js` `startArtifact` | the update of an existing, unchanged artifact row (compare-and-set on `updated_at`) | `tests/db-start-artifact-claim-test.mjs` |

The two files with the most unexecuted lines, `src/engine/diarize.js` and `server/billing/service.js`, are the model and
Stripe calls described in the other page; their pure helpers are tested.
