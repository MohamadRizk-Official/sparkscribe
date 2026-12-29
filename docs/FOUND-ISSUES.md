# Found issues

Behaviour noticed while writing tests and docs. These are write-ups only: nothing here has been changed in the app.

## At a glance

Read the numbered section for the code location, a reproduction and the suggested fix. "Affects the running app" means a visitor to the site could see it; the rest are developer tools, comments or documentation.

| # | What | Affects the running app | Impact |
|---|---|---|---|
| 1 | A dropped citation leaves a space before the full stop (Ask) | yes | cosmetic |
| 2 | A `null` or blank entry in `refs` is read as line 0 | only if the model breaks its schema | low |
| 3 | `safeNext` lets `/.//evil.example` through (becomes `//evil.example`) | yes | open redirect after sign-in, the only item here with a security angle |
| 4 | Local dev server loads a fixed, partly outdated list of settings | no (local development) | confusion while testing locally |
| 5 | The course-exams migration does not name its rollback file | no | none on behaviour |
| 6 | `--expect-mode` with no value switches the key-mode check off | no (developer script) | low |
| 7 | `allowance` writes "1 minutes" | not today | none today |
| 8 | A dropped Across citation leaves a double space | yes | cosmetic |
| 9 | `fmtHours` shows "10.0 hours" just under ten hours | yes | cosmetic, rare |
| 10 | `scripts/stripe-test-flows.mjs` uses the old two-plan model | no (developer script) | out-of-date tool and notes |
| 11 | Comments still point at `supabase/proposed/` for moved migrations | no | documentation only |
| 12 | A link type named after an `Object` property (`type=constructor`) shows a button with no text | yes (hand-edited links) | cosmetic, low |
| 13 | `splitSentences` drops punctuation that starts the text or stands alone | yes | cosmetic |
| 14 | `cleanText` leaves `?.` after a removed closing filler; one stutter removed per run | yes (clean view) | cosmetic |
| 15 | A streamed answer ignores its task's `timeoutMs` (Across Ask waits 55 s, not 50 s) | yes | low |
| 16 | A setting given as an array (`{ size: ['more'] }`) is accepted and stored as an array | yes (request body) | low, own recordings only |
| 17 | Saved Across selections list a deleted recording first instead of last | yes | cosmetic (order only) |
| 18 | The yearly-billing migration's timestamp has an impossible hour (`20261017300000`) | no | none today, odd for tools that read the stamp as a date |
| 19 | `splitCitations` leaves a space before punctuation when it removes an invalid citation | yes (Ask answers) | cosmetic |
| 20 | `onnxruntime-web` is imported by app code but not listed in `package.json` | no (builds today) | build risk |
| 21 | `cleanText` turns "uh-huh" into "-huh" and "uh-oh" into "-oh" | yes (clean view) | cosmetic, changes the meaning of an affirmation |

Issues 12 to 16 were found while adding tests on 2026-12-15.

## 1. A dropped citation leaves a space before the full stop

- **Where:** `splitCitations` in `src/lib/segments.js`, used by `groundAnswer` in `server/ai/grounding.js`.
- **What the code says it does:** the comment above the last line of `splitCitations` says the tidy step turns `"Friday [99]."` into `"Friday."`.
- **What happens:** the tidy regex (`/\s+([.,;:!?])/`) runs on each text part on its own. When a citation with no valid ids is removed, the space sits at the end of the part *before* it and the punctuation at the start of the part *after* it, so the regex never sees both.
- **Reproduce:**
  ```js
  import { groundAnswer } from './server/ai/grounding.js';
  groundAnswer('It is due Friday [99]. Done [3].', [3]).answer;
  // "It is due Friday . Done [3]."   (expected "It is due Friday. Done [3].")
  ```
- **Impact:** cosmetic. An Ask answer that cited a line the model was not given shows `Friday .` with a stray space. Answers, citations and the `found` / `unsupported` flags are unaffected.
- **Suggested fix (not applied):** join adjacent text parts before tidying, or trim the end of a text part that is followed by a removed citation and then starts with punctuation.
- **Test status:** the assertion that would expose this was left out of `tests/segments-citations-test.mjs`; the test covers the behaviour that works today.

## 2. A `null` (or blank) entry in `refs` is read as line 0

- **Where:** `cleanRefs` in `server/ai/grounding.js`.
- **What happens:** each ref goes through `Number(r)`. `Number(null)` and `Number('')` are `0`, and `Number(true)` is `1`, and all three pass the `Number.isInteger` check. If the model returns `refs: [null]`, the item is grounded on line 0 instead of being dropped.
- **Reproduce:**
  ```js
  import { cleanRefs, groundStructured } from './server/ai/grounding.js';
  cleanRefs([null, '', true], () => true);   // [0, 1]   (expected [])
  groundStructured({ points: [{ text: 'x', refs: [null] }] }, [{ id: 0, start: 0, text: 'hi' }]).content;
  // { points: [{ text: 'x', refs: [0] }] }   (expected the item dropped)
  ```
- **Impact:** low. The structured-output schema asks for integers, so this only matters if the model breaks its schema. The result would be an ungrounded item that looks grounded on the first line. Quotes and evidence are still checked word for word, so those items are not affected.
- **Suggested fix (not applied):** accept only `typeof r === 'number'` or a non-empty digit string before converting.
- **Test status:** `tests/grounding-extra-test.mjs` does not assert on `null` refs.

## 3. `safeNext` lets `/.//evil.example` through, which becomes the protocol-relative `//evil.example`

- **Where:** `safeNext` in `src/lib/account.js`, used for the `next` parameter in `src/pages/auth.js` and `src/pages/callback.js`.
- **What the code says it does:** "Only ever redirect to a path on this site." It rejects control characters and backslashes, then lets the URL parser decide the origin, and returns `u.pathname + u.search + u.hash`.
- **What happens:** the parser resolves dot segments, so the origin check passes (the resolved URL really is on this site), but the *returned path* is the parser's normalised pathname. For `/.//evil.example` and `/..//evil.example` that pathname is `//evil.example`. Handed to `location.replace(next)`, a path that starts with `//` is read by the browser as a link to another site.
- **Reproduce:**
  ```js
  // in a browser console on the site, or in Node with location = new URL('https://www.spark-scribe.com/')
  safeNext('/.//evil.example');    // "//evil.example"   (expected "/" )
  safeNext('/..//evil.example');   // "//evil.example"   (expected "/" )
  ```
  The same thing in plain Node: `new URL('/.//evil.example', 'https://www.spark-scribe.com').pathname === '//evil.example'`.
- **Impact:** an open redirect after sign-in. A link such as `https://www.spark-scribe.com/auth?next=/.//evil.example` would send the person to `evil.example` once they have signed in (`location.replace(next)` in `src/pages/auth.js` and `src/pages/callback.js`). It cannot read the session. It could be used for phishing from a trusted link.
- **Suggested fix (not applied):** after the origin check, reject (or return the fallback for) any result that starts with `//`, for example `const out = u.pathname + u.search + u.hash; return out.startsWith('//') ? fallback : out;`. Rejecting `.` and `..` segments in the input would also work.
- **Test status:** `tests/account-helpers-test.mjs` covers everything `safeNext` already handles (absolute URLs, `//host`, backslashes, tab/newline tricks, control characters, `javascript:`) and leaves this case out.

## 4. The local dev server only loads a fixed, partly outdated list of server settings from `.env.local`

- **Where:** `SERVER_ENV` and the `/api` middleware in `vite.config.js` (`for (const k of SERVER_ENV) if (env[k] && !process.env[k]) process.env[k] = env[k]`).
- **What the code says it does:** "Server-only settings the /api functions read from process.env. Locally they come from .env.local."
- **What happens:** `npm run dev` copies only the names in that list from `.env.local` into `process.env`. The list still names the old two-plan variables `STRIPE_PLUS_PRICE_ID` and `STRIPE_PRO_PRICE_ID`, and it does not name several settings the server code reads today:
  - the four-tier prices and offers: `STRIPE_FLASH_PRICE_ID`, `STRIPE_BOLT_PRICE_ID`, `STRIPE_THUNDER_PRICE_ID`, their `_YEARLY_` forms and `STRIPE_<PLAN>_INTRO_COUPON` (read by `priceIdFor` and `introCouponFor` in `server/billing/config.js`);
  - `AI_MODEL_TOOLS` (the model for the study tools), `AI_DB_SECRET`, `AI_LIMITS_REQUIRED`, `AI_LIMITS_DISABLED`;
  - `BILLING_LIVE_APPROVED`, `BILLING_CHECKOUT_ALLOWLIST`, `BILLING_SCOPE`, `STRIPE_AUTOMATIC_TAX`, `STRIPE_REQUIRE_TOS`;
  - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and the `AI_MOCK_*` switches.
- **Reproduce:** put `AI_MODEL_TOOLS=some-model` (or `STRIPE_FLASH_PRICE_ID=price_123`) in `.env.local`, run `npm run dev`, and call the tools or checkout route: the setting is not seen, so the built-in default is used and Flash shows as "not available yet". Exporting the same variable in the shell before starting the server does work, because values already in `process.env` are used as they are.
- **Impact:** local development only. Deployments on Vercel read the project's own environment variables and are not affected. The cost is confusion while testing the four-tier billing and the per-task models locally.
- **Suggested fix (not applied):** copy every variable from `loadEnv(mode, process.cwd(), '')` that is not already set (or build the list from the names in `docs/ENVIRONMENT-VARIABLES.md`), and drop the two retired names.
- **Test status:** no test covers the dev-server middleware, so nothing was left out. The full list of variables the code reads is in [ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md).

## 5. The `20261017200000_course_exams` migration does not name its rollback file

- **Where:** the header of `supabase/migrations/20261017200000_course_exams.sql`.
- **What happens:** every other migration from `20261012100000` on says in its header where its rollback is (`supabase/proposed/rollback/<name>.down.sql`). This one does not, although `supabase/proposed/rollback/20261017200000_course_exams.down.sql` exists.
- **Impact:** none on behaviour. Someone reading only the migration would not know a rollback is ready.
- **Suggested fix (not applied):** add the usual "Rollback: …" line to the header. Migrations that were already applied are normally not edited, so a note in `docs/DATABASE-MIGRATIONS.md` (added) may be enough.
- **Test status:** `tests/migration-rollbacks-test.mjs` requires the rollback file to exist for every migration from `20261012100000` on, and requires the header to name the right file only where it names one.

## 6. `--expect-mode` with no value switches the key-mode check off instead of failing

- **Where:** `resolveStripeKey` in `scripts/stripe-key.mjs`.
- **What the code says it does:** `--expect-mode live|test`: "the key must be of that mode"; anything other than `live` or `test` gives `--expect-mode must be live or test`.
- **What happens:** the value is read as `argv[argv.indexOf('--expect-mode') + 1]`. When the flag is the last argument that is `undefined`, which is treated as "no expected mode", so no error is returned and the key is accepted whatever its mode.
- **Reproduce:**
  ```js
  import { resolveStripeKey } from './scripts/stripe-key.mjs';
  resolveStripeKey({ argv: ['--expect-mode'], env: { STRIPE_SECRET_KEY: 'sk_live_abc' } });
  // { key: 'sk_live_abc', live: true, restricted: false, source: 'environment' }   (expected: an error)
  ```
- **Impact:** low. `scripts/stripe-live-setup.mjs` always passes the mode after the flag, so the live setup is not affected. It only matters for someone running `scripts/stripe-setup.mjs` by hand and forgetting the value, who would lose the test-versus-live guard.
- **Suggested fix (not applied):** when `argv.includes('--expect-mode')`, require `expect` to be `live` or `test`.
- **Test status:** `tests/stripe-key-edges-test.mjs` covers wrong values (`prod`, `LIVE`) and leaves the missing-value case out.

## 7. `allowance` writes "1 minutes" for a one-minute allowance

- **Where:** `allowance` in `src/lib/pricing-catalog.js`, used by the pricing and account pages and by the yearly renewal sentence.
- **What the code says it does:** the comment gives `1800 → "30 minutes"` and `32400 → "9 hours"`. The hours branch has a singular form (`1 hour`); the minutes branch does not.
- **What happens:** the minutes branch always builds `` `${m} minutes` ``, so an allowance that rounds to one minute (anything from 30 to 89 seconds) reads `1 minutes`.
- **Reproduce:**
  ```js
  import { allowance } from './src/lib/pricing-catalog.js';
  allowance(60).long; // "1 minutes"   (expected "1 minute")
  ```
- **Impact:** none today. No plan has an allowance that short (the smallest is the Free plan's 30 minutes), so the text never appears. It would only show if a plan row were ever set to about a minute.
- **Suggested fix (not applied):** use `m === 1 ? 'minute' : 'minutes'` in `long`, the way the hours branch already does, and give `unit` the same treatment if it is ever spelled out.
- **Test status:** `tests/pricing-catalog-format-test.mjs` covers 30 and 59 minutes and the hour cases, and leaves the one-minute case out.

## 8. A dropped Across citation leaves a double space inside the sentence

- **Where:** `groundAcross` in `server/ai/across.js`.
- **What the code says it does:** it keeps only citations of lines the model was given and tidies the spaces left before punctuation.
- **What happens:** the tidy step only removes whitespace *before* `. , ; : ! ?`. When a citation with no valid lines is removed in the middle of a sentence, the spaces on both sides stay, so two spaces remain.
- **Reproduce:**
  ```js
  import { groundAcross } from './server/ai/across.js';
  groundAcross('A [R1:5, R1:99] and [R2:1] ok.', new Map([['R1', new Set([5])]])).answer;
  // "A [R1:5] and  ok."   (two spaces between "and" and "ok")
  ```
- **Impact:** cosmetic. HTML collapses the double space when the answer is shown; the text, the kept citations and the `invalid` count are right.
- **Suggested fix (not applied):** also collapse runs of spaces (`/ {2,}/g`) in the tidy step.
- **Test status:** `tests/across-select-retrieval-test.mjs` and the other Across tests do not assert the spacing, so nothing is pinned to the current output.

## 9. `fmtHours` shows "10.0 hours" just under ten hours

- **Where:** `fmtHours` in `src/lib/library.js`.
- **What the code says it does:** one decimal below ten hours, whole hours from ten up.
- **What happens:** the branch is chosen on the unrounded value, so anything from 9.95 to 9.9999 hours is formatted with `toFixed(1)` and rounds up to `10.0`.
- **Reproduce:**
  ```js
  fmtHours(35999); // "10.0 hours"   (9.9997 hours; "10 hours" would match the rule for ten and over)
  ```
- **Impact:** cosmetic and rare (a library total within about three minutes below ten hours).
- **Suggested fix (not applied):** round to one decimal first, then choose the format.
- **Test status:** `tests/library-helpers-test.mjs` does not cover this boundary.

## 10. `scripts/stripe-test-flows.mjs` still uses the old two-plan model

- **Where:** `scripts/stripe-test-flows.mjs` (the `PRICE` map and the `subscribe`, `decline`, `upgrade`, `downgrade` steps).
- **What happens:** the script reads `STRIPE_PLUS_PRICE_ID` and `STRIPE_PRO_PRICE_ID` and only accepts the plans `plus` and `pro`. Production has four tiers (Free, Flash, Bolt, Thunder) with one price variable per paid plan (`STRIPE_<PLAN>_PRICE_ID`, plus a yearly one), as `scripts/billing-check.mjs` checks. With those variables unset, `PRICE.plus` and `PRICE.pro` are `undefined`, so `subscribe`/`decline` stop with "plus or pro" at best, and `upgrade`/`downgrade` would pass an undefined price to Stripe. `planOf` also reports every subscription as `unknown`.
- **Impact:** a developer tool only; nothing in the deployed app calls it. The manual test flows in `docs/phase6-billing-resume.md` that name it are out of date for the same reason.
- **Suggested fix (not applied):** build the price map from `billing_plans` or from `STRIPE_<PLAN>_PRICE_ID` for flash, bolt and thunder, and let `upgrade`/`downgrade` take a target plan.
- **Test status:** no test; the script needs live Stripe access.


## 11. Comments and launch notes still point at `supabase/proposed/` for two migrations that now live in `supabase/migrations/`

- **Where:** the comments in `server/db.js` (lines about the AI usage ledger), `server/ai/service.js` (the usage-limits comment) and `src/pages/settings.js` (the account-deletion switch); and `docs/launch/02-ai-cost-controls.md`, `03-account-deletion-and-data.md`, `19-four-tier-entitlements.md`, `21-release-runbook.md`, `24-student-v2-release.md`, `LAUNCH-READINESS.md` and `PRELAUNCH-REPORT.md`.
- **What happens:** they name the old locations (written here without code formatting, because the files are no longer there): supabase/proposed/20261012100000_ai_usage_limits.sql and supabase/proposed/20261012110000_account_deletion.sql. Neither file is in `supabase/proposed/` any more (it holds only `20261016110000_four_tier_cutover.sql` and `rollback/`); both are in `supabase/migrations/` under the same names.
- **Reproduce:**
  ```bash
  ls supabase/proposed                                  # four_tier_cutover.sql, rollback
  ls supabase/migrations | grep -E '2026101210|2026101211'
  grep -rn "supabase/proposed/2026101210" docs/launch server | head
  ```
- **Impact:** documentation only. A reader who follows the path from a comment or a launch note finds nothing, and may think the migration was never added. Nothing in the running app depends on the folder name.
- **Suggested fix (not applied):** change the paths to `supabase/migrations/…` where the text means "the migration", and leave the dated launch notes as records with a one-line "since moved" remark.
- **Test status:** `tests/docs-subfolder-paths-test.mjs` checks the guide folders (`docs/testing`, `docs/database`, `docs/api`, `docs/auth`, `docs/seo`) and leaves `docs/launch` out for this reason. `tests/docs-links-test.mjs` does not look at `docs/launch` either.

## 12. A link type named after a property of `Object` (`type=constructor`) gets a confirm button with no text

- **Where:** `EMAIL_LINKS` and `emailLink` in `src/pages/callback.js`.
- **What the code says it does:** `emailLink` looks the `type` from the address up in `EMAIL_LINKS`; `if (!copy) return fail('This link didn’t work', …)` is meant to refuse every type that is not listed.
- **What happens:** `EMAIL_LINKS` is an object literal, so `EMAIL_LINKS['constructor']` (and `toString`, `valueOf`, `hasOwnProperty`, …) is the inherited function from `Object.prototype`, which is truthy. The check passes, the page shows the confirm step with `undefined` for its text and button label, and when the button is pressed the token is sent to `verifyOtp` with that type (a type Supabase does not know is expected to be refused there, which the page reports as "This link didn’t work"; this was not run against a live server).
- **Reproduce:** open `/auth/callback#token_hash=abcdefghijklmnop&type=constructor`. The title, text and button read `undefined`, and `document.title` becomes `undefined — SparkScribe`. Plain Node: `({ signup: 1 })['constructor']` is `[Function: Object]`.
- **Impact:** cosmetic and low. No token is used until the button is pressed, and Supabase is expected to refuse an unknown type, so nothing is confirmed or signed in. A hand-edited or mangled link shows a broken page instead of the "link didn’t work" message.
- **Suggested fix (not applied):** use `Object.hasOwn(EMAIL_LINKS, type)` (or a `Map`, or an object made with `Object.create(null)`) for the lookup.
- **Test status:** `tests/auth-callback-page-test.mjs` covers unknown, missing and malformed types and leaves out the `Object` property names.

## 13. `splitSentences` drops punctuation that starts the text or stands alone between two sentences

- **Where:** `splitSentences` in `src/lib/breath.js` (`SENTENCE_RE`), used to build the sentence spans in `src/main.js` (line 923) and `src/pages/transcript.js` (`sentencesHtml`), and for the click-to-seek start times in `src/lib/seek.js` and `src/lib/sentence-timing.js`.
- **What the code says it does:** "sentences of a line of text -> [{ text, at }] … the transcript shows the same split".
- **What happens:** the pattern `/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)\s*/g` can only start a match on a character that is *not* `.`, `!`, `?` or `…`. Any such character at the start of the text, or right after a sentence that already took its trailing space, is skipped by `matchAll` and is in no piece. The pieces are what the transcript page prints, so the characters are missing from the screen.
- **Reproduce:**
  ```js
  import { splitSentences } from './src/lib/breath.js';
  splitSentences('... and then it stopped.').map((p) => p.text).join('');   // " and then it stopped."   (the "..." is gone)
  splitSentences('Hello. ... Next').map((p) => p.text).join('');           // "Hello.  Next"
  splitSentences('?! Wow. ok').map((p) => p.text).join('');                // " Wow. ok"
  ```
  Text that is only punctuation (`'...'`) is kept, because it falls back to one piece with the whole text.
- **Impact:** cosmetic. A line that begins with an ellipsis (a speaker trailing off and a new line picking up) shows without the dots in the sentence view. Words, offsets of the other sentences and timing are not affected, but `at` of the first piece is not 0 in those cases, so a caller that relies on the pieces covering the text from the start would be off by the dropped characters.
- **Suggested fix (not applied):** let a sentence start with leading punctuation, for example `/[.!?…]*[^.!?…]+(?:…)/g`, or keep any skipped characters by attaching them to the following piece.
- **Test status:** `tests/split-sentences-properties-test.mjs` checks that the pieces put the text back together for texts that do not start with, or contain a stand-alone run of, `. ! ? …` and leaves those out.

## 14. `cleanText` leaves a stray full stop after a removed closing filler, and only removes one stutter per run

- **Where:** `cleanText` in `src/lib/clean.js` (the "clean" reading view of a transcript line).
- **What the code says it does:** "hesitation sounds (um, uh, erm, er, ah, hmm, mm)" and "stutter fragments ("I- I", "w- we")" are removed, and the line is left tidy.
- **What happens (1):** a filler that is a sentence of its own at the end of a line is removed, but its full stop stays and lands after the previous sentence's own punctuation. **(2):** the stutter rule runs once, so a fragment repeated more than once loses only one copy per pass.
- **Reproduce:**
  ```js
  import { cleanText } from './src/lib/clean.js';
  cleanText('Is it done? Hmm.');        // "Is it done?."   (expected "Is it done?")
  cleanText('We agree! Uh.');           // "We agree!."     (expected "We agree!")
  cleanText('er 42 Hmm. Hmm. 42 the');  // "42.. 42 the"   (expected "42 42 the")
  cleanText('Hmm. Hmm. 42 the');        // ". 42 the"       (expected "42 the")
  cleanText('w- w- we went');           // "w- we went"     (expected "we went")
  cleanText(cleanText('w- w- we went')) // "we went"        (a second pass finishes the job)
  ```
- **Impact:** cosmetic, in the reading view only (the original text is never changed). A line ending in a question or exclamation followed by "Um." or "Hmm." shows `?.` or `!.`; a doubled stutter such as "w- w- we" shows one fragment. Words and numbers are never added or lost: `tests/clean-and-loops-properties-test.mjs` checks that over 3000 generated lines.
- **Suggested fix (not applied):** after removing a filler that stands alone before the end of the line, also drop the punctuation it carried when it follows `.?!…`; run the stutter replacement in a loop (or with a `+` quantifier) until the text stops changing.
- **Test status:** the property test leaves out the spacing around punctuation after a removed filler and does not call `cleanText` twice; the other properties hold.

## 15. A streamed answer ignores its task's `timeoutMs`

- **Where:** `stream` in `server/ai/anthropic.js`, and `TASKS['across:ask']` in `server/ai/provider.js`.
- **What the code says it does:** `taskConfig('across:ask')` returns `timeoutMs: 50_000`, and `server/ai/across.js` spreads it into the call (`ai.stream({ task: 'across:ask', ...taskConfig('across:ask'), … })`). `complete` passes `opts.timeoutMs` on to `post`.
- **What happens:** `stream` calls `post(apiKey, buildBody({ ...opts, stream: true }))` with no third argument, so `post` uses its default of 55 000 ms and the 50 000 ms is never applied. Streamed Ask answers (`task: 'ask'`) have no timeout of their own, so for them the default is the right value.
- **Reproduce:**
  ```js
  const seen = []; const real = AbortSignal.timeout;
  AbortSignal.timeout = (ms) => { seen.push(ms); return real.call(AbortSignal, 60000); };
  // with fetch replaced by a function that returns an empty event stream:
  await anthropicProvider('k').stream({ model: 'm', system: 's', messages: [], maxTokens: 5, timeoutMs: 50000 }, () => {});
  // seen is [55000]; complete() with the same option gives [50000]
  ```
- **Impact:** low. `api/across.js` may run for 300 s, so a 55 s stream is inside the function's limit. The only difference is that an Across answer that stalls waits 5 s longer than the configured 50 s before failing.
- **Suggested fix (not applied):** pass `opts.timeoutMs` as the third argument of `post` in `stream`, as `complete` does.
- **Test status:** `tests/ai-task-timeouts-test.mjs` checks the timeout reaching the request for `complete()` and leaves `stream()` out.

## 16. A setting given as an array or object whose text equals an option is accepted and stored as it came

- **Where:** `normalizeToolSettings` in `src/lib/tool-settings.js` (`Object.hasOwn(s.options, raw?.[name]) ? raw[name] : s.def`), which the server uses on the settings sent with a Create request.
- **What the code says it does:** "unknown values fall back to defaults".
- **What happens:** `Object.hasOwn` turns its second argument into a property name first, so `['more']` becomes `'more'` and passes. The value that is kept is the original array (or object), not the string.
- **Reproduce:**
  ```js
  import { normalizeToolSettings } from './src/lib/tool-settings.js';
  normalizeToolSettings('flashcards', { size: ['more'] });
  // { settings: { size: ['more'], focus: 'balanced', explain: 'helpful' }, key: 'g2;size=more' }
  normalizeToolSettings('flashcards', { size: { toString: () => 'more' } }).settings.size;   // {}  (an object)
  ```
  A JSON request body can send the array form. The object form needs a function, so it cannot come from JSON.
- **Impact:** low. The key says `more` while `settings.size` is an array, so code that compares with `=== 'more'` (for example `quizQuestionCount(minutes, size)`) treats it as the default, and a result made with default behaviour is stored under the key of the "more" choice, for that person's own recording only. Nothing is exposed and no other person's results are touched.
- **Suggested fix (not applied):** require `typeof raw?.[name] === 'string'` before the `Object.hasOwn` check.
- **Test status:** `tests/tool-settings-exhaustive-test.mjs` leaves these inputs out and checks every combination of valid choices, odd strings, prototype names and wrong types such as numbers and `null`.

## 17. Deleted recordings sort first in a saved Across selection

- **Where:** `historySets` in `server/ai/across.js` (the `.sort(... String(a.createdAt || '~').localeCompare(...))` near line 471).
- **What the code says it does:** the `'~'` stand-in for a missing date looks meant to put deleted recordings (which have no date) last.
- **What happens:** `localeCompare` uses locale collation, where `~` sorts before digits, so a deleted recording comes first.
- **Reproduce:**
  ```js
  ['2026-01-01', '~', '2026-02-01'].sort((a, b) => a.localeCompare(b));
  // [ '~', '2026-01-01', '2026-02-01' ]
  ```
  Save an Ask over recordings 1, 2 and 3, delete recording 3, then read the history: the order is `[3 (available: false), 1, 2]`, not `[1, 2, 3]`.
- **Impact:** cosmetic. Only the order of the recordings listed inside one saved selection changes.
- **Suggested fix (not applied):** compare with `<` / `>`, or sort on `available` first and then on the date.
- **Test status:** `tests/across-history-selection-test.mjs` does not assert the order of deleted recordings.

## 18. The yearly-billing migration has an impossible hour in its timestamp

- **Where:** `supabase/migrations/20261017300000_yearly_billing.sql`.
- **What the code says it does:** every migration name starts with `YYYYMMDDHHMMSS`.
- **What happens:** `20261017300000` reads as 17 Oct 2026, hour `30`, which does not exist (the neighbours are `20261017100000` and `20261017200000`; the author probably meant `20261017030000` or `20261017210000`). Supabase and the SQL tests only sort and compare the number, so it applies in the right place today.
- **Reproduce:** `ls supabase/migrations | cut -c9-10` prints `30` for that file; `new Date(2026, 9, 17, 30)` rolls over to 18 Oct 06:00.
- **Impact:** none on behaviour today. A tool that parses the stamp as a date (a dashboard, a timeline) would show the wrong day, and renaming the file now would make already-applied databases see it as a new migration, so it should be left alone.
- **Suggested fix (not applied):** leave the name as it is. If a rename is ever wanted, it also has to be recorded in `supabase_migrations` on every database that already ran it.
- **Test status:** `tests/migrations-order-test.mjs` checks the name pattern, unique stamps and order, and leaves the "real date and time" check out.

## 19. `splitCitations` does not tidy the space before punctuation when a citation is removed

- **Where:** `splitCitations` in `src/lib/segments.js`.
- **What the code says it does:** the comment says spaces left before punctuation by removed citations are tidied (`"Friday [99]." -> "Friday."`).
- **What happens:** the tidy-up (`replace(/\s+([.,;:!?])/g, '$1')`) runs on each text part separately. An invalid citation sits between two parts, so `"Friday "` and `"."` stay separate parts and the space survives.
- **Reproduce:**
  ```js
  splitCitations('Friday [99].', (n) => n < 10);
  // [ { text: 'Friday ' }, { text: '.' } ]   (comment promises "Friday.")
  ```
- **Impact:** cosmetic and possibly invisible: if the page joins adjacent text parts, a stray space appears before the full stop.
- **Suggested fix (not applied):** merge adjacent text parts before the tidy-up.
- **Test status:** `tests/segments-citation-edge-test.mjs` does not assert this case.

## 20. `onnxruntime-web` is imported by the app but is not a declared dependency

- **Where:** `import * as ort from 'onnxruntime-web/webgpu'` in `src/engine/speaker-check.js` (loaded by `src/worker.js`); `package.json` lists no `onnxruntime-web`.
- **What the code says it does:** every package the app imports is one the project asked for, at a version it chose.
- **What happens:** the package is only installed because `@huggingface/transformers` depends on it. `package-lock.json` resolves it to a development build (`1.31.0-dev.20260914-8d85527a0`) chosen by that package, not by this project.
- **Reproduce:**
  ```bash
  node -e 'const p=require("./package.json");console.log("onnxruntime-web" in {...p.dependencies,...p.devDependencies})'   # false
  grep -rn "onnxruntime-web" src --include=*.js                                                                     # src/engine/speaker-check.js
  node -e 'const l=require("./package-lock.json");console.log(l.packages["node_modules/onnxruntime-web"].version)'   # 1.31.0-dev.…
  ```
- **Impact:** none today (the build works because npm places the package at the top of `node_modules`). A change in `@huggingface/transformers` (a different onnxruntime version, a nested install, or dropping the dependency) could change the speaker-check model's runtime or break the build without any change to this repository.
- **Suggested fix (not applied):** declare `onnxruntime-web` in `package.json` at the version the lock file holds today, so the choice is explicit. Left alone here because dependencies and config are out of scope for test and docs sessions.
- **Test status:** no test asserts that every package imported from `src/`, `server/` and `api/` is declared. Such a test would fail on this one import, so it was left out.

## 21. `cleanText` removes the "uh" from "uh-huh" and "uh-oh" and leaves a stray hyphen

- **Where:** `FILLER_RE` and `cleanText` in `src/lib/clean.js` (the "Clean" reading view of a transcript line).
- **What the code says it does:** it deletes hesitation sounds (um, uh, erm, er, ah, hmm, mm) and "can never invent words or change meaning".
- **What happens:** the filler pattern accepts a hyphen as the character after a filler, so the "uh" at the start of "uh-huh" or "uh-oh" is matched as a hesitation and removed, leaving the hyphen and the second half behind. A line that is only "uh-huh" reads "-huh". "mm-hmm" is treated differently: it is removed whole (`"a mm-hmm b"` gives `"a b"`), and a line made only of it is kept as written, so the same kind of sound is handled three ways depending on its spelling.
- **Reproduce:**
  ```js
  import { cleanText } from './src/lib/clean.js';
  cleanText('Yeah uh-huh sure'); // 'Yeah -huh sure'
  cleanText('uh-huh');           // '-huh'
  cleanText('Is it uh-oh time'); // 'Is it -oh time'
  ```
- **Impact:** cosmetic in the Clean view only (the original text is never modified), but "uh-huh" is an answer, not a hesitation, so the line reads oddly.
- **Suggested fix (not applied):** do not treat a filler followed directly by a hyphen and a letter as a filler (`(?![-–]\p{L})`), or list "uh-huh", "uh-oh" and "mm-hmm" as words to keep.
- **Test status:** no test asserts this. A test of the current output would pin the bug; a test of the intended output fails today, so none was written.
