# Repository checks

Most tests call one module with small inputs. A second group reads the repository itself and fails when its parts drift
apart: a link breaks, a page loses its landmark, a migration loses its rollback. They run in milliseconds, never change
anything and need no stand-ins. All are part of `npm test`.

| test | what it keeps true |
|---|---|
| `tests/repo-layout-test.mjs` | migration files are `<14 digits>_<snake_case>.sql`, unique and in order; every function named in `vercel.json` has an `api/` file; the security headers are present; every page and clean route listed in `vite.config.js` exists |
| `tests/migration-rollbacks-test.mjs` | every migration from `20261012100000` on has a `.down.sql` in `supabase/proposed/rollback/`, a migration that names its rollback names the right file, and no rollback is an orphan |
| `tests/imports-resolve-test.mjs` | every relative import in `src/`, `server/` and `api/` points at a file that exists, and server code never imports browser-only folders (pages, mascot, electric, library, home, workers) |
| `tests/html-pages-test.mjs` | each page has a doctype, `lang="en"`, a mobile viewport, one title, a `<main>`, a heading, an existing module script and no inline `onclick`-style attributes |
| `tests/html-head-basics-test.mjs` | every page declares `lang="en"`, UTF-8 once inside the head, a mobile viewport, a title and a module script (a file that exists, or the inline script of the lab page) |
| `tests/html-unique-ids-test.mjs` | no element id is used twice in one page, and no id contains a space |
| `tests/html-aria-targets-test.mjs` | every `for`, `aria-labelledby`, `aria-controls` and `aria-describedby` names an element in the same page, or one a script in `src/` builds with that id (the dashboard, next-steps and pricing headings are built that way) |
| `tests/html-single-module-entry-test.mjs` | each page starts exactly one `type="module"` script from `src/` that exists; the lab page keeps its inline script |
| `tests/html-heading-structure-test.mjs` | one `<h1>` per page (two on `auth.html`, whose two views are alternatives), no empty heading, no level-3 heading before the first level-2 |
| `tests/images-have-alt-test.mjs` | every `<img>` in the pages and in script templates has `alt` (the mascot and avatar pictures use `alt=""` on purpose) |
| `tests/migrations-order-test.mjs` | migration names, unique timestamps and unique names, listed in time order (the check that every stamp is a real date is left out: see issue 18 in [../FOUND-ISSUES.md](../FOUND-ISSUES.md)) |
| `tests/footer-links-test.mjs` | footer and brand links lead to pages the build serves |
| `tests/docs-links-test.mjs` | relative links in `docs/` resolve; source paths named in the top-level docs exist |
| `tests/module-docs-links-test.mjs` | module guides are linked from `docs/modules/README.md` and name only files that exist |
| `tests/env-docs-test.mjs` | `docs/ENVIRONMENT-VARIABLES.md` lists every variable the code reads and no variable it has stopped reading |
| `tests/test-script-wiring-test.mjs` | every test file is wired into the `test` script in `package.json` |
| `tests/seo-test.mjs` | sitemap, canonical URLs, `noindex` on private pages and prices in the structured data match the migrations |
| `tests/secrets-hygiene-test.mjs` | no tracked file holds a secret-shaped string (Stripe, Supabase, Anthropic, GitHub, AWS keys, private key blocks), and no `.env` file other than `.env.example` is tracked |
| `tests/env-example-safety-test.mjs` | `.env.example` keeps secrets behind server-only names (nothing secret behind `NEXT_PUBLIC_` / `VITE_`), has no filled-in key, and leaves the payment switches commented out |
| `tests/ignore-files-test.mjs` | `.gitignore` and `.vercelignore` both keep `.env`, webhook secrets, private recordings and local state out (`vercel deploy` does not read `.gitignore`) |
| `tests/csp-policy-test.mjs` | the report-only Content-Security-Policy and the framing headers in `vercel.json` stay locked down (no `unsafe-eval`, no plugins, one embedded frame) |
| `tests/web-manifest-test.mjs` | `public/site.webmanifest` is valid, its icon exists and the home page links it |
| `tests/test-references-resolve-test.mjs` | every relative import and literal `new URL('../...', import.meta.url)` in `tests/` names a file that exists |
| `tests/troubleshooting-names-exist-test.mjs` | the functions, settings, error codes and file paths quoted in `docs/TROUBLESHOOTING.md` still exist in the code |
| `tests/html-linked-files-exist-test.mjs` | each page links one stylesheet (`/src/style.css`, which `vite.config.js` swaps for `src/app.css`), and its icon, manifest and the build's preview image exist in `public/` |
| `tests/package-lock-in-sync-test.mjs` | `package-lock.json` lists the same dependencies as `package.json`, each locked version fits its range, and `docx`, `jspdf` and `stripe` stay on exact versions |
| `tests/css-variables-defined-test.mjs` | every `var(--name)` written without a fallback has a `--name:` declaration somewhere (a stylesheet, a script template, a page, or `setProperty`) |
| `tests/css-reduced-motion-test.mjs` | every stylesheet that defines `@keyframes` also has a `prefers-reduced-motion` block, and the main one switches animation off |
| `tests/css-imports-test.mjs` | `src/app.css` imports only files that exist, each once, every stylesheet in `src/electric/` is imported, `style.css` is first in the `legacy` layer and the rest are in `electric` (tokens first) |
| `tests/noindex-header-matches-pages-test.mjs` | the `X-Robots-Tag: noindex` path rule in `vercel.json` matches exactly the pages whose own tag says `noindex` |
| `tests/internal-routes-exist-test.mjs` | root-relative links, `location` redirects and `/api/...` calls in the pages and in `src/` all resolve to a page, an `api/` function or a file in `public/` |
| `tests/source-hygiene-test.mjs` | no `debugger`, `eval()`, `new Function()` or `document.write()` in `src/`, `api/` or `server/`; `console.log` only in `src/worker.js`, `server/ai/usage.js` and `server/billing/config.js` |
| `tests/module-guides-shape-test.mjs` | each module guide has a title, real content, names its code and has no drafting leftovers |
| `tests/test-file-style-test.mjs` | each test file opens with a comment, can fail, reports a pass count, and never calls a remote URL |

## When one fails
- **A moved or renamed file** is the usual cause: fix the link, import or doc reference, not the check.
- **A new stylesheet** in `src/electric/` must be added to `src/app.css`, and any animation in it needs a `prefers-reduced-motion` rule.
- **A new page** must be added to `vite.config.js` (`pages` and, for a clean URL, `cleanRoutes`) and to the sitemap if it is public.
- **A new environment variable** must be added to `docs/ENVIRONMENT-VARIABLES.md` in the same change.
- **A new migration** from the AI-limits migration on needs its `.down.sql`, written the same day as the migration.
- **A new test file** must be added to the end of the `test` script in `package.json`.

Known oddity the layout check tolerates: `20261017300000_yearly_billing` has an hour part of 30. See
[../DATABASE-MIGRATIONS.md](../DATABASE-MIGRATIONS.md).

Tests that compare **values** that must agree (limits, prices, error codes, storage keys) are in [cross-checks.md](cross-checks.md).
