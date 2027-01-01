# Test index

One line per test script in `tests/`: the first sentence of the comment at the top of each file. Every script is part of
`npm test`. To refresh a line, change that comment. To see the list yourself: `head -n 1 tests/*-test.mjs`.

How the tests are written and how to add one: [../TESTING.md](../TESTING.md). Stand-ins for Supabase, fetch and the DOM:
[stand-ins.md](stand-ins.md). Repository checks (file layout, links, wiring): [repo-checks.md](repo-checks.md).

190 scripts when this index was written (a few have been added since).

| script | what it covers |
|---|---|
| `tests/account-actions-test.mjs` | Account actions (src/lib/account.js): deleting an account, signing out, forgetting this browser, consent and email change. |
| `tests/account-esc-consent-test.mjs` | esc escapes the five HTML characters, hasConsent needs both confirmations, consentUrl keeps the way back. |
| `tests/account-helpers-test.mjs` | Account helpers (src/lib/account.js): HTML escaping, the open-redirect guard safeNext, the consent check and URL. |
| `tests/account-meter-test.mjs` | meterHtml (src/pages/account.js): the usage meter markup on /account. |
| `tests/account-redirect-edges-test.mjs` | lib/account.js safeNext (open-redirect guard) and esc, on hostile inputs. |
| `tests/account-session-configured-test.mjs` | Sign-in state with accounts on (src/lib/account.js: getSession, getUser, requireUser). |
| `tests/account-session-unconfigured-test.mjs` | Sign-in state without accounts (src/lib/account.js: getSession, getUser, requireUser, changeEmail). |
| `tests/accuracy-copy-testset-test.mjs` | accuracy/copy-testset.mjs: puts accuracy/testset into a built eval bundle. |
| `tests/accuracy-docs-paths-test.mjs` | The accuracy and legal guides in docs/ name scripts and files by path. |
| `tests/accuracy-make-index-test.mjs` | accuracy/make-index.mjs: index.json for a test-set folder. |
| `tests/accuracy-score-cli-test.mjs` | accuracy/score.mjs: scoring one transcript against a reference from the command line. |
| `tests/across-cites-edges-test.mjs` | Citations in Ask-across answers (server/ai/across.js: parseCites, groundAcross) at their edges: which brackets are read as citations, which cited lines… |
| `tests/across-collection-order-and-empties-test.mjs` | loadCollection (server/ai/across.js): duplicates, recordings without text, and how R1, R2… are handed out. |
| `tests/across-digest-test.mjs` | digestOf and mapOf (server/ai/across.js) against a tiny fake database: which stored results count as current, what the digest keeps, and that mapOf picks… |
| `tests/across-guide-grounding-test.mjs` | Combined study guide grounding (server/ai/across.js groundGuide, guideInstructions): every item must rest on concepts that exist, recordings are labelled by… |
| `tests/across-guide-guards-test.mjs` | Combined study guide guards and prompt contract (server/ai/across.js: guideAcross, loadCollection, ACROSS_SYSTEM, GUIDE_SCHEMA). |
| `tests/across-history-selection-test.mjs` | Saved Thunder work as listed for the page (across.js historySets, threadFor): selections are grouped and deleted recordings are flagged. |
| `tests/across-history-test.mjs` | Saved Thunder history (server/ai/across.js + lib/across-refs.js) with the in-memory store and the mock provider: what is stored (tokens, never names), how a… |
| `tests/across-keywords-step-test.mjs` | Asking across recordings (server/ai/across.js, askAcross via /api/across). |
| `tests/across-map-strings-test.mjs` | Rewriting every text in a stored result (src/lib/across-refs.js mapStrings): strings are transformed, while snapshot and reference fields (sources, recordings, refs, key, label, transcriptionId, concept) are copied as they are; the input is never changed. |
| `tests/across-prompt-orientation-test.mjs` | The question sent to the model in "Ask across recordings" (server/ai/across.js promptOf): a recording with a current stored overview gets an <orientation> block… |
| `tests/across-refs-helpers-test.mjs` | Helpers of src/lib/across-refs.js not covered by across-test.mjs: acrossSpeakers and mapStrings. |
| `tests/across-render-edges-test.mjs` | lib/across-refs.js renderAcross / renderAcrossStreaming on unknown tokens, spacing, null input and half-written tokens. |
| `tests/across-resolve-excerpts-test.mjs` | Saved Across results (server/ai/across.js resolveItem) and study-map excerpts (server/ai/studymap.js excerptIds). |
| `tests/across-select-keywords-priority-test.mjs` | Across-recordings passage choice (across.js selectAcross, loadCollection): keywords and key-point lines rank passages, and R1 is the oldest. |
| `tests/across-select-retrieval-test.mjs` | Choosing passages across recordings (server/ai/across.js selectAcross) once the collection is too big to send whole. |
| `tests/across-speakers-codes-test.mjs` | Speaker codes across recordings (acrossSpeakers in src/lib/across-refs.js, built on origCodes/origResolver): which code a speaker gets and which current name it resolv… |
| `tests/across-status-test.mjs` | collectionStatus (server/ai/across.js): what the "across recordings" page learns before anything is asked: the recordings in order with labels, and whether… |
| `tests/across-test.mjs` | Across recordings (server/ai/across.js) with the in-memory store and the mock provider: who can read what, how passages are chosen within a budget, citation… |
| `tests/across-token-variants-test.mjs` | tokenizeAcross, renderAcross and renderAcrossStreaming (src/lib/across-refs.js): the spellings of a recording or speaker reference that become {{R1}} tokens, reference… |
| `tests/ai-eval-fixtures-test.mjs` | The fixed evaluation recordings (qa/ai-eval/fixtures.mjs): every case is well formed, its planted concepts and traps are shaped as metrics.mjs expects, and segmentsOf lays lines out in time. |
| `tests/ai-eval-metrics-test.mjs` | The study-engine evaluation measures (qa/ai-eval/metrics.mjs): itemsOf, measure and referenceCoverage on small flashcard and quiz sets. |
| `tests/ai-limits-seeds-test.mjs` | The starting AI limits seeded for each plan (read from the migrations, read-only): every plan of the four-tier lineup has a row, limits rise with the tier, and a plan's… |
| `tests/ai-limits-test.mjs` | AI cost controls (server/ai/service.js): grading prompt bounds, optional hourly budget, generation takeover. |
| `tests/ai-price-table-doc-test.mjs` | The price table in docs/modules/ai-usage.md is the one estimateCost (server/ai/usage.js) uses: for each model and rate column, a million tokens of that kind costs exactl… |
| `tests/ai-reservation-refusals-test.mjs` | Why the AI usage check says no (reserveAi in server/ai/service.js): the paused and unavailable breakers, the hourly limit's wait time in whole minute… |
| `tests/ai-schemas-sweep-test.mjs` | Every exported schema in server/ai (names ending _SCHEMA) is strict: each object lists all its properties as required and forbids extras. |
| `tests/ai-task-timeouts-test.mjs` | AI task limits (server/ai/provider.js, anthropic.js, vercel.json): defaults inside 60 s, long tasks only in 300 s functions, checks shorter than writing. |
| `tests/align-words-edge-test.mjs` | alignWords and sentenceOnsets (src/lib/align-words.js): normalised matching, missing words, skipped first words. |
| `tests/align-words-edges-test.mjs` | Edge cases of lib/align-words.js: alignWords (spelling-diff match of text words to timed words) and sentenceOnsets. |
| `tests/align-words-onset-backoff-test.mjs` | alignWords / sentenceOnsets (lib/align-words.js): empty inputs, punctuation-insensitive matching and the per-word back-off for a sentence whose first words are unmatched. |
| `tests/align-words-onset-skips-test.mjs` | sentenceOnsets (src/lib/align-words.js): when a sentence's first words are not found, the onset moves back 0.25 s a word. |
| `tests/align-words-onsets-test.mjs` | Matching transcript words to aligner word times (src/lib/align-words.js): alignWords maps text words to timed words ignoring case and punctuation, and sentenceOnsets gives each sentence the time of its first matched word (null where nothing matched). |
| `tests/align-words-properties-test.mjs` | alignWords (lib/align-words.js) as properties over many generated word lists: identical lists map to themselves, matches only go forward and always join equal words, and deleting or adding a few words never moves the others. |
| `tests/answer-claim-before-test.mjs` | claimBefore (src/insights/answer-format.js): the claim a citation marker supports is the last sentence of its block before the marker. |
| `tests/answer-format-edge-test.mjs` | extractCitations and renderAnswer (src/insights/answer-format.js): numbering, invalid ids, escaping, the Markdown subset. |
| `tests/answer-format-safety-test.mjs` | Ask answer rendering (src/insights/answer-format.js): whatever the model writes, the HTML that comes out contains only the documented tags with the… |
| `tests/answer-format-structure-test.mjs` | Ask answer rendering (src/insights/answer-format.js), block structure: heading levels, numbered lists that start above 1, nested bullets under number… |
| `tests/anthropic-provider-edges-test.mjs` | More of the Anthropic provider (server/ai/anthropic.js): chunked streams, ignored events, the failure log line, retries, request options. |
| `tests/anthropic-provider-test.mjs` | The Anthropic provider (server/ai/anthropic.js) against a stand-in for fetch: the request it sends, how it reads a reply, how it fails, and how it reads a… |
| `tests/api-across-flow-test.mjs` | POST /api/across (api/across.js) after sign-in, end to end with the in-memory store and the mock AI provider (no network, no key). |
| `tests/api-across-guide-flow-test.mjs` | The combined study guide across recordings (POST /api/across action "guide", server/ai/across.js) end to end with the in-memory store and the mock AI provider. |
| `tests/api-across-stream-failures-test.mjs` | What /api/across does when an answer fails after the stream began, and when the optional keyword step fails. |
| `tests/api-actions-doc-test.mjs` | The actions each function accepts (read-only): the `action` values in the table of docs/api/across.md, billing.md and tools.md are exactly the ones api/across.js, billin… |
| `tests/api-ask-playback-position-test.mjs` | How /api/ask uses the playback position: only a finite, non-negative number reaches the prompt, and only for a question about this part. |
| `tests/api-ask-stream-failures-test.mjs` | What /api/ask does when the answer fails after the stream began. |
| `tests/api-docs-coverage-test.mjs` | docs/api/ (read-only): every serverless function in api/ has its own guide page, linked from docs/api/README.md, and that page names its source file; every guide page… |
| `tests/api-error-codes-doc-test.mjs` | docs/API-ERROR-CODES.md (read-only): every error code thrown by the server and the api functions has a row, and every row names a code that is still thrown, so the page… |
| `tests/api-grade-flow-test.mjs` | POST /api/tools { action. |
| `tests/api-harness-flow-test.mjs` | The /api handlers after sign-in, end to end with the in-memory store and the mock AI provider (no network, no key). |
| `tests/api-input-validation-test.mjs` | What the /api handlers check after sign-in and before any AI or database work (api/ask.js, tools.js, insights.js, across.js): a bearer token, a well-formed transcript id, a known action. |
| `tests/api-method-guards-test.mjs` | The /api handlers (api/*.js) refuse the wrong HTTP method before doing any work: nothing is read, no account is contacted. |
| `tests/api-tools-request-guards-test.mjs` | POST /api/tools (api/tools.js), the parts tests/api-input-validation-test.mjs leaves out. |
| `tests/artifact-blocks-test.mjs` | How Create-tab results become text for Copy and Export (src/insights/tools.js artifactBlocks, blocksToText, toolsFor). |
| `tests/artifact-kinds-db-test.mjs` | Saved result kinds vs the database (read-only): every Create tool in server/ai/tools.js, and the study map's own kind, is allowed by the latest transcription_artifacts… |
| `tests/ask-format-test.mjs` | Ask answers (src/insights/answer-format.js) and playback starts (src/lib/breath.js): safe rendering, citation numbering that is stable for saved answers,… |
| `tests/audio-analysis-test.mjs` | Audio quality analysis and conservative preprocessing (src/engine/preprocess.js), on synthetic 16 kHz signals. |
| `tests/audio-decode-routing-test.mjs` | Which decoder decodeToMono16k (src/audio.js) uses: browser fast path vs FFmpeg by duration, size, header, force flag and failure. |
| `tests/audio-peaks-test.mjs` | peaks() in src/audio.js: the waveform the player draws. |
| `tests/audio-quality-tiers-test.mjs` | The quality rating of a recording (src/engine/preprocess.js analyzeAudio) tier by tier: which measurement gives "fair" and which gives "difficult", and the gain limits of preprocess (never louder than +24 dB or quieter than -6 dB, nothing past full scale). |
| `tests/audio-store-failures-test.mjs` | Audio kept on this device (src/lib/audio-store.js) when the browser's database fails: it can not be opened, opening is blocked, a transaction errors or aborts, or the database is upgraded by another tab. |
| `tests/audio-store-fmt-bytes-test.mjs` | Storage size wording (src/lib/audio-store.js fmtBytes): the "KB / MB / GB" text shown for stored recordings in Settings. |
| `tests/audio-store-idb-test.mjs` | Audio kept on this device (src/lib/audio-store.js): saving, reading, enriching, moving and deleting recordings. |
| `tests/audio-store-test.mjs` | Local audio store helpers (src/lib/audio-store.js): the byte formatter and the keep-audio preference. |
| `tests/auth-callback-page-test.mjs` | The /auth/callback page (src/pages/callback.js): known error codes only, unknown link types, reset-link token checks and handoff. |
| `tests/best-excerpt-window-test.mjs` | The passage shown under a cited source (src/insights/answer-format.js bestExcerpt): which sentence of a long transcript line is picked for a claim, how the window grows around it, where "…" marks the cuts, and the word-boundary cut for one very long sentence. |
| `tests/billing-api-flow-test.mjs` | POST /api/billing (api/billing.js) after sign-in, end to end with stand-ins. |
| `tests/billing-authorize-test.mjs` | authorize() (server/billing/service.js): may this user start transcribing a recording of N seconds? The database answer (billing_status) and the plan catalogue are stand-ins; Stripe is never reached. |
| `tests/billing-boundaries-test.mjs` | lib/billing.js display helpers at their boundaries: allowance labels, usage text, durations and usage level. |
| `tests/billing-checkout-terms-test.mjs` | Checkout options and wording (billing/service.js createCheckout): Terms tick-box, automatic tax, expiring open pages and renewal text. |
| `tests/billing-client-calls-test.mjs` | Billing calls from the browser (src/lib/billing.js): what is sent to /api/billing, how errors read, and the plan helpers. |
| `tests/billing-config-test.mjs` | Billing gates and helpers (server/billing/config.js): paymentsEnabled, portalAllowed, checkoutAllowedFor, automaticTax, priceIdFor, introCouponFor,… |
| `tests/billing-create-checkout-test.mjs` | createCheckout() (server/billing/service.js), the success path for a user with no subscription yet. |
| `tests/billing-customer-link-test.mjs` | The Stripe customer behind a checkout (server/billing/service.js, createCheckout -> ensureCustomer) and what is tidied before a new one is opened. |
| `tests/billing-db-client-test.mjs` | Billing database helpers (server/billing/config.js): billingDb refuses to run without its secret, sends the secret with every call and turns database errors into Errors with dbCode; userClient forwards the user's token and origin; billingLog writes one JSON line. |
| `tests/billing-delete-account-stripe-test.mjs` | deleteAccount() (server/billing/service.js) for an account that has a Stripe customer, against a local Stripe stand-in (STRIPE_API_HOST). |
| `tests/billing-delete-account-test.mjs` | deleteAccount() (server/billing/service.js) for an account with no Stripe customer: the database confirms a recent sign-in first, and a failure at any step says whether anything was removed. |
| `tests/billing-display-edge-test.mjs` | Usage and plan wording (src/lib/billing.js): allowance labels, minutes vs hours, durations, warn/high levels, UTC dates. |
| `tests/billing-display-test.mjs` | What the browser shows about plans and usage (src/lib/billing.js): prices, allowance text, usage text and level, durations, reset dates, and the plan lookups. |
| `tests/billing-duration-text-test.mjs` | How remaining time and recording lengths are worded around the minute and hour edges. |
| `tests/billing-handle-event-test.mjs` | handleEvent() (server/billing/service.js), the paths that never reach Stripe: events from the other mode or another deployment are ignored, a repeated event is a duplicate, an unknown type is recorded as ignored, and a checkout without a user is a final refusal (200, no retry). |
| `tests/billing-handler-guards-test.mjs` | POST /api/billing (api/billing.js): the checks that come before any billing work. |
| `tests/billing-load-plans-configured-test.mjs` | The plan list the browser shows (src/lib/billing.js loadPlans) with accounts switched on: one request for the four-tier lineup (retired plans left out, tier order), rows turned into plans with their introductory price, the answer kept for the page, and a failed request not kept so the next call tries again. |
| `tests/billing-plan-change-test.mjs` | Existing subscribers in server/billing/service.js. |
| `tests/billing-plans-lookup-test.mjs` | Plan catalogue and price -> plan lookup (server/billing/config.js: loadPlans, planForPrice, planAndIntervalForPrice, clearPlansCache). |
| `tests/billing-relink-test.mjs` | handleEvent() (server/billing/service.js) for a subscription whose Stripe customer the database does not know (unknown_customer). |
| `tests/billing-service-guards-test.mjs` | Billing service guards (server/billing/service.js): getStatus, createCheckout, createPortal and scheduledChange refuse or return early BEFORE any Stripe call. |
| `tests/billing-usage-level-test.mjs` | When a usage bar turns warm or high, and how used time is rounded without showing a full bar early. |
| `tests/billing-webhook-sync-test.mjs` | handleEvent() (server/billing/service.js), the paths that read Stripe and write the account. |
| `tests/brand-mark-parts-test.mjs` | The brand mark builder (src/lib/brand-markup.js): markSvg adds the gradient definitions only when asked, keeps the five bars with the bolt in the middle, and BRAND_HTM… |
| `tests/brand-markup-structure-test.mjs` | Brand markup (src/lib/brand-markup.js): the mark's structure, the gradient defs rule and the header HTML. |
| `tests/brand-markup-test.mjs` | The shared brand markup (src/lib/brand-markup.js): markSvg, BRAND_HTML, MARK_HTML, LEGAL_HTML. |
| `tests/brand-pulse-test.mjs` | sparkPulse (src/lib/brand.js): replays the logo's one-off pulse by toggling the "is-sparking" class, and clears it when the last bar's light animation ends. |
| `tests/brand-spark-pulse-test.mjs` | The logo pulse (src/lib/brand.js): sparkPulse restarts the "is-sparking" class on every mark, and the last step of the animation removes it again. |
| `tests/breath-envelope-scaling-test.mjs` | The loudness envelope behind click-to-play (src/lib/breath.js envelopeFromSamples, breathBefore) on synthetic audio. |
| `tests/breath-envelope-test.mjs` | The loudness envelope and where a click starts playing (src/lib/breath.js envelopeFromSamples, breathBefore, paragraphStart, sentenceStarts,… |
| `tests/breath-paragraph-and-envelope-scale-test.mjs` | paragraphIndexAt and envelopeFromSamples (src/lib/breath.js): time lookup tolerance and sample scaling. |
| `tests/breath-playback-starts-test.mjs` | Where playback starts (src/lib/breath.js) on a hand-made envelope with breaths at known times: breathBefore, paragraphStart, paragraphIndexAt, sentenceStarts and envelopeFromSamples. |
| `tests/breath-sentences-test.mjs` | splitSentences and paragraphIndexAt (src/lib/breath.js): abbreviations, decimals, quotes, offsets, slack. |
| `tests/breath-split-abbreviations-test.mjs` | splitSentences (src/lib/breath.js): abbreviations, decimals, quotes and ellipses do not end a sentence early. |
| `tests/browser-storage-doc-test.mjs` | docs/BROWSER-STORAGE.md (read-only): every "sparkscribe." key the code puts in localStorage or sessionStorage has a row, every row names a key the code still uses, each… |
| `tests/build-docs-match-config-test.mjs` | docs/BUILD-PIPELINE.md and docs/NPM-SCRIPTS.md match vite.config.js and package.json: every page, plugin and script is documented. |
| `tests/button-names-test.mjs` | Buttons and links in the HTML pages have an accessible name (read-only): each <button> and <a> has visible text, an aria-label or aria-labelledby, or a title, so an icon… |
| `tests/captcha-recovery-test.mjs` | How the Turnstile wrapper recovers: reset() before render, a throwing Cloudflare reset falling back to retry(), an interactive challenge ending without a token, and remove(). |
| `tests/captcha-rejected-message-test.mjs` | The failed-security-check message is plain, says nothing was sent, and is not itself read as a rejection. |
| `tests/captcha-script-load-test.mjs` | Loading Cloudflare's Turnstile script (src/lib/captcha.js): the page adds one <script>, a failed load leaves the widget |
| `tests/captcha-test.mjs` | Turnstile wrapper (src/lib/captcha.js) with no site key, as in a build without VITE_TURNSTILE_SITE_KEY: the widget is off and forms send no token. |
| `tests/captcha-widget-states-test.mjs` | The Turnstile widget wrapper (src/lib/captcha.js createCaptcha) with a site key, driven by a stand-in for Cloudflare's script (window.turnstile). |
| `tests/card-counts-test.mjs` | How many cards / questions a tool asks for: cardCount (server/ai/tools.js) and quizQuestionCount (src/lib/tool-settings.js). |
| `tests/clean-and-loops-properties-test.mjs` | cleanText (src/lib/clean.js) and cutTextLoop (src/engine/loops.js) on generated lines: no added words, numbers kept, loops only from the end, nothing left to cut. |
| `tests/clean-edges-test.mjs` | Edge cases of lib/clean.js cleanText: what is removed, what must be kept, and that nothing vanishes. |
| `tests/clean-filler-forms-test.mjs` | Filler and stutter removal in src/lib/clean.js (cleanText): spelling variants, sentence starts, text left alone. |
| `tests/clean-filler-test.mjs` | Clean reading view, hesitation sounds (src/lib/clean.js cleanText): fillers go, meaningful words and edge cases stay. |
| `tests/clean-hesitation-edges-test.mjs` | cleanText (src/lib/clean.js), hesitation sounds and stutters at the edges: filler at the start of a sentence, between commas, spelled long, a line that is only filler, and empty input. |
| `tests/clean-never-adds-words-test.mjs` | cleanText (src/lib/clean.js) on seeded random lines built from filler, repeats, stutters and ordinary words: it only ever deletes. |
| `tests/clean-repeats-test.mjs` | Clean reading view, repetitions and stutters (src/lib/clean.js cleanText). |
| `tests/clean-text-edge-test.mjs` | cleanText (src/lib/clean.js): which fillers, stutters and repeats go, which emphasis and numbers stay, and that it is idempotent. |
| `tests/clean-text-keeps-meaning-test.mjs` | The clean reading view (src/lib/clean.js cleanText): it removes hesitation sounds, immediate repeats and stutters, but keeps words that can carry meaning, emphasis, numbers and other languages, and never turns a line into nothing. |
| `tests/clean-word-lookalikes-test.mjs` | cleanText (src/lib/clean.js) leaves real words that only look like a hesitation sound, and removes a filler that opens a sentence after "?" or "." while keeping the question or sentence before it. |
| `tests/client-server-boundary-test.mjs` | Browser/server boundary (read-only): src never imports server code or reads secrets; server logs never print secret values. |
| `tests/cloudflare-worker-test.mjs` | cloudflare/worker.mjs: how a fetch Request is handed to the Vercel-style handlers and how their answer becomes a Response (runHandler), and how the Worker… |
| `tests/combine-gate-test.mjs` | When the two speaker engines are combined (src/engine/combine.js): primaryCount counts people who really talk, and shouldCombine allows up to… |
| `tests/combine-primary-fallback-test.mjs` | combineSpeakers (src/engine/combine.js): which engine decides each stretch, and how speakers are renumbered. |
| `tests/combine-properties-test.mjs` | Properties of combineSpeakers (src/engine/combine.js) on generated recordings: no overlaps, ordered names, maxSpeakers, unknown, repeatable. |
| `tests/combine-test.mjs` | The combined speaker engine (src/engine/combine.js) on small, exact cases: which model decides where, the merged- people split, a chosen speaker count, and… |
| `tests/compat-test.mjs` | Browser-compatibility guards that can be checked in Node: behaviour with and without optional APIs. |
| `tests/continuation-edges-test.mjs` | Speaker-change continuation marks (src/lib/continuation.js): sentence-end detection, the 0.05 s gap rule, chains. |
| `tests/continuation-invariants-test.mjs` | continuationMarks (lib/continuation.js) invariants over many generated transcripts: one mark per line, every cut is paired with a continuation on the next line, only a change of speaker without a pause can be marked, and the lines are never modified. |
| `tests/continuation-marks-test.mjs` | Speaker changes inside a sentence (src/lib/continuation.js continuationMarks): a cut and its continuation are marked only when a different speaker follows with no pause, the first part does not end a sentence and the next part starts in lower case. |
| `tests/continuation-pairs-test.mjs` | continuationMarks (src/lib/continuation.js), which pairs of lines count as one sentence cut by a speaker change: the timing gap, the same speaker, the end of the first line and the start of the second. |
| `tests/continuation-test.mjs` | "…" at a speaker change inside a sentence (src/lib/continuation.js): only the display is marked, words untouched. |
| `tests/course-tone-edges-test.mjs` | courseTone (src/lib/course-tone.js): a course's accent colour, derived from its id. |
| `tests/course-tone-palette-test.mjs` | courseTone (lib/course-tone.js): always one of the five palette names, the same for the same id, and spread over the palette. |
| `tests/course-tone-spread-test.mjs` | courseTone (src/lib/course-tone.js): a course's colour comes from its id alone, so it is the same on every page, always one of the five Electric tones, and different courses do not all land on one colour. |
| `tests/course-tone-stable-test.mjs` | courseTone (src/lib/course-tone.js): one stable tone per id, all five tones in use. |
| `tests/course-tone-test.mjs` | A course's accent colour (src/lib/course-tone.js): stable, one of five palette tones. |
| `tests/csp-policy-test.mjs` | The Content-Security-Policy-Report-Only header in vercel.json: it reports (does not block) and locks down the parts that are never needed: plugins, framing, base URL changes and foreign form targets. |
| `tests/css-imports-test.mjs` | The stylesheet bundle (src/app.css) is wired correctly (read-only): every @import points at a file that exists, nothing is imported twice, every stylesheet i… |
| `tests/css-reduced-motion-test.mjs` | Animation respects "reduce motion" (read-only): every stylesheet under src/ that defines @keyframes also has a prefers-reduced-motion block, so people who as… |
| `tests/css-variables-defined-test.mjs` | Every CSS custom property the stylesheets read is defined somewhere (read-only): each var(--name) written without a fallback in src/**/*.css has a `--name:`… |
| `tests/ctc-align-test.mjs` | Word timing for sentence clicks (src/lib/ctc-align.js) on synthetic letter probabilities: forced alignment places known words, and a paragraph whose opening… |
| `tests/ctc-alignment-properties-test.mjs` | Seeded random properties of forcedAlign, alignParagraph and refineStarts (src/lib/ctc-align.js) over arbitrary letter scores. |
| `tests/ctc-hand-built-alignment-test.mjs` | forcedAlign, alignParagraph and refineStarts (src/lib/ctc-align.js) on tiny hand-built letter scores: where words land, words with no known letters, too few frames, and how a word start moves to an onset peak (latest peak or highest peak). |
| `tests/ctc-letters-test.mjs` | lettersOf and the alignment settings in src/lib/ctc-align.js: which characters of a word reach the aligner. |
| `tests/database-calls-exist-test.mjs` | Every database function and table the app calls by name exists in the migrations (read-only): each .rpc('name') has a create function in the public schema, is granted to… |
| `tests/database-guides-test.mjs` | docs/database/: the README lists every guide once, every guide and migration it names exists, and the tables and functions the guides mention are in the SQL. |
| `tests/database-limits-match-code-test.mjs` | Limits the database enforces against the limits the code applies before saving (read-only): the number of recordings an Across item may hold, the length of a question, a… |
| `tests/db-settle-rpc-failure-test.mjs` | settleAi (server/db.js) with a database secret: the ai_settle call carries the row, the outcome as a boolean and whole-number token and cost counts; when the database… |
| `tests/db-settle-secret-warning-test.mjs` | settleAi (server/db.js) when AI_LIMITS_REQUIRED=1 but no database secret is set: it says so once, never records a cost, and does not call the database. |
| `tests/db-start-artifact-claim-test.mjs` | startArtifact (server/db.js): how a tool result is claimed before it is generated. A new one is inserted as "generating" and a duplicate claim loses quietly; an existing one is updated only if it has not changed since it was read, so two requests cannot both generate it. |
| `tests/decoding-logprob-recorder-test.mjs` | Whisper confidence signals in src/engine/decoding.js: TokenLogprobRecorder's average log-probability of the chosen tokens and compressionRatio. |
| `tests/details-pop-outside-placement-test.mjs` | The "Details" panel (src/lib/details-pop.js): closing on a click outside it, and where it is placed near the edges of the window. |
| `tests/details-pop-test.mjs` | The "Details" panel (src/lib/details-pop.js): builds an escaped definition list, toggles on its button, and closes on Escape or scroll. |
| `tests/dialogs-add-recordings-test.mjs` | addRecordingsDialog (src/library/dialogs.js): the searchable list for adding recordings to a course: locked members, filter, pick count, load errors. |
| `tests/dialogs-delete-toast-test.mjs` | confirmDeleteRecordings and toast (src/library/dialogs.js): the delete warning wording for one or many recordings, and the single reusable toast. |
| `tests/dialogs-folder-picker-test.mjs` | folderPicker (src/library/dialogs.js): the course checklist for one or several recordings: add and remove, undo on failure, creating a course, onChange only on change. |
| `tests/dialogs-make-confirm-test.mjs` | makeDialog and confirmDialog (src/library/dialogs.js): Esc, backdrop and Cancel all go through one dismiss that runs onClose exactly once. |
| `tests/dialogs-prompt-test.mjs` | promptDialog (src/library/dialogs.js): resolves the trimmed text on submit, null when cancelled; an optional submit hook can reject and keep the dialog open. |
| `tests/diarize-embed-clips-test.mjs` | embedClips (src/engine/diarize.js): voice fingerprints for stretches of audio, with small stand-ins for the feature extractor and the voice model (configureDiarizer hands them over). |
| `tests/diarize-energy-test.mjs` | Speech-energy helpers in src/engine/diarize.js: frameEnergy, energyRuns, subtract. |
| `tests/diarize-gap-properties-test.mjs` | Gap-finding helpers of src/engine/diarize.js (subtract, energyRuns, frameEnergy) as properties over seeded random inputs. |
| `tests/display-mode-lists-test.mjs` | The fixed choices behind Settings → Preferences (src/lib/prefs.js, src/lib/theme.js): their order and defaults. |
| `tests/docs-anchor-links-test.mjs` | Markdown links with a #fragment (docs/, README.md) point at a heading that exists in the file they name, using GitHub's rule for turning a heading into an anch… |
| `tests/docs-links-test.mjs` | Documentation links (read-only): every relative Markdown link under docs/ points at a file that exists, and every source or test path written in backticks… |
| `tests/docs-npm-commands-exist-test.mjs` | Every `npm run <script>` named in README.md and docs/ is a script that exists in package.json, so a renamed script cannot leave stale instructions behind. |
| `tests/docs-subfolder-paths-test.mjs` | Every source, test, script or migration path written in backticks in docs/testing, docs/database, docs/api, docs/auth and docs/seo must exist. |
| `tests/docs-testing-guides-linked-test.mjs` | Every guide in docs/testing is linked from another guide (docs/TESTING.md or a sibling), so a new testing guide cannot be written and then forgotten, and every… |
| `tests/docs-top-level-shape-test.mjs` | Shape of the guides in docs/, docs/api and docs/testing: one title on the first line, real content, no drafting leftovers or Windows line endings, and every file ends with a newline. |
| `tests/electric-ambient-mount-test.mjs` | The ambient page background (mountAmbient in src/electric/chrome.js): it creates one decorative .bg layer with two glows and a noise layer, reuses an existing one, and… |
| `tests/electric-header-nav-test.mjs` | Page chrome (src/electric/chrome.js): the sticky header gets "is-scrolled" after the page scrolls past 8px (set up once per header), and the nav indi… |
| `tests/electric-helpers-test.mjs` | Pure parts of the "Electric" UI modules: the speed options (src/electric/speed-menu.js) and Thunder's mark and Pricing link (src/electric/thunder.js). |
| `tests/email-templates-apply-map-test.mjs` | scripts/apply-email-templates.mjs sends each generated template to Supabase under fixed configuration keys. |
| `tests/email-templates-rules-test.mjs` | The generated auth email templates (docs/auth/email-templates, built by scripts/build-email-templates.mjs) follow the layout rules the script states: email-client HTML only, links to our own callback page, only Supabase's documented variables, and every template listed in subjects.json. |
| `tests/entitlements-edges-test.mjs` | server/entitlements.js requireCapability: unknown capability, plan unavailable, entitled, and refusals naming plans. |
| `tests/entitlements-test.mjs` | Plan gating on the server (server/entitlements.js): CAPABILITIES and requireCapability. |
| `tests/env-docs-test.mjs` | docs/ENVIRONMENT-VARIABLES.md stays complete (read-only): every variable the server and browser code reads (process.env.X in server/ and api/,… |
| `tests/env-example-safety-test.mjs` | .env.example: only public values may sit behind a browser prefix (NEXT_PUBLIC_ / VITE_). |
| `tests/estimate-microusd-features-test.mjs` | How much AI budget an action reserves before it runs (server/ai/service.js estimateMicrousd): the expected output size per feature, the extra for study tools, and what odd input (negative tokens, unknown or non-string feature) does. |
| `tests/exam-date-labels-test.mjs` | Exam card wording (src/home/exam.js): the "today / tomorrow / in N days" label and the short date shown beside it. |
| `tests/exam-plan-ordering-test.mjs` | Exam study plan order and topic parsing (src/home/exam.js): which steps come first across lectures, what counts as study material, and Windows line endings in topics. |
| `tests/exam-plan-test.mjs` | Exam prep helpers (src/home/exam.js): countdown, topic parsing, the study plan built from a course's records, and the pace. |
| `tests/exam-wording-boundaries-test.mjs` | Exam wording detector (server/ai/tools.js): which phrases count as talk about an assessment, and which look similar but do not. |
| `tests/export-doc-builders-test.mjs` | insights/export.js document builders: toText, toMarkdown, fileBase and the subtitle time format on small inputs. |
| `tests/export-docx-contents-test.mjs` | What the Word export (src/insights/export.js toDocx) puts in the document: title, notes, every block kind, time stamps and escaped characters, read back from the .docx zip. |
| `tests/export-pdf-default-font-test.mjs` | toPdf (src/insights/export.js) with no font loader passed, the way the page calls it. |
| `tests/export-pdf-layout-test.mjs` | What the PDF export (src/insights/export.js toPdf) writes, with the built-in fonts. |
| `tests/export-pre-blocks-test.mjs` | export (src/insights/export.js): a "pre" block (several lines that must stay lines) in Markdown and plain text. |
| `tests/export-subtitle-cues-test.mjs` | Subtitle cues (src/insights/export.js toSrt, toVtt) for awkward lines. |
| `tests/export-test.mjs` | Export builders (src/insights/export.js): every implemented format, Unicode, special characters, line breaks, long transcripts, empty input, subtitle timing. |
| `tests/export-text-markdown-blocks-test.mjs` | The plain-text and Markdown builders (src/insights/export.js toText, toMarkdown) for the block kinds the other export tests do not reach. |
| `tests/fetch-blob-integrity-test.mjs` | fetchBlobURL and withTimeout (src/lib/fetch-progress.js): downloaded bytes arrive unchanged, progress never goes back, no timer is left running. |
| `tests/fetch-blob-url-fakes-test.mjs` | fetchBlobURL and withTimeout (src/lib/fetch-progress.js) with hand-made responses: progress numbers for a streamed and a non-streamed body, a failed status, a stalled download, and the timeout wrapper. |
| `tests/fetch-model-cache-test.mjs` | Model files kept in the browser's Cache Storage (src/engine/fetch-model.js cachedModel): the second load comes from the cache without a download, a cached copy that fails its checksum is downloaded again and replaced, a download that fails its checksum is never cached, and a broken cache never stops the load. |
| `tests/fetch-model-test.mjs` | Model downloads with a checksum (src/engine/fetch-model.js cachedModel, prefetchModel), without browser cache storage: progress reports, the SHA-256 check,… |
| `tests/fetch-progress-fallbacks-test.mjs` | src/lib/fetch-progress.js: what the main test does not reach. |
| `tests/fetch-progress-test.mjs` | Converter download watchdog (src/lib/fetch-progress.js): progress, stalls, slow-but-moving downloads, timeouts. |
| `tests/focus-review-list-practice-test.mjs` | Focused Review listing and practice (src/insights/focus-review.js): supportsReview, reviewList order, practiceItems, needsNewQuestions. |
| `tests/focus-review-sequences-test.mjs` | Focused Review state (src/insights/focus-review.js) under generated sequences of runs, Got it and flags: limits, save/reload, flags, helper agreement. |
| `tests/focus-review-state-test.mjs` | Focused Review's stored state (src/insights/focus-review.js): readState never trusts what it reads, compact keeps the state small by dropping cleared… |
| `tests/focus-review-test.mjs` | Focused Review (src/insights/focus-review.js): which concepts a learner should review after a quiz, from what evidence, and how the state survives retries,… |
| `tests/followup-questions-test.mjs` | followupQuestions (server/ai/studyrun.js): the extra quiz questions written after a learner got some wrong. |
| `tests/followup-recheck-test.mjs` | followupQuestions (server/ai/studyrun.js), the second check. |
| `tests/followups-request-guards-test.mjs` | Focused Review follow-up requests (service.js generateFollowups): what is refused before any AI call is reserved, and the 30-per-quiz ceiling. |
| `tests/followups-test.mjs` | Focused Review follow-up questions (server/ai/service.js generateFollowups) with the in-memory store and the mock provider: written only for concepts of the… |
| `tests/footer-links-test.mjs` | Links in the shared site chrome (src/lib/brand-markup.js: BRAND_HTML, LEGAL_HTML, and the nav in src/lib/account.js): every internal link on every page's… |
| `tests/form-labels-test.mjs` | Form fields in the HTML pages are labelled (read-only): every text, email, password, search, file, number or date input, textarea and select has a visible <label for>, s… |
| `tests/found-issues-fields-test.mjs` | Every numbered write-up in docs/FOUND-ISSUES.md names where the behaviour is, what happens, its impact and its test status, and a section that gives a reproduc… |
| `tests/found-issues-structure-test.mjs` | docs/FOUND-ISSUES.md keeps its table and numbered sections in step, with no gaps. |
| `tests/glossary-facts-test.mjs` | docs/GLOSSARY.md quotes numbers and names from the code (the full-context limit, chunk size, review steps, states, stances, Across size); they must still match. |
| `tests/gpu-device-test.mjs` | ownGpuDevice (src/engine/gpu-device.js): the GPU device of its own that the second speaker model and the word timing use, with the browser's GPU replaced by… |
| `tests/grade-prompt-fields-edges-test.mjs` | What the quiz grader is allowed to send to the model (server/ai/service.js gradePromptFields): every field is cut to a fixed length with whitespace collapsed, and a stored question with missing or wrongly typed fields cannot break it. |
| `tests/grounding-answer-properties-test.mjs` | groundAnswer (server/ai/grounding.js) on generated answers: no wrong citation survives, refs match, flags agree, second run stable. |
| `tests/grounding-extra-test.mjs` | Extra cases for server/ai/grounding.js (beyond service-test.mjs): cleanRefs, quote checks, chapter rules, groundAnswer counts. |
| `tests/grounding-structured-properties-test.mjs` | groundStructured (server/ai/grounding.js) on generated results: real sorted refs, verbatim quotes and evidence, dropped count, stable second run. |
| `tests/hidden-input-test.mjs` | scripts/hidden-input.mjs and how stripe-live-setup.mjs uses it. |
| `tests/html-aria-targets-test.mjs` | The ids that labels and aria attributes point at exist (read-only): every for, aria-labelledby, aria-controls and aria-describedby in the root *.html files n… |
| `tests/html-head-basics-test.mjs` | Basics every page's HTML head must have (the root *.html files): language, character set, mobile viewport, and a page script that exists. |
| `tests/html-heading-structure-test.mjs` | Heading structure of the pages (read-only): every root *.html page except the lab page has one <h1>, except auth.html which has two because its sign-in view… |
| `tests/html-linked-files-exist-test.mjs` | Files the page heads link to exist (read-only): the single stylesheet link in each page (/src/style.css, which the build swaps for src/app.css), the icon and… |
| `tests/html-pages-test.mjs` | The site's HTML pages (read-only): every page that the build lists has the basics a browser and a screen reader need (doctype, language, viewport, a title,… |
| `tests/html-single-module-entry-test.mjs` | Each page starts exactly one script, and it is a module that exists (read-only): the root *.html files hold one `<script type="module" src="/src/...">`, no c… |
| `tests/html-unique-ids-test.mjs` | Element ids in each HTML page are unique (read-only): a repeated id makes label links, aria references and getElementById point at the wrong element. Static… |
| `tests/http-authenticate-test.mjs` | Who is calling? (server/http.js: authenticate, deploymentOrigin). |
| `tests/http-helpers-test.mjs` | Small server helpers (server/http.js): isUuid, isRecoveryToken, sendJson, sendError. |
| `tests/http-read-json-boundaries-test.mjs` | readJson and deploymentOrigin (server/http.js) at their boundaries: exactly 16 KB is accepted and one more is not, empty bodies are an empty object, a Buffer body is read as text, a body streamed in pieces is joined, and the origin falls back from branch address to deployment address. |
| `tests/http-recovery-token-edges-test.mjs` | Recovery-session detection on the server (isRecoveryToken in server/http.js): malformed tokens, equal or missing timestamps, text timestamps and exact method spelling. |
| `tests/http-test.mjs` | server/http.js request parsing: size limit and malformed bodies, whether or not the platform pre-parsed the body. |
| `tests/ignore-files-test.mjs` | .gitignore and .vercelignore: both keep private material out. |
| `tests/images-have-alt-test.mjs` | Every image the app can show has an alt attribute (read-only): each <img> in the root *.html files and in the HTML that scripts under src/ build carries alt,… |
| `tests/imports-resolve-test.mjs` | Import paths (read-only): every relative import in src/, server/ and api/ names a file that exists, and the server and API code never imports from the… |
| `tests/input-limits-test.mjs` | Text boxes in the pages stop typing at the limit the server and the database apply (read-only): course names (80), recording titles (300), exam topics (1000), questions… |
| `tests/insight-kinds-db-test.mjs` | Analysis kinds vs the database (read-only): the four kinds the server can generate and store (server/ai/service.js KINDS: overview, detailed summary, notes, insights)… |
| `tests/insights-api-calls-test.mjs` | Browser side of the intelligence API (src/insights/api.js): requests, error shaping and the streamed answers (server-sent events). |
| `tests/insights-api-unconfigured-test.mjs` | Browser side of the intelligence API (src/insights/api.js) when Supabase is not configured: there is no session to send, so every call fails as a "network"… |
| `tests/insights-page-docs-test.mjs` | docs/modules/insights-page.md quotes constants from src/insights/insights.js (which needs a browser, so it is read as text, not imported). |
| `tests/internal-routes-exist-test.mjs` | Every internal route the app links or navigates to exists (read-only): root-relative href="/..." links in the pages and in script templates, location.replace… |
| `tests/keep-audio-pref-test.mjs` | The keep-audio setting is on unless exactly "0" and survives storage that throws. |
| `tests/lab-extras-basic-test.mjs` | labExtras (accuracy/lab/extras.mjs): the exact-time diagnostics next to the standard metrics. |
| `tests/lab-extras-short-drift-test.mjs` | labExtras: short utterances by duration, speaker-change tolerances and identity drift (accuracy/lab/extras.mjs). |
| `tests/lab-internal-diagnostics-test.mjs` | internalDiagnostics (accuracy/lab/diagnostics.mjs): SparkScribe's own 10 ms-frame accounting. |
| `tests/lab-metrics-parts-test.mjs` | Building blocks of the accuracy lab's speaker metrics (accuracy/lab/metrics.mjs): normalize, evaluatedRegion, optimalMapping and standardMetrics. |
| `tests/lab-reference-test.mjs` | Ground-truth readers for the accuracy lab (accuracy/lab/reference.mjs): readRttm, toSeconds, readSpans. |
| `tests/lab-spans-diagnostics-test.mjs` | Accuracy-lab scoring of partial human labels and frame diagnostics: scoreSpans (accuracy/lab/extras.mjs), frames, hypRunsOf and summary… |
| `tests/lecture-insights-exam-demotion-test.mjs` | Lecture insights (server/ai/service.js generateInsights): an "exam point" whose own line does not mention an assessment is moved to "worth reviewing" instead of being shown as exam information, and the move is counted as a dropped item. |
| `tests/legal-guard-test.mjs` | The legal pages are published final (scripts/build-legal.mjs --final), and a production build refuses draft pages (vite.config.js legal-final-guard):… |
| `tests/library-data-calls-test.mjs` | Library data calls (src/lib/library.js): the requests sent to the database and how replies are shaped. |
| `tests/library-delete-calls-test.mjs` | Library deletes and "recently opened" (src/lib/library.js): deleteTranscripts, markOpened and deleteFolder. |
| `tests/library-display-formats-test.mjs` | Recording lengths, language names, percentages and numbered model lines are formatted as shown on screen. |
| `tests/library-folder-errors-test.mjs` | Course (folder) writes in src/lib/library.js: names are trimmed before they are sent, the duplicate-name and length errors get friendly messages on create and rename alike, and any other database error is passed on unchanged. |
| `tests/library-helpers-test.mjs` | Library helpers (src/lib/library.js): search-snippet highlighting (must stay HTML-safe) and the hours text. |
| `tests/library-page-size-constants-test.mjs` | PAGE_SIZE and SEARCH_PAGE_SIZE (src/lib/library.js): the Library pages in 24s and a search shows 10 at a time. |
| `tests/local-grade-rules-test.mjs` | Instant short-answer check without AI (localGrade in src/insights/tools.js): the 75% rule, accepted alternatives, typo limits by word length, and what is never accepted. |
| `tests/local-grade-test.mjs` | Instant short-answer checking in the browser (src/insights/tools.js localGrade, shortAnswerCorrect): the same words ignoring case, punctuation, filler… |
| `tests/long-recording-parts-test.mjs` | Very long recordings (server/ai/service.js analyze): a transcript too big for one prompt is analysed part by part and the partial results are merged in one more call, while a short one needs a single call. |
| `tests/loops-edge-cases-test.mjs` | Runaway-repetition helpers (src/engine/loops.js): boundaries of the thresholds, token tails, and what is kept or cut. |
| `tests/loops-edge-test.mjs` | Repetition detection (src/engine/loops.js): tail runs, thresholds, single-word vs phrase cuts, punctuation tidy. |
| `tests/loops-rotated-run-test.mjs` | cutTextLoop (src/engine/loops.js): a loop that stopped mid-phrase is the same run rotated, so the cut extends it backwards. |
| `tests/loops-tail-and-cut-test.mjs` | Loop helpers (src/engine/loops.js): isLoopRun thresholds, tailRepetition, wordKeys, cutTextLoop (including a given unit and rotated phrases) and the punctuation tidy-ups. |
| `tests/loops-test.mjs` | Runaway-repetition detection (src/engine/loops.js): thresholds, tail runs, text cutting, punctuation tidying. |
| `tests/loops-thresholds-test.mjs` | Loop thresholds (src/engine/loops.js): where emphasis ends and a runaway loop begins. |
| `tests/mascot-animator-test.mjs` | Mascot clips and animator (src/mascot/motion.js): sampleClip, climbRise, CYCLES, Animator base/clip handling. |
| `tests/mascot-bus-test.mjs` | How the app talks to the mascot (src/mascot/bus.js): mascotSignal and mascotTravel never throw and never need a mascot. |
| `tests/mascot-clips-invariants-test.mjs` | Every keyframed mascot clip in CLIPS (src/mascot/motion.js) is well formed: sorted key times, full finite poses, sane duration and ends. |
| `tests/mascot-clips-rest-test.mjs` | Where the mascot clips (CLIPS in src/mascot/motion.js) start and end: at rest, a full twist for snap-end clips, and a clean hand-back. |
| `tests/mascot-cycles-bounds-test.mjs` | The mascot's looping cycles (CYCLES in src/mascot/motion.js) stay finite and bounded over time, leave REST alone, and mirror correctly per side. |
| `tests/mascot-gait-test.mjs` | The mascot's walking and running cycle (src/mascot/motion.js, CYCLES.gait). |
| `tests/mascot-model-expression-test.mjs` | The mascot's expression controls (buildMascot().expr in src/mascot/model.js): base moods, timed flashes, pulses, the surprise and the eye. |
| `tests/mascot-model-rig-test.mjs` | The 3D mascot model (src/mascot/model.js buildMascot): its joint hierarchy, mirrored limbs, deterministic geometry and clean disposal. |
| `tests/mascot-motion-helpers-test.mjs` | Mascot pose helpers (src/mascot/motion.js): mirror, lerpPose, sampleClip bounds, climbRise, support. |
| `tests/mascot-motion-test.mjs` | Mascot pose maths (src/mascot/motion.js): channels, pose/mirror/lerpPose, smoothstep, support height. |
| `tests/mascot-stage-test.mjs` | The mascot stage (src/mascot/stage.js createStage) with a stand-in WebGL context: pose-to-joint mapping, arm reach, look direction and rendering. |
| `tests/merge-boundary-words-test.mjs` | Joining overlapping chunk transcripts (src/engine/merge.js mergeOverlap): what counts as overlap and what does not. |
| `tests/merge-edges-test.mjs` | Edge cases of engine/merge.js mergeOverlap: empty sides, punctuation/case, fuzzy match, cut-off word, maxWords. |
| `tests/merge-normalisation-test.mjs` | mergeOverlap (engine/merge.js): how words are compared at the seam (case, punctuation, accents), the maxWords limit and the trimming of the outputs. |
| `tests/merge-overlap-edge-test.mjs` | mergeOverlap (src/engine/merge.js): overlap length, tolerated mismatch, cut-off words, empty sides. |
| `tests/merge-overlap-roundtrip-test.mjs` | mergeOverlap (engine/merge.js) as a round trip: cut a text into two chunks that share a few words, merge them, and get the original text back. Checked over many cuts of word lists built from a fixed pseudo-random sequence (no real randomness, so the same cuts run every time). |
| `tests/merge-overlap-rules-test.mjs` | mergeOverlap (src/engine/merge.js), the rules for what counts as a repeated overlap: how many words, case and punctuation, a short single word, and a word cut off at the chunk boundary. |
| `tests/merge-overlap-test.mjs` | Joining overlapping chunk transcripts (src/engine/merge.js mergeOverlap). |
| `tests/metrics-align-properties-test.mjs` | Word alignment behind WER/CER (src/lib/metrics.js) on generated lists: edit distance, op replay, counts, swap symmetry, triangle rule. |
| `tests/metrics-cer-and-pct-test.mjs` | cer() and pct() (src/lib/metrics.js): spaces and Arabic spelling variants don't count as character errors, an empty reference makes every typed character an in… |
| `tests/metrics-normalize-test.mjs` | Text normalisation for the accuracy metrics (src/lib/metrics.js normalizeText, words). |
| `tests/metrics-term-recall-duplicates-test.mjs` | termRecall (src/lib/metrics.js): how repeated, blank and punctuated terms are counted. |
| `tests/metrics-terms-speakers-test.mjs` | Key-term recall and word-level speaker attribution (src/lib/metrics.js termRecall, speakerAttribution). |
| `tests/metrics-test.mjs` | Speaker metrics (accuracy/lab/metrics.mjs) on hand-computed cases. |
| `tests/metrics-text-invariants-test.mjs` | Accuracy metrics (src/lib/metrics.js) on how texts are compared: normalisation is idempotent, spacing and punctuation never count as errors,. |
| `tests/metrics-wer-test.mjs` | Word and character error rates (src/lib/metrics.js align, wer, cer, pct), checked against hand-counted cases. |
| `tests/migration-rollbacks-test.mjs` | Migration rollbacks (read-only): from the AI usage limits migration on, every migration has a matching rollback file in supabase/proposed/rollback/, a… |
| `tests/migrations-cascade-test.mjs` | Migrations (read-only): everything that belongs to a person or a recording goes away with it. |
| `tests/migrations-column-grants-test.mjs` | Migrations (read-only): the browser can never choose who owns a row or change billing state. |
| `tests/migrations-definer-test.mjs` | Migrations (read-only): every function declared `security definer` pins its search_path in the same statement (the security advisor's rule), and no migration drops or… |
| `tests/migrations-doc-test.mjs` | docs/DATABASE-MIGRATIONS.md lists every file in supabase/migrations in order, and its notes on rollbacks and the proposed folder are true. |
| `tests/migrations-function-lineage-test.mjs` | Migrations (read-only): a function redefined by a later migration keeps its security mode (definer or invoker), and its pinned search_path, so a replacement can never qu… |
| `tests/migrations-headers-test.mjs` | Migrations (read-only): every migration file has a 14-digit timestamp name, starts with a comment that says what it does, has a unique timestamp, holds at least one st… |
| `tests/migrations-library-list-test.mjs` | Library listing migration (read-only): library_list and library_stats stay security invoker with a pinned search_path, filter on the caller, clamp the page size and offs… |
| `tests/migrations-order-test.mjs` | Migration file names (supabase/migrations): a 14-digit timestamp, a snake_case name, no two with the same stamp, and listed in time order. |
| `tests/migrations-rls-test.mjs` | Migrations (read-only): every table created in the public schema has row-level security switched on somewhere in the migrations, and every table created in the private… |
| `tests/migrations-search-refinements-test.mjs` | Library search refinements migration (read-only): search_library stays a security invoker function with a pinned search_path, caps the query and page size, re-applies it… |
| `tests/migrations-unlimited-accounts-test.mjs` | Unlimited accounts migration (read-only): the private list is closed to every API role, the helper and the four replaced functions keep their security settings, and the… |
| `tests/mock-provider-coverage-pass-test.mjs` | The mock AI provider (server/ai/mock.js) for the study coverage pass: the "<task>:fill" call and AI_MOCK_UNCOVERED=1. |
| `tests/mock-provider-episode-notes-test.mjs` | The mock AI provider (server/ai/mock.js): the episode_notes answer (summary, outline, one takeaway, no quotes), built from the transcript's own lines and line numbers. |
| `tests/mock-provider-insights-types-test.mjs` | The mock AI provider (server/ai/mock.js) for "insights:<type>" tasks. |
| `tests/mock-provider-task-shapes-test.mjs` | The mock AI provider (server/ai/mock.js) for the small tasks the main mock test does not run: definitions, exam_points, meeting_recap, action_plan and study_guide. Each returns the shape the validators expect, with the planted flaws they must catch. |
| `tests/mock-provider-test.mjs` | The local mock AI provider (server/ai/mock.js): deterministic output, deliberate bad items for the grounding checks, the grade verdicts, failure injection… |
| `tests/model-cache-has-test.mjs` | chunkedCache(...).has (src/engine/model-cache.js): "stored already?" answered from the entry without reading it, and false when Cache Storage is broken. |
| `tests/model-cache-part-size-test.mjs` | Model cache part size (src/engine/model-cache.js): large files are stored in parts that stay under Chromium's 256 MiB single-entry limit, so the 353 MiB Whisper encoder is cached instead of downloaded on every visit. |
| `tests/model-cache-parts-damage-test.mjs` | A model file stored in parts (src/engine/model-cache.js chunkedCache): a missing part, a part of the wrong length or an old index pointing at nothing is a miss (the file is downloaded again, never half-served); files at the part boundary, plain single-piece entries and the metadata of a joined file behave as the header comment describes. |
| `tests/model-cache-query-keys-and-index-test.mjs` | chunkedCache (src/engine/model-cache.js): part keys for URLs that already have a query, the index entry's headers, and replacing an old entry. |
| `tests/model-cache-test.mjs` | The model-file cache (src/engine/model-cache.js) with a broken browser Cache Storage: lookups count as not cached and stores are skipped, never an error… |
| `tests/module-docs-links-test.mjs` | docs/modules/: every `src/…`, `server/…` or `tests/…` path a module guide names must exist, and every guide must be linked from docs/modules/README.md. |
| `tests/module-guides-shape-test.mjs` | docs/modules/: every guide is a real page, not a stub: it starts with a level-1 title, has body text, names the code it describes in backticks, and uses no placeholder wording left over from drafting. |
| `tests/nemotron-diarize-stub-test.mjs` | nemotronDiarize (src/engine/nemotron.js) with stand-in ONNX sessions: turns per-frame speaker logits into {start, end, speaker} segments (sigmoid > 0.5 per… |
| `tests/nemotron-features-test.mjs` | Nemotron front end (src/engine/nemotron.js nemotronFeatures): frame count, log floor and where a tone's energy lands. |
| `tests/nemotron-files-test.mjs` | Which second-model files a device uses (src/engine/nemotron-files.js): half precision first on GPUs that can run it, full precision only with plenty of… |
| `tests/nemotron-long-recording-test.mjs` | nemotronDiarize (src/engine/nemotron.js) on a recording longer than one chunk (340 encoder frames, 27.2 s). |
| `tests/nemotron-pinned-test.mjs` | The second speaker model's pinned download list (src/engine/nemotron-files.js): every file has a SHA-256 to check, the base URL is pinned to one commit (not… |
| `tests/nemotron-step-choice-test.mjs` | Which second-model step file is used and fetched ahead (src/engine/nemotron-files.js): enoughMemory, nemotronGpuSteps and nemotronFilesFor for different devices, half-precision support and amounts of memory. |
| `tests/noindex-header-matches-pages-test.mjs` | The noindex header rule in vercel.json and the noindex tag in the pages agree (read-only): every page that says <meta name="robots" content="noindex"> (excep… |
| `tests/notes-instructions-test.mjs` | notesInstructions and NOTE_TYPES (server/ai/prompts.js): the notes prompt for each kind of recording. |
| `tests/onnx-extra-output-bytes-test.mjs` | extraOutputBytes and withExtraOutput (src/lib/onnx-output.js): the exact protobuf bytes appended to a model file to expose one more output, that appending twice changes nothing, and the original bytes are never modified. |
| `tests/onnx-output-test.mjs` | Appending an extra graph output to an ONNX file (src/lib/onnx-output.js): the exact protobuf bytes, idempotence, input handling. |
| `tests/onset-head-receptive-field-test.mjs` | The word-onset head (onsetScores in src/lib/onset-head.js) with real, non-zero weights: hand-computed scores and the receptive field. |
| `tests/onset-head-shape-test.mjs` | Word-onset head (src/lib/onset-head.js): float16 decoding, the weight-file size check and the output shape. |
| `tests/onset-head-weight-layout-test.mjs` | The word-onset head file format (src/lib/onset-head.js): float16 decoding at its edges and how loadOnsetHead cuts the weights into six parts. |
| `tests/onset-head-weights-test.mjs` | The word-onset head's weights file (src/lib/onset-head.js): halfToFloat on special values, the expected number of weights, how loadOnsetHead splits them, and that an all-zero head scores every frame 0. |
| `tests/onset-test.mjs` | Sentence-click word starts (addendum 4 of accuracy/research/speaker-2026-10-30/PROTOCOL.md): the extra model output appended to an ONNX file… |
| `tests/package-lock-in-sync-test.mjs` | package.json and package-lock.json agree (read-only): the lock's root entry lists the same dependencies and devDependencies, each locked version satisfies it… |
| `tests/package-scripts-test.mjs` | package.json (read-only): every file a script runs exists, the SQL scenarios cover each migration that has a rollback, and the libraries that build… |
| `tests/page-titles-unique-test.mjs` | Page titles and descriptions (read-only): every page has one non-empty title that names SparkScribe (or is marked dev only), no two pages share a title, and the public p… |
| `tests/pages-map-matches-html-test.mjs` | docs/PAGES-MAP.md matches the HTML files: each page's script, and which pages say noindex. |
| `tests/pdf-font-ranges-test.mjs` | Shape of NOTO_RANGES in src/insights/pdf-font-coverage.js: the code-point ranges the embedded PDF font can show. |
| `tests/plan-columns-migrations-test.mjs` | The plan columns the billing server reads (server/billing/config.js PLAN_COLUMNS) all exist in the database migrations, and the fallback list drops only the yearly price. |
| `tests/plan-seeds-match-docs-test.mjs` | Plan seed values (read-only): the prices, allowances and yearly prices the migrations insert for Flash, Bolt and Thunder match the lineup written in docs/PROJECT-CONTE… |
| `tests/prefs-account-sync-test.mjs` | Keeping display preferences on the account (src/lib/prefs.js setMascotPref / setThemePref with accounts switched on): a signed-in change is saved to the account's metadata, a value the account already has is not sent again, a signed-out visitor or sync:false stays local, and a failing account update never loses the local choice. |
| `tests/prefs-test.mjs` | Display preferences (src/lib/prefs.js): mascot mode and appearance, kept in localStorage, announced to the page, and adopted from the account. |
| `tests/premium-feature-names-test.mjs` | The four premium capabilities are spelled the same in the database check, the server gate and the two pages that show them (read-only), and the recording counts quoted i… |
| `tests/preprocess-invariants-test.mjs` | Properties of the audio preprocessing copy (src/engine/preprocess.js) that the pipeline relies on: same length (timestamps stay 1:1), no sample beyond full… |
| `tests/preprocess-soft-limit-test.mjs` | preprocess (src/engine/preprocess.js): a rare loud spike is soft-limited after the gain, never hard-clipped past full scale. |
| `tests/pricing-catalog-edge-test.mjs` | Price wording (src/lib/pricing-catalog.js): money, allowance, price lines, yearly savings, planFromRow. |
| `tests/pricing-catalog-format-test.mjs` | Price and allowance wording (src/lib/pricing-catalog.js): money with and without cents, allowance units, the plan built from a database row, and the price lines that always show the first-month price together with the renewal price. |
| `tests/pricing-catalog-helpers-test.mjs` | Plan text helpers in src/lib/pricing-catalog.js: money, allowance, times, perHour, priceGap, planFromRow, priceLines. |
| `tests/pricing-catalog-invariants-test.mjs` | Plan text in src/lib/pricing-catalog.js over a generated price list: yearly prices are never shown cheaper than they are and savings are never negative. |
| `tests/pricing-catalog-test.mjs` | The four-plan pricing as the page writes it: allowances, prices and the comparisons it states, computed from the same values the database holds (the… |
| `tests/pricing-display-rules-test.mjs` | Price wording rules (src/lib/pricing-catalog.js): the page may never show a first-month price without the renewal price, whole dollars drop their cents, allowances round predictably, and yearly "per month" never looks cheaper than it is. |
| `tests/pricing-format-rules-test.mjs` | Plan text helpers (src/lib/pricing-catalog.js): money, allowance, times, perHour, priceGap, priceLines and planFromRow, including zero, free and introductory prices. |
| `tests/pricing-lineup-test.mjs` | The four-tier lineup from docs/PROJECT-CONTEXT.md run through the price formatting helpers (src/lib/pricing-catalog.js): Free 30 min; Flash $5.99/mo ($1… |
| `tests/pricing-yearly-edges-test.mjs` | lib/pricing-catalog.js formatting: money, allowance, yearly savings and the two price-line shapes, on boundary inputs. |
| `tests/project-context-facts-test.mjs` | docs/PROJECT-CONTEXT.md states the model, the payment gates, the metering switches and the database project; they must match the code and config. |
| `tests/prompts-detailed-expand-test.mjs` | The detailed-summary and keyword-expansion schemas and hints in server/ai/prompts.js. |
| `tests/prompts-instructions-test.mjs` | The instruction builders in server/ai/prompts.js: overviewInstructions, expandInstructions, gradeInstructions, and the fallback for an unknown recording type. |
| `tests/prompts-schemas-test.mjs` | The structured-output schemas in server/ai/prompts.js: every recording type has an insight spec, and every schema is strict (all properties required, no… |
| `tests/prompts-system-test.mjs` | The system prompts in server/ai/prompts.js: the transcript analyst and the Ask prompt both carry the shared "exact meaning" and speaker rules verbatim, and… |
| `tests/provider-production-test.mjs` | getProvider (server/ai/provider.js) on a production deployment. |
| `tests/provider-test.mjs` | Model selection (server/ai/provider.js): taskConfig and getProvider. |
| `tests/public-assets-doc-test.mjs` | docs/PUBLIC-ASSETS.md describes every file in public/, and each path it names exists. |
| `tests/published-time-limits-test.mjs` | Time limits quoted to people match the limits the code and database apply (read-only): the parked unsaved transcript is kept at most one hour (Privacy page), the recent… |
| `tests/qa-across-fixtures-test.mjs` | The synthetic Across-recordings fixtures (qa/fixtures/across.mjs): saved-recording shape, unique ids, and the planted ground truth (a corrected claim, a moving launch date, a decided discount). |
| `tests/qa-e2e-lib-test.mjs` | The browser test helpers (qa/e2e/lib.js) that need no page: makeWav, runTests, assert, eq, waitFor and knobs. |
| `tests/qa-harness-seed-test.mjs` | The QA harness seed (qa/harness/seed.json) is exactly what make-seed.mjs writes (run from a temporary copy) and its four recordings have the shape the browser suites rely on. |
| `tests/qa-scripts-parse-test.mjs` | The QA and research scripts that npm test never runs still parse, their local and harness-absolute imports exist, and each browser suite exports a function and opens with a comment. |
| `tests/qa-static-stall-server-test.mjs` | The stalling static server (qa/harness/static-stall.mjs) from a temporary copy over a fake build: site headers, clean URLs, 404 and 403 answers, and the /__stall switch that stops the FFmpeg download after 1 MiB. |
| `tests/qa-suites-docs-test.mjs` | The QA guides (docs/testing browser, SQL and AI evaluation) name every suite file, harness endpoint, knob and measure that really exists, and test:sql lists every SQL script but the network one. |
| `tests/quiet-point-test.mjs` | Finding the pause between two sentences that follow each other closely (src/lib/seek.js quietPoint): the quietest 10 ms step of the span, for float and 16-bit samples, and null when the span is too short or outside the audio. |
| `tests/quiz-engine-accessors-test.mjs` | Quiz run accessors (src/insights/quiz-engine.js): the current item, how many questions are answered and how many were right, |
| `tests/quiz-engine-test.mjs` | Practice Quiz run state (src/insights/quiz-engine.js): queue building, option order, scoring, retake-missed, summary. |
| `tests/quiz-run-flow-test.mjs` | Practice Quiz run lifecycle (src/insights/quiz-engine.js): start, answer, advance, summary, then retake only the missed. |
| `tests/quiz-run-selection-and-order-test.mjs` | newRun and summary (src/insights/quiz-engine.js): which questions a run contains, its kind, and option order. |
| `tests/quiz-run-state-edges-test.mjs` | insights/quiz-engine.js: building a run, scoring, overriding and summarising, on small hand-made quizzes. |
| `tests/quiz-sound-failures-test.mjs` | Practice Quiz answer sounds (src/lib/quiz-sound.js) on a device where audio fails: no audio context, then one, and a note that throws while playing. |
| `tests/quiz-sound-test.mjs` | Practice Quiz answer sounds (src/lib/quiz-sound.js): the on/off setting kept in this browser, and that sounds are only made when they are on. |
| `tests/recording-types-match-db-test.mjs` | The recording types the app offers match the database check, each has a label, and unknown types become general. |
| `tests/recovery-age-test.mjs` | lib/recovery.js: how a password-reset session is recognised (recoveryAge / isFreshRecovery) and the one-time reset link kept in sessionStorage. |
| `tests/recovery-guard-test.mjs` | Password-reset sessions (src/lib/recovery.js): endSession and guardRecovery, the parts that act on a session. |
| `tests/recovery-session-test.mjs` | Password-reset sessions (src/lib/recovery.js): how old a reset session is, whether it is still fresh, and the one-tab, single-use hand-off of a reset link. |
| `tests/related-material-brand-test.mjs` | "Add related material" row (src/lib/related-material.js) and the logo pulse (src/lib/brand.js), with small stand-ins for the page. |
| `tests/related-material-details-panel-test.mjs` | The "coming soon" Details panel that the add button opens (src/lib/related-material.js, src/lib/details-pop.js): label, four rows, expanded state, closing on a second click. |
| `tests/related-material-html-test.mjs` | The "Add related material" row (src/lib/related-material.js): the markup for both modes, and that every button in a root opens its "coming soon" panel. |
| `tests/repo-layout-test.mjs` | Repository layout (read-only checks): migrations are named and ordered the way the database tools expect, every function named in vercel.json exists, every… |
| `tests/reset-link-storage-test.mjs` | The password-reset link kept in this tab (src/lib/recovery.js keepResetLink / peekResetLink / takeResetLink / dropResetLink): stored in sessionStorage, readable until it is taken, single use, and ignored when too short, too old or unreadable. |
| `tests/retrieve-bm25-excerpts-test.mjs` | Ask retrieval scoring and prompt lines (server/ai/retrieve.js): bm25, formatExcerpts, needsRetrieval, selectContext with no match. |
| `tests/retrieve-chunks-test.mjs` | How a long transcript is prepared for Ask (server/ai/retrieve.js): tokenize and buildChunks. |
| `tests/retrieve-select-test.mjs` | Choosing which lines of a long recording Ask sees (server/ai/retrieve.js): bm25, needsRetrieval, selectContext, formatExcerpts. |
| `tests/retrieve-tokenize-chunks-test.mjs` | Ask retrieval basics (server/ai/retrieve.js): tokenize (stop words, stemming, accents) and buildChunks (grouping lines). |
| `tests/safe-next-redirect-test.mjs` | safeNext, esc and consentUrl (src/lib/account.js): the same-site redirect guard and HTML escaping. |
| `tests/secrets-hygiene-test.mjs` | Repo hygiene: nothing that looks like a real secret is committed, and no .env file other than .env.example is tracked. |
| `tests/security-headers-doc-test.mjs` | docs/SECURITY-HEADERS.md says what vercel.json sends: the header table, the cache rule, the noindex paths and the function limits. |
| `tests/seek-anchor-shift-test.mjs` | Where sentence playback starts (seekToSentence and sentenceAnchor in src/lib/seek.js): invariants when word times, bias, lead and prevEnd change. |
| `tests/seek-anchor-test.mjs` | Where a sentence starts in the word times (src/lib/seek.js sentenceAnchor / seekToSentence): the onset of its first word, the floor that keeps out the speech before it, bias handling, and the null answers for missing word times. |
| `tests/seek-quiet-point-edges-test.mjs` | lib/seek.js quietPoint at its limits: windows too short, clamping to the samples, 16-bit scale, ties and window edges. |
| `tests/seek-quiet-point-test.mjs` | quietPoint (src/lib/seek.js): the quietest 10 ms step in a window, int16 scaling, tiny windows, and empty anchors. |
| `tests/seek-quiet-point-window-test.mjs` | quietPoint (src/lib/seek.js): the window it searches, and how 16-bit samples are scaled. |
| `tests/seek-test.mjs` | Where playback starts for a sentence (src/lib/seek.js): sentenceAnchor, seekToSentence, quietPoint. |
| `tests/segments-answers-test.mjs` | Answer classification in src/lib/segments.js: NOT_FOUND, isNotFound, isNegativeAnswer, refersToPlayback, isFollowUp (extra cases beyond service-test.mjs). |
| `tests/segments-citation-edge-test.mjs` | citedIds, splitCitations, estimateTokens and modelLine (src/lib/segments.js): grouping, duplicates, invalid ids, rounding. |
| `tests/segments-citations-edges-test.mjs` | lib/segments.js: citation parsing and the small question/answer classifiers, on awkward inputs. |
| `tests/segments-citations-test.mjs` | Citation handling in src/lib/segments.js: citedIds, splitCitations, modelLine, estimateTokens. |
| `tests/segments-clock-citations-properties-test.mjs` | Clock text and citations (src/lib/segments.js) on generated input: fmtClock/parseClock round trip, citedIds and splitCitations agreement. |
| `tests/segments-clock-edge-test.mjs` | parseClock and fmtClock (src/lib/segments.js) on edge input: bad parts, negatives, hours, and the round trip. |
| `tests/segments-clock-test.mjs` | Clock helpers of src/lib/segments.js: parseClock ("1:02:03" -> seconds) and fmtClock (seconds -> "m:ss" / "h:mm:ss"). |
| `tests/segments-intent-heuristics-test.mjs` | isNotFound, isNegativeAnswer, refersToPlayback, isFollowUp and normalizeRecordingType (src/lib/segments.js). |
| `tests/segments-row-filtering-test.mjs` | segmentsFromRow and toStoredSegments (src/lib/segments.js): which saved lines are kept, how missing fields are filled in, the older text-only format, and the stored sh… |
| `tests/segments-rows-test.mjs` | segmentsFromRow in src/lib/segments.js: stored segments, and the paragraph fallback for older saves. |
| `tests/segments-storage-roundtrip-test.mjs` | Saving and re-reading transcript lines (src/lib/segments.js): stored form and segmentsFromRow keep text, speakers, order and original labels. |
| `tests/segments-stored-roundtrip-test.mjs` | toStoredSegments, segmentsToStored and segmentsFromRow (src/lib/segments.js): stored shape, orig labels, coarse text-only rows. |
| `tests/segments-stored-test.mjs` | The stored (compact) segment form in src/lib/segments.js: toStoredSegments, segmentsToStored, normalizeRecordingType. |
| `tests/segments-text-classifiers-test.mjs` | Small text helpers in src/lib/segments.js: parseClock and fmtClock round trips and bad input, citedIds, estimateTokens, normalizeRecordingType, and the question/answer classifiers (isFollowUp, refersToPlayback, isNegativeAnswer). |
| `tests/sentence-onsets-test.mjs` | sentenceOnsets and alignWords edge cases in src/lib/align-words.js (when each sentence of a paragraph starts). |
| `tests/sentence-starts-timed-test.mjs` | sentenceStartsTimed (src/lib/breath.js): where each sentence of a paragraph starts playing, from the words' own times. |
| `tests/sentence-timing-decode-alias-test.mjs` | decodeLowRate (src/lib/sentence-timing.js) is the old name kept for recordings saved before envelopes existed: it must stay the very same function as decodeFor… |
| `tests/sentence-timing-decode-test.mjs` | decodeForTiming (src/lib/sentence-timing.js): 16 kHz mono 16-bit mixdown, clamping, size and memory limits, failures. |
| `tests/sentence-timing-test.mjs` | Sentence-click timing (src/lib/sentence-timing.js createSentenceTiming) without a worker: stored word times, the fallbacks while a paragraph is not timed,… |
| `tests/seo-pricing-summary-test.mjs` | The build-time pricing text in scripts/seo.mjs, fed hand-made plans so every price and sentence can be checked: pricingDescription (the meta description), pricingStatic (the no-JavaScript summary inside #plans) and the offers in jsonLd. |
| `tests/seo-test.mjs` | SEO guarantees (scripts/seo.mjs, public/robots.txt, public/sitemap.xml, the pages' <head>): every sitemap URL is a real, indexable page with its own… |
| `tests/server-db-across-and-plan-test.mjs` | The parts of the server database store (server/db.js) that serve Thunder history, the ledger and the plan: activeAi, settleAi, entitlements, saveAcross, listAcross, acrossItemsFor, deleteAcross and transcriptionTitles. |
| `tests/server-db-save-question-test.mjs` | saveQuestion (server/db.js): keeps an Ask answer in transcription_questions with its usage, and returns null instead of throwing when the database refuses. |
| `tests/server-db-store-test.mjs` | The server's database store (server/db.js): insights and tools ("artifacts") bookkeeping, as requests to the database. |
| `tests/service-constants-test.mjs` | Constants of the AI service (server/ai/service.js) and the retrieval budgets (server/ai/retrieve.js). |
| `tests/service-detailed-summary-test.mjs` | generate() in server/ai/service.js for a detailed summary, with the in-memory store and the mock provider: sections are grounded and kept in order, the speaker table is added, a second request is served from storage, and bad requests are refused with their codes. |
| `tests/service-grade-guards-test.mjs` | Short-answer grading guards (server/ai/service.js gradeShortAnswer): refused before any AI is called or any usage is reserved. |
| `tests/service-grade-verdicts-test.mjs` | Short-answer grading (service.js gradeShortAnswer) once a quiz question is found: the prompt, the cleaned-up verdict and the usage ledger. |
| `tests/service-insight-takeover-test.mjs` | generate (server/ai/service.js): a result another request is still writing is returned as it is; a stale one is taken over. |
| `tests/service-prepare-study-map-test.mjs` | prepareStudyMap (server/ai/service.js): which recordings get a map ahead of time, and what happens when one is already being built. |
| `tests/service-prompt-header-test.mjs` | service (server/ai/service.js): the header line the model sees before the transcript (length, speaker codes and shares). |
| `tests/service-test.mjs` | Server pipeline tests with the in-memory store + mock provider (no network, no key). |
| `tests/service-transcript-limits-test.mjs` | Which recordings the AI service (server/ai/service.js) will work on at all, with the in-memory store. |
| `tests/sound-wave-mount-test.mjs` | The sound wave background (mountSoundWave in src/electric/sound-wave.js) with a stand-in WebGL context: it mounts once, gives up quietly without WebGL, draws one still… |
| `tests/source-hygiene-test.mjs` | App source stays free of risky leftovers (read-only): no debugger statement, eval(), new Function() or document.write() in src/, api/ or server/, and console… |
| `tests/speaker-attribution-gaps-test.mjs` | Word-level speaker attribution when the hypothesis drops or adds words (src/lib/metrics.js speakerAttribution). |
| `tests/speaker-names-dom-test.mjs` | Renaming speakers inside rendered results (src/lib/speaker-names.js: applyNames, watchNames). |
| `tests/speaker-names-edges-test.mjs` | lib/speaker-names.js: when a rename is applied to AI results, and that only whole names are replaced. |
| `tests/speaker-names-majority-threshold-test.mjs` | nameMapFromSegments / renameInText (src/lib/speaker-names.js): the 70 % rule and names with special characters. |
| `tests/speaker-names-map-test.mjs` | Speaker renames in AI results (src/lib/speaker-names.js): the original-to-current name map only keeps unambiguous renames (70% rule), and renameInText replaces whole names only, longest first, with no regex or "$&" surprises. |
| `tests/speaker-names-rename-boundaries-test.mjs` | renameInText and nameMapFromSegments (src/lib/speaker-names.js): whole-name matching ("Speaker 1" never touches "Speaker 10"), the 70% rule for when a rename counts as clear, and which segments are ignored. |
| `tests/speaker-names-rename-edge-test.mjs` | nameMapFromSegments and renameInText (src/lib/speaker-names.js): the 70 % rule, Unknown, whole-name replacement. |
| `tests/speaker-names-test.mjs` | Speaker names in AI results after a rename (src/lib/speaker-names.js): name map and plain-text renaming. |
| `tests/speaker-refs-orig-codes-test.mjs` | Stable codes for Ask answers (src/lib/speaker-refs.js origCodes / origResolver / renderAskSpeakers) and the transcript fingerprint (transcriptBasis /… |
| `tests/speaker-refs-ranges-edge-test.mjs` | toRanges, fromRanges, dominantSpeaker and hasTokens (src/lib/speaker-refs.js): runs, caps, thresholds. |
| `tests/speaker-refs-ranges-test.mjs` | Line ranges and the speaker table (src/lib/speaker-refs.js: toRanges, fromRanges, speakerTable, dominantSpeaker) at their edges. |
| `tests/speaker-refs-rename-flow-test.mjs` | Speaker references in AI results (src/lib/speaker-refs.js) end to end: codes written by a model are stored as {{S1}} and shown with current names. |
| `tests/speaker-refs-render-test.mjs` | Showing speaker codes (src/lib/speaker-refs.js): hasTokens, codedLine, renderSpeakers, origCodes / origResolver. |
| `tests/speaker-refs-table-and-tokens-test.mjs` | speakerTable, codedLine, tokenizeSpeakers, speakerResolver and renderSpeakers (src/lib/speaker-refs.js): codes, renames, verbatim fields. |
| `tests/speaker-refs-table-shares-test.mjs` | Speaker codes and line ranges (src/lib/speaker-refs.js): toRanges / fromRanges, speakerTable codes and talk shares, dominantSpeaker, hasTokens and renderSpeakers. |
| `tests/speaker-refs-tokenize-test.mjs` | tokenizeSpeakers (src/lib/speaker-refs.js): a model's written-out speaker mentions become {{S1}} tokens, but only where they plainly name a speaker. |
| `tests/speaker-resolver-votes-test.mjs` | Turning speaker codes in a stored result back into names (src/lib/speaker-refs.js speakerResolver, resolveContent): the name most of a speaker's lines carry now wins, "Unknown" lines never win over a real name, a restructured transcript falls back to the name the result was made with, and a name is looked up once per code. |
| `tests/speaker-words-runs-plan-test.mjs` | Speaker mapping per line (src/engine/speaker-words.js): labelMap, runsIn short-run joining, planLines main speaker. |
| `tests/speaker-words-split-merge-test.mjs` | splitLine (engine/speaker-words.js): pieces with fewer words than minWords join their neighbour, neighbours of one person rejoin, and the words and line edges never change. |
| `tests/speaker-words-split-properties-test.mjs` | Seeded random checks of splitLine, runsIn and planLines (src/engine/speaker-words.js): no word is lost, moved or rewritten. |
| `tests/speaker-words-test.mjs` | Speaker labels after transcription (src/engine/speaker-words.js): lines keep their text; the checked speaker result relabels them, and splits a line at its… |
| `tests/speaker-words-words-test.mjs` | wordsOf and the tuned constants in src/engine/speaker-words.js (the values were chosen on development recordings, so a change to them should be deliberate… |
| `tests/speed-menu-test.mjs` | The playback speed menu (src/electric/speed-menu.js): the button shows the current speed, opens a menu of speeds, picking one applies it and closes the menu, keys move and close. |
| `tests/split-sentences-properties-test.mjs` | splitSentences (src/lib/breath.js) on many texts: pieces rebuild the text, offsets, quotes, abbreviations, decimals, and sentenceStarts order. |
| `tests/split-sentences-test.mjs` | Sentence splitting and paragraph lookup in src/lib/breath.js: splitSentences and paragraphIndexAt. |
| `tests/srs-readback-edges-test.mjs` | insights/srs.js: reading a stored schedule defensively, and the rating steps at the ends of the ladder. |
| `tests/srs-schedule-test.mjs` | Flashcard spaced review (src/insights/srs.js) over a whole study history: the ladder is walked step by step, a lapse restarts it, and a full set stays… |
| `tests/srs-sequences-test.mjs` | Spaced review (src/insights/srs.js) over generated rating sequences: step bounds, again/good/easy rules, due days, read-back, saved size. |
| `tests/srs-test.mjs` | Spaced review for flashcards (src/insights/srs.js): interval ladder, rating rules, due cards, stored-shape cleaning. |
| `tests/srs-unknown-rating-and-ladder-top-test.mjs` | srs (src/insights/srs.js): an unknown rating counts as "good", the ladder stops at its top, and stored values are clamped. |
| `tests/stripe-auth-test.mjs` | A key Stripe rejects (401) is reported as a key problem, never as missing permissions; Stripe's masked key echo is redacted; a setup key with the Production… |
| `tests/stripe-key-edges-test.mjs` | resolveStripeKey edge cases (scripts/stripe-key.mjs): odd arguments, spacing, key shapes and where the key came from. |
| `tests/stripe-key-test.mjs` | How scripts/stripe-setup.mjs gets its Stripe key (scripts/stripe-key.mjs), including the way stripe-live-setup.mjs starts it. |
| `tests/stripe-permissions-helpers-test.mjs` | Small helpers of the Stripe key checker (scripts/stripe-permissions.mjs): isAuthError, classifyExcess, clean, report, reportExcess. |
| `tests/stripe-permissions-test.mjs` | scripts/stripe-permissions.mjs: how Stripe's answers are read, with fake clients (no network, no Stripe account). |
| `tests/stripe-webhook-guards-test.mjs` | POST /api/stripe-webhook (api/stripe-webhook.js): what it refuses before any event is handled. |
| `tests/stripe-webhook-signed-test.mjs` | POST /api/stripe-webhook (api/stripe-webhook.js) with a correctly signed, fresh event. |
| `tests/study-attribution-coverage-test.mjs` | Study item guards in server/ai/study.js: sameQuestion, restates, uncoveredConcepts, keepsAttribution, inheritRefs. |
| `tests/study-attribution-stances-test.mjs` | keepsAttribution (server/ai/study.js) on stances and spellings the first test misses: criticized claims answered No, criticism wording, quotations, accents and short holder names. |
| `tests/study-fill-test.mjs` | fillInstructions and speakerNote (server/ai/study.js): the prompt that asks for one flashcard or question per concept that has none yet, and the speaker… |
| `tests/study-helpers-test.mjs` | Small study-engine helpers (server/ai/study.js) not covered in study-test.mjs: contentWords, lecturerWord, sameQuestion, uncoveredConcepts, inheritRefs,… |
| `tests/study-instructions-test.mjs` | Prompt builders for flashcards and quizzes (server/ai/study.js): the count ceiling, settings, speaker notes and shared rules. |
| `tests/study-items-flashcards-test.mjs` | studyItems (server/ai/studyrun.js) for flashcards: concepts are picked from a stored study map, written, checked and returned with coverage and quality notes. |
| `tests/study-items-quiz-test.mjs` | studyItems (server/ai/studyrun.js) for the practice quiz: a multiple-choice question is checked option by option, and when the check call fails, questions with options are NOT shipped (unchecked choices could be wrong). |
| `tests/study-recheck-paths-test.mjs` | The second check of a repaired item in studyItems (server/ai/studyrun.js, flashcards): a card the first check re-words is checked once more; it ships only if that re-check confirms it. |
| `tests/study-schemas-strict-test.mjs` | The schemas the study engines and the Create tools hand to the model (server/ai/study.js, studymap.js, tools.js) are strict: every object lists all its… |
| `tests/study-shuffle-truefalse-test.mjs` | Study helpers in server/ai/study.js: shuffle (deterministic), shuffledKeys (balanced), pickTrueFalse (chooses the version asked). |
| `tests/study-spares-trim-test.mjs` | studyItems (server/ai/studyrun.js, flashcards). |
| `tests/study-test.mjs` | Study engine 2 checks (server/ai/study.js) and stable speaker references (src/lib/speaker-refs.js). |
| `tests/study-true-false-test.mjs` | pickTrueFalse and shuffledKeys (server/ai/study.js): how true/false questions get their answer after the model has written each one TRUE with a false_statement. |
| `tests/study-validate-flashcards-test.mjs` | Flashcard validation (study.js validateFlashcards): which model-written cards are kept, repaired or dropped, and why. |
| `tests/study-validate-quiz-test.mjs` | Quiz validation (server/ai/study.js validateQuiz): which model-written questions are kept, fixed or dropped, and why. |
| `tests/study-wording-guards-test.mjs` | Question-quality guards in server/ai/study.js: isCircular, vagueStart, lecturerWord, dropNeedlessAttribution. |
| `tests/studyguide-compose-test.mjs` | Study guide composition (server/ai/studyrun.js: studyGuide). |
| `tests/studymap-apply-checks-properties-test.mjs` | applyChecks (server/ai/studymap.js) on generated items and checker replies: each item kept or counted dropped once, nothing invented, answers stay in options. |
| `tests/studymap-edges-test.mjs` | Study map edges (server/ai/studymap.js): sectionize cuts, buildMap merges and ids, selectConcepts counts and coverage. |
| `tests/studymap-helpers-test.mjs` | Study-map helpers (server/ai/studymap.js) not covered in studymap-test.mjs: cautionFor, lectureOverview, optionsLine, transcriptWordSet, and how… |
| `tests/studymap-prompts-test.mjs` | Prompt builders and stored-map lookup for the study map pipeline (server/ai/studymap.js, server/ai/studyrun.js): sectionInstructions,… |
| `tests/studymap-test.mjs` | Study engine 3, pure parts (server/ai/studymap.js): sections, the merged map, selection, checks, names. |
| `tests/studymap-text-helpers-test.mjs` | Study map text helpers in server/ai/studymap.js: lectureOverview, optionsLine, cautionFor, transcriptWordSet, unseenNames. |
| `tests/studyrun-map-reuse-test.mjs` | Reusing a stored study map (server/ai/studyrun.js: storedMap, studyMap, MAP_WAIT_MS, composeInstructions). |
| `tests/studyrun-stored-map-test.mjs` | Study map reuse (server/ai/studyrun.js storedMap): which stored engine-3 results may be reused as a transcript's study map. |
| `tests/subtitles-generated-test.mjs` | SRT and WebVTT output (src/insights/export.js) on generated transcripts: numbering, times, one text line per cue, arrows, escaping, no overlap. |
| `tests/supabase-configured-test.mjs` | The browser's Supabase module when the site HAS settings (src/lib/supabase.js): the shared client, the keepalive logout, the cached sign-in settings and the… |
| `tests/supabase-unconfigured-test.mjs` | The browser's Supabase module when the site has no Supabase settings (src/lib/supabase.js): account features hide and nothing makes a network request. |
| `tests/talk-time-gates-test.mjs` | The 5 s talking-time rule and people limits shared by combine.js (primaryCount, shouldCombine) and voice-guard.js (peopleIn, useCombined). |
| `tests/terms-plan-table-test.mjs` | The plan table in the Terms page and the yearly answer in the Help page quote the same prices, allowances and features the migrations seed (read-only): monthly and yearl… |
| `tests/test-file-style-test.mjs` | Style of the test files themselves (tests/*-test.mjs): each starts with a comment that says what it covers (the test index is built from it), can fail (assert, throw or a non-zero exit), and ends by reporting how many checks passed. |
| `tests/test-headers-test.mjs` | Every test script opens with its own one-line "//" comment (the test index is built from it), and no two scripts share one. |
| `tests/test-index-complete-test.mjs` | docs/testing/test-index.md lists every test script in tests/ exactly once, and lists nothing that does not exist, so the index cannot drift from the folder. |
| `tests/test-references-resolve-test.mjs` | The files the tests themselves point at exist (read-only): every relative import (`from '../src/x.js'`, `import('../x')`) and every literal `new URL('../path… |
| `tests/test-script-wiring-test.mjs` | Repo hygiene: every tests/*-test.mjs file is listed in the "test" script of package.json exactly once, and every file the script names exists. |
| `tests/theme-boot-run-test.mjs` | The inline theme boot script (src/lib/theme.js: THEME_BOOT) actually run: the snippet is evaluated in an isolated context with a stand-in document,… |
| `tests/theme-switch-test.mjs` | The Light / Dark switch (src/lib/theme-toggle.js switchTheme): instant when it can't animate, otherwise inside a view transition that applies the theme synchronously. |
| `tests/theme-system-follows-device-test.mjs` | theme (src/lib/theme.js): "System" follows the device's light/dark setting live, and another tab's change is picked up. |
| `tests/theme-test.mjs` | Appearance preference (src/lib/theme.js): getThemePref, resolvedTheme, applyTheme, THEME_BOOT. |
| `tests/theme-toggle-append-fallback-test.mjs` | mountThemeToggle (src/lib/theme-toggle.js) with no account slot: the button is added at the end of the page's own top-bar row (.topbar-right), and a second call finds… |
| `tests/theme-toggle-mount-test.mjs` | mountThemeToggle (src/lib/theme-toggle.js): the top-bar button, its label, its place in the bar, and repainting. |
| `tests/thunder-dialog-test.mjs` | The Thunder upgrade dialog (src/electric/thunder.js openThunderDialog): feature copy, plan sentence, Pricing link, Not now. |
| `tests/timing-plan-gpu-test.mjs` | Which word-timing model runs where (src/lib/timing-plan.js timingPlan): half precision on the GPU when it has shader-f16, full precision on the GPU when it does not, and the processor only when there is no usable GPU. |
| `tests/timing-plan-test.mjs` | Which word-timing model runs where (src/lib/timing-plan.js). |
| `tests/tool-settings-exhaustive-test.mjs` | Create-tool settings (src/lib/tool-settings.js): every combination has its own key, hostile input falls back, instructions tidied and capped. |
| `tests/tool-settings-fallbacks-test.mjs` | Create-tool settings (src/lib/tool-settings.js): unknown values and unknown tools fall back safely, the cache key only names non-default choices, instructions are trimmed and capped, legacy keys map back, and the quiz length table covers short and long recordings. |
| `tests/tool-settings-keys-edge-test.mjs` | Cache keys from normalizeToolSettings (src/lib/tool-settings.js): defaults omitted, fallbacks, pinned instructions fingerprint, g2 prefix. |
| `tests/tool-settings-keys-test.mjs` | lib/tool-settings.js: the cache key a Create tool's settings produce, defaults left out, instruction fingerprints, engine-2 key prefix and the quiz length… |
| `tests/tool-settings-labels-edge-test.mjs` | quizQuestionCount and describeSettings (src/lib/tool-settings.js): question counts by length, labels of non-default choices, defaults are real options. |
| `tests/tool-settings-quiz-counts-test.mjs` | quizQuestionCount, isEngine2Key and legacyKeyOf (src/lib/tool-settings.js): how many questions a quiz asks for by length and recording time, and how stored result keys map between the older and newer study engine. |
| `tests/tool-settings-spec-test.mjs` | The shape of TOOL_SETTINGS (src/lib/tool-settings.js): every setting has a label, a default that is one of its own options, and every default produces the… |
| `tests/tool-settings-test.mjs` | Create-tab tool settings and cache keys (src/lib/tool-settings.js). |
| `tests/tools-catalog-docs-test.mjs` | The Create tools catalog guide (docs/modules/create-tools-catalog.md) against the code (server/ai/tools.js): every tool has a section and appears in the… |
| `tests/tools-count-details-test.mjs` | Server tool helpers in server/ai/tools.js: cardCount sizes and unverifiedDetails (details the recording never mentions). |
| `tests/tools-drafts-and-recap-test.mjs` | Create-tool hooks in server/ai/tools.js that the other tool tests do not reach: the meeting recap's participant list (built from the transcript, never from the model), the "check before sending" flags on the follow-up email and the reply draft, and the user's own request being authorised in both. |
| `tests/tools-engine-routing-test.mjs` | Which generation path each Create tool takes (server/ai/tools.js): the study guide, flashcards and quiz run on study engine 3, every other tool takes the single-call path, and only engine 3 tools list an itemsKey. |
| `tests/tools-model-output-contract-test.mjs` | What every Create tool in server/ai/tools.js promises the rest of the server, for all tools at once: each has a name for the model call, a schema, instructions that read as finished text, and a validator (and optional tidy-up step) that survives a model answer with nothing in it, with fields set to null, and reports a count of dropped items. |
| `tests/tools-test.mjs` | Phase 5 tool pipeline with the in-memory store + mock provider (no network, no key, no cost). |
| `tests/tools-validators-test.mjs` | The checks each Create-tab tool runs after the model answers (server/ai/tools.js): Action Plan, Exam Points, Study Guide, Definitions, the exam wording test… |
| `tests/transcript-basis-invariants-test.mjs` | The transcript fingerprint (transcriptBasis in src/lib/speaker-refs.js): what it ignores (names, ids, spacing) and what it must notice. |
| `tests/transcripts-data-calls-test.mjs` | Saved transcripts (src/lib/transcripts.js): the save/update/delete requests, retry safety, and the sign-in hand-off. |
| `tests/transcripts-error-paths-test.mjs` | What the saved-transcript calls do when the database says no (src/lib/transcripts.js): every call throws the database's own error so the page can show it, an empty answer from an update or delete means "not yours or already gone" and says so. |
| `tests/transcripts-fmtdate-test.mjs` | fmtDate (src/lib/transcripts.js): the "date · time" line shown on a recording. |
| `tests/transcripts-format-edges-test.mjs` | lib/transcripts.js display helpers and the .txt parser at their edges. |
| `tests/transcripts-helpers-test.mjs` | Transcript helpers (src/lib/transcripts.js): duration text, language names, the .txt parser and the "sign in to save" stash. |
| `tests/transport-controls-test.mjs` | The saved-recording audio transport (src/electric/transport.js: mountTransport). |
| `tests/transport-duration-fallback-test.mjs` | The transport's length (src/electric/transport.js): the audio duration when real, else the page's own length, else 0. |
| `tests/transport-keyboard-test.mjs` | Keyboard shortcuts of the saved-recording transport (src/electric/transport.js): space plays/pauses, arrows jump five seconds, M mutes. |
| `tests/troubleshooting-facts-test.mjs` | docs/TROUBLESHOOTING.md names files, ports, limits and defaults; this checks the ones that can be read from the code. |
| `tests/troubleshooting-names-exist-test.mjs` | The code names used in docs/TROUBLESHOOTING.md are real (read-only): every identifier written in backticks (camelCase functions and variables, UPPER_SNAKE se… |
| `tests/tuned-constants-doc-test.mjs` | docs/modules/tuned-constants.md (read-only): the values the page lists for the tuned constants are the values the code exports, and every test the page says pins a const… |
| `tests/unknown-speaker-label-test.mjs` | The "Unknown" speaker label means the same thing in every module that writes or reads it. |
| `tests/unseen-names-edges-test.mjs` | unseenNames (server/ai/studymap.js): finds names in a written item that the transcript never contains, so the item can carry a "spelled differently in the transcript" caution. |
| `tests/usage-cost-test.mjs` | AI cost estimate (server/ai/usage.js estimateCost): per-model prices, cache rates, Haiku long-prompt tier, unknown models. |
| `tests/usage-log-file-test.mjs` | The optional usage log file (server/ai/usage.js, AI_USAGE_LOG): each metered call is appended as one JSON line, nothing is written on Vercel, and a log file that cannot be written never breaks the request. |
| `tests/usage-meter-test.mjs` | AI usage meter (server/ai/usage.js createMeter): what is logged per call, failed calls, cached results, ledger settling. |
| `tests/vercel-functions-config-test.mjs` | vercel.json functions (read-only): every function pattern names api files that exist, each AI endpoint (ask, insights, tools, across) has a time limit, the limits are… |
| `tests/vite-env-hook-load-test.mjs` | The test helper tests/vite-env-hook.mjs: it rewrites import.meta.env to an empty object only in module files under src/, and leaves every other file, format an… |
| `tests/voice-guard-constants-test.mjs` | The tuned limits in src/engine/voice-guard.js: sample lengths and the voice-matching threshold. |
| `tests/voice-guard-merge-chains-test.mjs` | mergeSameVoices and centroidsOf (src/engine/voice-guard.js) on the cases that are easy to get wrong: a chain of similar voices, the threshold itself, who keeps the name, and speakers with no fingerprint. |
| `tests/voice-guard-merge-properties-test.mjs` | Same-voice merging (mergeSameVoices, voiceSamples, centroidsOf in src/engine/voice-guard.js) as properties over seeded random transcripts. |
| `tests/voice-guard-samples-test.mjs` | Voice fingerprint sampling in src/engine/voice-guard.js: voiceSamples (which stretches), centroidsOf (average voice), constants. |
| `tests/voice-guard-stretch-selection-test.mjs` | voiceSamples / centroidsOf (src/engine/voice-guard.js): which stretches fingerprint a voice, and how they combine. |
| `tests/voice-guard-test.mjs` | The same-voice check on the combined speaker result (src/engine/voice-guard.js): which stretches are fingerprinted, average voices, merging two names for… |
| `tests/web-manifest-test.mjs` | public/site.webmanifest: the installable-app description is valid JSON, points at real files and is linked from the pages. |
| `tests/whisper-control-test.mjs` | WhisperControl and TokenLogprobRecorder (src/engine/decoding.js) driven by hand-made logits: forced language/task tokens, the no-speech probability, token… |
| `tests/whisper-timestamp-rules-test.mjs` | WhisperControl in timestamp mode (src/engine/decoding.js, timestampRules). |
| `tests/word-timing-test.mjs` | timeClip (src/engine/word-timing.js): word times for a transcript line from a speech model's letter scores, with the model and processor replaced by small… |
