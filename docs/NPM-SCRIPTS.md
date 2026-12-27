# npm scripts

What each script in `package.json` does and when to use it.

| script | command | use it for |
|---|---|---|
| `npm run dev` | `vite` | Local development. Serves the pages with clean URLs and runs the `api/` functions in the dev server ([BUILD-PIPELINE.md](BUILD-PIPELINE.md)). Needs `.env.local` for anything that talks to Supabase, Stripe or the AI provider. |
| `npm run build` | `vite build` | The production build into `dist/`. On Vercel production it fails while `/privacy` or `/terms` is still a draft. |
| `npm run preview` | `vite preview` | Serves the last `dist/` build locally. |
| `npm run eval:build` | `vite build --mode eval --outDir dist-eval` then `node accuracy/copy-testset.mjs dist-eval` | Builds the accuracy lab (`eval.html`) with its test recordings copied in. Never deployed. |
| `npm run eval:serve` | `vite preview --outDir dist-eval --port 4174 --strictPort` | Serves the accuracy lab on port 4174; fails instead of picking another port if it is taken. |
| `npm run accuracy:score` | `node accuracy/score.mjs` | Scores transcripts against references with the metrics in `src/lib/metrics.js` ([ACCURACY-SCRIPTS.md](ACCURACY-SCRIPTS.md)). |
| `npm test` | many `node tests/<name>.mjs` calls joined with `&&` | The whole unit and wiring suite. Plain Node scripts using `node:assert`; the first failure stops the run. See [TESTING.md](TESTING.md). |
| `npm run test:sql` | `node qa/sql/<name>.test.mjs` calls joined with `&&` | The database suites in `qa/sql/` ([testing/sql-test-suites.md](testing/sql-test-suites.md)). Separate from `npm test`. |

## Running one test

`npm test` runs every script in order. To run just one, call it directly:

```
node tests/srs-test.mjs
```

A test passes when the script exits with code 0 and prints its `checks passed` line.

## Adding a test

1. Create `tests/<name>-test.mjs`. Start it with a one-line `//` comment saying what it covers; that line becomes its
   row in the test index.
2. Append `&& node tests/<name>-test.mjs` to the end of the `test` script in `package.json`.
3. Add a row for it in [testing/test-index.md](testing/test-index.md), in alphabetical order. The test
   `tests/test-index-complete-test.mjs` fails if a script is missing from the index, listed twice, or out of order.

## Why `&&` and not a runner

Every test is an ordinary Node script. There is no test framework: a failing `assert` throws, Node exits non-zero and
the `&&` chain stops. This keeps each test runnable on its own and readable top to bottom. The trade-off is that the
first failure hides any later ones, so run a single test directly while fixing it.
