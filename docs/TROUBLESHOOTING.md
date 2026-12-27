# Troubleshooting

Symptoms people hit while developing or running SparkScribe, what causes them, and the fix. Each answer comes from the
code named in it; where a longer explanation exists it is linked.

## Building and running

**The production build stops with "Production build stopped: privacy.html and terms.html are still a draft".**
The `legal-final-guard` plugin in `vite.config.js` fails a build when `VERCEL_ENV=production` (or `REQUIRE_FINAL_LEGAL=1`)
and `privacy.html` or `terms.html` still contains a `legal-banner` or `legal-flag` marker. Preview builds are not
affected. Finish the text in `docs/launch`, then run `node scripts/build-legal.mjs --final`
([LEGAL-PAGES.md](LEGAL-PAGES.md), [BUILD-PIPELINE.md](BUILD-PIPELINE.md)).

**`npm run dev`: an `/api/...` call answers 500 `{"error":"server_error"}`.**
The dev server loads `api/<name>.js` through Vite and prints the real message in the terminal as `[api] <name>: ...`.
Look there first. The usual cause is a missing server variable: put it in `.env.local` (the names are in
[ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md)). A 404 with an empty body means no file `api/<name>.js` exists.

**Sign-in, Library and Settings account features are missing.**
Without `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` the client is not created
(`isConfigured` is false in `src/lib/supabase.js`). The transcription tool keeps working and the account features hide on
purpose. Set both and restart the dev server; Vite only reads them at start.

**`npm run eval:serve` exits with "port 4174 is already in use".**
The script passes `--strictPort`, so it fails instead of moving to another port. Stop whatever holds 4174, or start it
yourself with another port (`npx vite preview --outDir dist-eval --port 4175`).

## Tests

**`npm test` stopped at the first failure and shows nothing after it.**
The scripts are chained with `&&`. Run the failing file alone while you fix it: `node tests/<name>.mjs`
([NPM-SCRIPTS.md](NPM-SCRIPTS.md)). Then run the whole suite again, since later tests have not run yet.

**`test-index-complete-test.mjs` fails.**
`docs/testing/test-index.md` must have exactly one row for every `tests/*-test.mjs`, in alphabetical order, each with a
description. It names the file that is missing, unknown or duplicated. The row text is the first line of the test's
comment ([testing/test-index.md](testing/test-index.md)).

**A test is not run by `npm test`.**
A new file only runs if `&& node tests/<name>.mjs` was appended to the `test` script in `package.json`.

**A docs test fails after a doc edit.**
Several tests read the docs: link checks, the environment variable list, the API error codes, the browser storage table,
the build and pages docs. Their failure message names the entry that disagrees; fix the doc or, if the code changed on
purpose, the doc that describes it.

## In the browser

**The audio converter says "The download stopped. Check your connection and try again."**
A download that receives no bytes for 30 seconds is cut off (`stallMs` in `src/lib/fetch-progress.js`) instead of
hanging on "Loading…". A slow connection that keeps moving is never cut off. The converter is about 31 MB and is fetched
only for files the browser cannot decode itself ([PUBLIC-ASSETS.md](PUBLIC-ASSETS.md)).

**The page opens in the wrong theme, or a preference "does not stick".**
Preferences live in this browser's `localStorage` (`sparkscribe.theme`, `sparkscribe.mascot`, `sparkscribe.quizSounds`)
and, when signed in, on the account, where the account's value wins on the next sign-in
([BROWSER-STORAGE.md](BROWSER-STORAGE.md), [modules/prefs.md](modules/prefs.md)). In a private window, or with storage
blocked, a choice lasts only for that page. Clearing the three keys resets them to their defaults (Dark, mascot on,
quiz sounds on).

**An AI request fails with a plan or limit message.**
Every failure answers `{ error, code }`. Look the code up in [API-ERROR-CODES.md](API-ERROR-CODES.md). A request that is refused before it starts
(a plan or limit check, for example) uses none of the person's allowance.
