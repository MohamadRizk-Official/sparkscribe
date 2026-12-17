# What is in `qa/`

`qa/` is everything quality-related that is **not** run by `npm test`. The Node tests live in `tests/`
([test-index.md](test-index.md)); the QA folder holds the browser harness and suites, the database suites, the AI
evaluations, and the written reports from the October 2026 release checks. Nothing in it is part of the built site.

| path | what it is | guide |
|---|---|---|
| `qa/harness/` | the local server that runs the real app and `/api/*` code with a fake user, an in-memory database and the mock AI (`dev-mock.mjs`); the injected browser mock (`browser-mock.js`); the starting recordings (`seed.json`, written by `make-seed.mjs`); a static server that can stall a download (`static-stall.mjs`) | [browser-e2e-suite.md](browser-e2e-suite.md) |
| `qa/e2e/` | the in-page browser suites (`*.e2e.js`), their helpers (`lib.js`, `fixtures-browser.js`), the blank `host.html`, visual audits, and `cpu-only-drive.mjs` | [browser-e2e-suite.md](browser-e2e-suite.md) |
| `qa/fixtures/` | the synthetic recordings for Ask-across tests (`across.mjs`) | [ai-evaluation-scripts.md](ai-evaluation-scripts.md) |
| `qa/sql/` | SQL and billing suites on an isolated Postgres, with their own `package.json`; run with `npm run test:sql` | [sql-test-suites.md](sql-test-suites.md) |
| `qa/ai-eval/` | study-engine evaluation: the fixed recordings, the measures, the runner and the re-scorer | [ai-evaluation-scripts.md](ai-evaluation-scripts.md) |
| `qa/ai-real/` | two budgeted checks of the real model's grounding | [ai-evaluation-scripts.md](ai-evaluation-scripts.md) |
| `qa/unit/` | two small Node scripts run by hand with `node qa/unit/<file>`: `recovery-token.mjs` (the API refuses password-reset sessions, `isRecoveryToken`) and `apply-email-templates.test.mjs` (the email-template script against a local stand-in for the Supabase Management API). Related checks also run in `tests/` | [../auth/README.md](../auth/README.md), [../launch/01-email-delivery.md](../launch/01-email-delivery.md) |
| `qa/out/` | generated output (usage logs, run results, a production build for the legal-page guard). Git-ignored; `tests/ignore-files-test.mjs` checks that it stays ignored | |
| `qa/*.md` | the October 2026 QA reports (below) | |

## Which parts are covered by `npm test`

Some QA code is also imported by tests in `tests/`, so a change to it is caught there:

| QA file | test |
|---|---|
| `qa/ai-eval/metrics.mjs` | `tests/ai-eval-metrics-test.mjs` |
| `qa/ai-eval/fixtures.mjs` | `tests/ai-eval-fixtures-test.mjs` |
| `qa/e2e/lib.js` | `tests/qa-e2e-lib-test.mjs` |
| `qa/fixtures/across.mjs` | `tests/qa-across-fixtures-test.mjs` |
| `qa/harness/seed.json`, `make-seed.mjs` | `tests/qa-harness-seed-test.mjs` |
| the guides to all of the above | `tests/qa-suites-docs-test.mjs` |

The browser suites, the SQL suites, the real-model scripts and the harness server itself are not tested from `npm test`:
they need a browser, extra packages or a key.

## The written reports

These are dated logs from the QA cycle on the `qa/v1-release` branch and the pre-launch work after it. They record what
was tested at the time, on which commits, and what was not verified. They are history, not instructions: branch names,
commit ids and preview addresses in them are as of that date and are not kept up to date.

| file | what it is |
|---|---|
| `qa/PROGRESS.md` | the progress log of the QA cycle: the verified baseline, the phases and what each found; evidence is labelled tested, simulated, inspected or not verified |
| `qa/REPORT.md` | the final report of that cycle (2026-10-12): the verdict, the highest-impact fixes (saved-data corruption, an open redirect after sign-in, the model re-downloading on every visit), the coverage table and the findings |
| `qa/RELEASE-CANDIDATE.md` | the assessment of the release candidate: what would change in production, and the checks still to do |
| `qa/PRELAUNCH.md` | the progress log of the pre-launch development branch; points to the hand-off report in `docs/launch/` |

For the current release steps use [../launch/21-release-runbook.md](../launch/21-release-runbook.md); for what is known to be
wrong right now, [../FOUND-ISSUES.md](../FOUND-ISSUES.md).
