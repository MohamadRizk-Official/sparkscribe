# SQL and billing test suites (`qa/sql/`)

The tests in `tests/` never talk to a database. The database rules (row level security, quotas, billing windows,
account deletion) are checked by a second set of scripts in `qa/sql/`, run with `npm run test:sql`. They are not part
of `npm test` because they need extra packages and are slower. They never touch the production database or the
network (one exception, below).

## The isolated database

`qa/sql/pg.mjs` builds a throw-away Postgres that looks like Supabase:

- **PGlite**, Postgres compiled to WebAssembly, running inside the Node process.
- `BOOT`: the roles `anon`, `authenticated` and `service_role` (the last with `bypassrls`), an `auth` schema with
  `users`, `sessions` and `identities`, and `auth.uid()`, `auth.jwt()`, `auth.role()` that read the request's JWT
  claims from a setting, the way Supabase does. `extensions.digest()` is provided through the built-in `sha256()`.
- every migration in `supabase/migrations/` applied in file-name order (`migrationFiles()`), plus, with
  `{ proposed: true }`, the files in `supabase/proposed/`. The two Phase 6 billing migrations are read from the
  `phase-6-billing` branch with `git show` if they are not in the folder yet.

`freshDb({ only, proposed })` returns the database and helpers: `createUser(email)`, `asUser(id, fn)` (runs as the
`authenticated` role with that user's claims, so row level security applies), `asAnon(fn)` and `asService(fn)`.
Switching role and claims is reset afterwards even if `fn` throws. A migration that fails to apply stops the run with
`migration <name> failed: <reason>`.

Install the packages once with `npm ci` inside `qa/sql/` (PGlite, `embedded-postgres`, `pg`, `axe-core`); the folder has
its own `package.json` and its `node_modules` is git-ignored.

## What each script checks

| script | checks |
|---|---|
| `ai-limits.test.mjs` | the AI usage limits: `ai_reserve` per feature, hourly and monthly caps, the server-secret gate (a browser cannot call it directly) |
| `concurrency.test.mjs` | the same limits under real parallel calls. PGlite has one connection, so this starts a throw-away `embedded-postgres` server in a temp folder and deletes it afterwards |
| `account-deletion.test.mjs` | self-service account deletion: what is removed, what is refused, guards |
| `billing.test.mjs` | plans, entitlements, minute metering, the quota, subscription changes, webhook idempotency, the server-secret gate |
| `billing-server.test.mjs` | the Node billing code (`api/stripe-webhook.js`, `server/billing/*`) against PGlite behind a small PostgREST stand-in and a fake Stripe API on 127.0.0.1; webhook signatures made and checked with the real Stripe library |
| `four-tier.test.mjs` | the four-tier migration applied on top of existing accounts, recordings and usage: nothing is lost |
| `flash-intro.test.mjs` | Flash introductory-offer eligibility: per Stripe mode, only the server records a redemption, records go with the account |
| `yearly-billing.test.mjs` | yearly subscriptions get the plan's allowance every billing month; monthly plans and Free are computed as before |
| `unlimited-accounts.test.mjs` | accounts on the allow-list behave as Thunder with no quota; everyone else is unchanged; the list cannot be read by users |
| `course-exams.test.mjs` | exam dates on courses: additive, each student sets only their own course, only the exam columns are writable, rollback keeps every course |
| `study-map-kind.test.mjs` | the `study_map` result kind: the owner can save one, unknown kinds are still refused, nobody can save one on another person's recording |
| `study-intelligence.test.mjs` | the exact queries Ask across recordings and Study Intelligence make, as the user, under row level security |
| `launch-integrity.test.mjs` | the launch-integrity migration and its rollback |
| `rollback.test.mjs` | every proposed migration can be rolled back and applied again on a database with every production migration |
| `stripe-real.test.mjs` | **the one script that uses the network**: real Stripe *test-mode* scenarios (subscriptions, proration, test clocks for renewals) through SparkScribe's own server code |

`npm run test:sql` runs all of them except `stripe-real.test.mjs`.

## The Stripe test-mode script

`stripe-real.test.mjs` refuses any key that does not start with `sk_test_`. Everything it creates is tagged
`sparkscribe_scope=qa-local`, which deployed webhooks ignore (`billingScope` in `server/billing/config.js`), and it
refuses to run if a deployed webhook endpoint does not check that tag. Customers and test clocks are deleted at the
end, and the results are written to a JSON file in the git-ignored `qa/out` folder. See
[billing-server-tests.md](billing-server-tests.md) for how the Node-side billing tests relate to these.

## Writing one

Copy the shape of an existing script: a top comment saying what it covers and how to run it, a `ok(cond, message)`
helper that counts passes, `freshDb()`, users from `createUser`, queries wrapped in `asUser` / `asService`, and a
`rejects(promise, /pattern/, message)` helper for things that must fail. Each check should be about the rule, not
about the migration text, so a rewritten migration with the same rules still passes. Add the script to the
`test:sql` chain in `package.json`; the repository checks in `tests/` do not look at it, so nothing will remind you.
