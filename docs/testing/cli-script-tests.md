# Testing the command-line scripts in `accuracy/`

Most scripts in `accuracy/` are small command-line programs: they read files named on the command line, print a result
and exit. They export nothing, so a test cannot import them. The tests below run them as a child process, inside a
scratch folder, and check what they print and what they write. No network, no audio and no model are needed for the
scripts covered here.

| test | script | what it checks |
|---|---|---|
| `tests/accuracy-score-cli-test.mjs` | `accuracy/score.mjs` | the counts printed for a known pair of texts, an exported transcript scored on its words only, `--terms`, `--diff`, and the usage message with too few arguments |
| `tests/accuracy-make-index-test.mjs` | `accuracy/make-index.mjs` | which files become items in `index.json` (audio with a `.ref.txt`), their order, and the optional meta and turns files |
| `tests/accuracy-copy-testset-test.mjs` | `accuracy/copy-testset.mjs` | the folder tree is copied to `<out>/accuracy/testset`, the default folder is `dist-eval`, and a missing test set does not fail |

## The pattern

```js
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cwd = new URL('../', import.meta.url);                 // the repository root
const dir = mkdtempSync(join(tmpdir(), 'score-'));           // scratch files go here, never into the repository
try {
  writeFileSync(join(dir, 'ref.txt'), 'the cat sat on the mat');
  const run = spawnSync(process.execPath, ['accuracy/score.mjs', join(dir, 'ref.txt'), join(dir, 'hyp.txt')], { encoding: 'utf8', cwd });
  // run.status, run.stdout and run.stderr are what the script did
} finally { rmSync(dir, { recursive: true, force: true }); }
```

- Use `process.execPath` (the Node that runs the test), not `node` from the path.
- A script that works on paths **relative to where it runs** (`copy-testset.mjs` reads `accuracy/testset` and writes
  into the folder it is given) is run with `cwd` set to the scratch folder and the script named by absolute path
  (`fileURLToPath(new URL('../accuracy/copy-testset.mjs', import.meta.url))`), so a test can never copy or overwrite
  anything in the real repository.
- Check `status` as well as the output: the scripts exit 1 for a usage error.
- Remove the scratch folder in `finally`, so a failed check leaves nothing behind.

## What is left out, and why

The other scripts in `accuracy/` (`diarize-eval.mjs`, `diarize-run.mjs`, `diarize-diff.mjs`, `seek-eval.mjs` and the
scripts that build on them) need recorded audio on the machine and run a speech model, so they are not part of
`npm test`. Their guide is [../ACCURACY-SCRIPTS.md](../ACCURACY-SCRIPTS.md); the functions they share with the app
(`src/lib/metrics.js`, `accuracy/lab/metrics.mjs`) are tested by importing them.
