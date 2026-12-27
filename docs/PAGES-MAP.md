# Pages map

Every page of the site: which HTML file it is, which script runs on it, whether search engines may index it, and where
to read more. Build details are in [BUILD-PIPELINE.md](BUILD-PIPELINE.md).

## Product pages

| URL | HTML | script | indexable | what it is |
|---|---|---|---|---|
| `/` | `index.html` | `src/main.js` | yes | The transcriber: drop a recording, transcribe it in the browser, read the result, save it. |
| `/auth` | `auth.html` | `src/pages/auth.js` | no | Sign in, create account, forgot password, and setting a new password after a reset link. See [auth/README.md](auth/README.md). |
| `/auth/callback` | `auth/callback.html` | `src/pages/callback.js` | no | Where email links and Google sign-in land; finishes the session and sends the person on. |
| `/library` | `library.html` | `src/pages/library.js` | no | The signed-in person's archive: Recent, All, Favorites, Folders, search, rename and bulk actions. |
| `/transcript` | `transcript.html` | `src/pages/transcript.js` | no | One saved recording with Summary, Notes, Ask and Insights. `?id=` selects it; `t` and `line` open it at a moment. |
| `/across` | `across.html` | `src/pages/across.js` | no | Ask across several recordings and make a combined study guide. The selection lives in `?ids=`. |
| `/settings` | `settings.html` | `src/pages/settings.js` | no | Account, a plan summary, preferences (appearance, mascot, quiz sounds) and privacy. Works signed out. |
| `/account` | `account.html` | `src/pages/account.js` | no | Current plan, this period's usage, renewal date, upgrade and Manage Billing. Everything shown comes from the server. |
| `/pricing` | `pricing.html` | `src/pages/pricing.js` | yes | The plans, their comparison and the FAQ. The four plans are also written into the HTML at build time. |

## Public information pages

These pages have no logic of their own beyond the top bar, so they share one script, `src/pages/legal.js`, which mounts
the account menu and theme switch.

| URL | HTML | what it is |
|---|---|---|
| `/privacy` | `privacy.html` | Privacy Policy. Generated from `docs/launch` by `scripts/build-legal.mjs`; see [LEGAL-PAGES.md](LEGAL-PAGES.md). |
| `/terms` | `terms.html` | Terms of Service. Generated the same way. |
| `/help` | `help.html` | Help and FAQ. |
| `/lecture-notes` | `lecture-notes.html` | Landing page: turn lecture recordings into notes. |
| `/flashcards` | `flashcards.html` | Landing page: make flashcards from lecture recordings. |
| `/exam-prep` | `exam-prep.html` | Landing page: study for exams with your lecture recordings. |

## Not deployed

| URL | HTML | script | what it is |
|---|---|---|---|
| (eval build only) | `eval.html` | `src/pages/eval.js` | The accuracy lab, built with `npm run eval:build` and never deployed. Marked `noindex`. See [ACCURACY-LAB-METRICS.md](ACCURACY-LAB-METRICS.md). |

## Which pages are private

The pages that show a person's own data (`/auth`, `/auth/callback`, `/library`, `/transcript`, `/across`, `/settings`,
`/account`) say `noindex` in their HTML. `vercel.json` also sends `X-Robots-Tag: noindex` for `/library`, `/transcript`,
`/settings`, `/account`, `/across`, `/auth` and everything under `/api/`
([SECURITY-HEADERS.md](SECURITY-HEADERS.md)). The public pages above have no `noindex` and get social tags and JSON-LD
from `scripts/seo.mjs` at build time.
