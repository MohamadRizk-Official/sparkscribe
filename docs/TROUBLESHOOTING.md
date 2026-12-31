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

## Billing

**Checkout answers 503 `payments_unavailable`: "Paid plans aren't available yet. Nothing was charged."**
This is the intended state until three things are true (`paymentsEnabled` in `server/billing/config.js`): a Stripe key that
starts with `sk_` or `rk_` (`test` or `live`), `BILLING_PAYMENTS_ENABLED=1`, and, for a live key only,
`BILLING_LIVE_APPROVED=1`. It is also the answer for an account that is not on `BILLING_CHECKOUT_ALLOWLIST` when that list
is set. The check runs before any Stripe or database call, so nobody is charged. See
[ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md) and [api/billing.md](api/billing.md).

**The Customer Portal answers "Billing isn't available yet. Nothing was charged."**
The portal needs only a Stripe key (plus `BILLING_LIVE_APPROVED=1` for a live key), not `BILLING_PAYMENTS_ENABLED`
(`portalAllowed`). With no Stripe key, or one that is not an `sk_`/`rk_` key, it gives the same answer. An account that
has never paid gets `404 no_billing_account` ("You don't have billing to manage yet."), and so does one whose saved
customer was made in the other mode (test against live).

**Billing answers 400 `bad_origin`: "Billing is not available on this site."**
Stripe sends people back to an address the server builds itself (`appOrigin`): `APP_URL` if it is an `https://` address,
otherwise the request's host, and only for `localhost`, `127.0.0.1`, `sparkscribe*.vercel.app` or `spark-scribe.com`.
Any other host (a custom preview domain, for example) is refused on purpose. Set `APP_URL`, or use one of those hosts.

**The upgrade buttons are missing although payments are on.**
`upgradesAvailable` in the `status` answer is true only when payments are enabled, the account may start a checkout
and **every paid plan** has a Stripe price id in the environment (`STRIPE_FLASH_PRICE_ID`, `STRIPE_BOLT_PRICE_ID`,
`STRIPE_THUNDER_PRICE_ID`). Yearly billing needs the three `..._YEARLY_PRICE_ID` variables as well. A single plan
without its id switches the buttons off for everyone.

**Billing answers 503 `plans_unavailable`.**
The plan table could not be read, or has no plan with a `tier` (retired plans are never offered). The catalogue is cached
for 60 seconds, so a fixed table shows up within a minute ([modules/billing-config.md](modules/billing-config.md)).

## Sign-in and the security check

**The security check box never appears on the sign-in page.**
The check is Cloudflare Turnstile, and it is on only when the build has a public site key (`VITE_TURNSTILE_SITE_KEY`, at
least 10 letters, digits, `_` or `-`). Without one nothing is loaded and no token is sent (`captchaEnabled` in
`src/lib/captcha.js`). The key is read when the build starts, so a new value needs a new build or a restarted dev server.

**"The security check couldn't load. Check your connection (and any content blocker for challenges.cloudflare.com)".**
The script from `challenges.cloudflare.com` did not load within 15 seconds, or failed. A content blocker, a firewall or
being offline are the usual causes; the Content-Security-Policy in `vercel.json` allows that host for scripts and frames
([SECURITY-HEADERS.md](SECURITY-HEADERS.md) describes the header rules). After this error the next attempt loads the script again.

**"The security check is taking longer than usual."**
A form waits only briefly while the check is loading, verifying or renewing an expired token. It never waits on the
"Verify you are human" checkbox: it asks the person to complete it. If the check reports an error or cannot load, the
form sends without a token and Supabase decides, so a failed widget alone does not lock anyone out while Supabase's
CAPTCHA protection is still off ([modules/captcha.md](modules/captcha.md)).

**Google sign-in or a password reset skips the check.**
By design: Google sign-in and setting a new password from a reset link do not need it. It protects email sign-up,
password sign-in, reset and confirmation emails, and the password check before an account is deleted.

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
