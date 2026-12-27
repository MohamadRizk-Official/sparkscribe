# Build pipeline (vite.config.js)

How the pages are built and what the Vite plugins change in the HTML. Read from `vite.config.js` as of this writing; if
the two ever disagree, the config wins.

## The pages

SparkScribe is a multi-page app. Each page is an HTML file at the repository root (or `auth/callback.html`) and is a
separate Rollup input in `build.rollupOptions.input`:

| input | file | clean URL |
|---|---|---|
| main | `index.html` | `/` |
| auth | `auth.html` | `/auth` |
| authCallback | `auth/callback.html` | `/auth/callback` |
| library | `library.html` | `/library` |
| transcript | `transcript.html` | `/transcript` |
| settings | `settings.html` | `/settings` |
| pricing | `pricing.html` | `/pricing` |
| across | `across.html` | `/across` |
| account | `account.html` | `/account` |
| privacy | `privacy.html` | `/privacy` |
| terms | `terms.html` | `/terms` |
| help | `help.html` | `/help` |
| lectureNotes | `lecture-notes.html` | `/lecture-notes` |
| flashcards | `flashcards.html` | `/flashcards` |
| examPrep | `exam-prep.html` | `/exam-prep` |

`eval.html` (the accuracy lab) is added as an input only when the build runs with `--mode eval`
(`npm run eval:build`). It is never part of the production build.

Clean URLs: on Vercel `"cleanUrls": true` in `vercel.json` serves `/library` from `library.html`. The dev server does
the same with the `clean-urls-dev` plugin, using the `cleanRoutes` set (every page above except `/`).

## Plugins, in the order they appear

1. **`legal-final-guard`** (build only). On a production build (`VERCEL_ENV=production`, or `REQUIRE_FINAL_LEGAL=1`
   locally) the build stops with an error if `privacy.html` or `terms.html` still contains a `legal-banner` or
   `legal-flag` marker, meaning the text is still a draft. Preview builds are not affected. Finish the policy text and
   run `node scripts/build-legal.mjs --final` (see [LEGAL-PAGES.md](LEGAL-PAGES.md)).
2. **`sparkscribe-brand`** (`transformIndexHtml`, first). In every page:
   - the theme boot script (`THEME_BOOT` from `src/lib/theme.js`) is placed right after `<head>`, so the saved theme is
     applied before the first paint;
   - `<!-- sparkscribe:brand -->` becomes the header logo and wordmark, `<!-- sparkscribe:mark -->` the mark alone, and
     `<!-- sparkscribe:legal -->` the shared legal block (all from `src/lib/brand-markup.js`);
   - `/src/style.css` is swapped for `/src/app.css`, the one stylesheet entry of the Electric design system;
   - the older Space Grotesk font link is removed and the brand font link is added before `</head>`.
3. **`sparkscribe-seo`** (`transformIndexHtml`, last). Replaces `<!-- sparkscribe:plans-static -->` with the four plans
   as static HTML and `__PRICING_DESCRIPTION__` with the pricing description, then adds the social tags and JSON-LD
   for indexable pages (`scripts/seo.mjs`). The page name is taken from the file name; `index` for the home page.
4. **`api-functions-dev`** (dev server only). Requests to `/api/<name>` are answered by loading `api/<name>.js` through
   Vite and calling its default export, so `npm run dev` behaves like production. A missing file answers 404, an
   exception answers `500 {"error":"server_error"}`. Before that, the server-only variables in `SERVER_ENV` are copied
   from `.env.local` into `process.env` if they are not already set.
5. **`clean-urls-dev`** (dev server only). Rewrites `/library?x=1` to `/library.html?x=1`.

## Environment variables and the browser bundle

`envPrefix` is `['VITE_', 'NEXT_PUBLIC_']`. Only variables with those prefixes can reach the browser. Everything in
`SERVER_ENV` (Stripe keys, `BILLING_DB_SECRET`, `ANTHROPIC_API_KEY`, the AI model settings and so on) is read by the
`/api` functions from `process.env` and never enters the bundle. The full list with meanings is in
[ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md).

## ffmpeg.wasm

`@ffmpeg/ffmpeg` and `@ffmpeg/util` are excluded from dependency pre-bundling (`optimizeDeps.exclude`) because
ffmpeg.wasm starts its own worker and pre-bundling breaks that.

## Adding a page

1. Create the `.html` file and include the brand, mark and legal placeholders it needs.
2. Add it to `pages` and, if it has a clean URL, to `cleanRoutes` in `vite.config.js`.
3. Decide whether it is private. Private pages get `X-Robots-Tag: noindex` from `vercel.json`
   (see [SECURITY-HEADERS.md](SECURITY-HEADERS.md)).
4. Add a test under `tests/` and a row in [testing/test-index.md](testing/test-index.md).
