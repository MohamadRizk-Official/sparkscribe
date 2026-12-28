# Checks that keep the docs honest

Some guides describe things that live in code or config: the pages, the npm scripts, the files in `public/`. When the
code changes and the guide does not, the guide quietly becomes wrong. These tests read the guide and the source side by
side and fail when they disagree, so a change to one has to be matched in the other.

| guide | compared with | test | what must agree |
|---|---|---|---|
| [../BUILD-PIPELINE.md](../BUILD-PIPELINE.md) | `vite.config.js` | `tests/build-docs-match-config-test.mjs` | every page file and clean URL in the config is in the guide, every plugin name appears in it, and each page file exists |
| [../NPM-SCRIPTS.md](../NPM-SCRIPTS.md) | `package.json` | `tests/build-docs-match-config-test.mjs` | every script in `package.json` is described |
| [../PAGES-MAP.md](../PAGES-MAP.md) | the page HTML files | `tests/pages-map-matches-html-test.mjs` | the script each page loads, and whether it says `noindex`, match the table |
| [../PUBLIC-ASSETS.md](../PUBLIC-ASSETS.md) | the `public/` folder and `sitemap.xml` | `tests/public-assets-doc-test.mjs` | every entry in `public/` has a row, every served path in the table exists, and private pages are not in the sitemap |
| every guide that says `npm run <script>` | `package.json` | `tests/docs-npm-commands-exist-test.mjs` | the script named exists |
| every guide in `docs/`, `docs/api/`, `docs/testing/` | itself | `tests/docs-top-level-shape-test.mjs` | one title on the first line, real content, no drafting leftovers, Unix line endings, ends with a newline |
| [../SECURITY-HEADERS.md](../SECURITY-HEADERS.md) | `vercel.json` | `tests/security-headers-doc-test.mjs` | the header table matches the headers sent on every response, the long-cache rule, the noindex paths and the function time limits |
| [../DATABASE-MIGRATIONS.md](../DATABASE-MIGRATIONS.md) | `supabase/migrations/`, `supabase/proposed/` | `tests/migrations-doc-test.mjs` | one row per migration in file order, a rollback file for every migration from `20261012100000` on, and the one header that does not name its rollback |
| [../database/](../database/README.md) | the migrations | `tests/database-guides-test.mjs` | the README lists every guide, every migration and rollback path exists, and every table, column and function in code font is in the SQL |
| [../GLOSSARY.md](../GLOSSARY.md) | `server/ai/retrieve.js`, `src/insights/srs.js`, `src/insights/focus-review.js`, `server/ai/across.js` | `tests/glossary-facts-test.mjs` | the 7000-token limit, the 75 s / 170-word chunk, the review days, the four review states, the stances and the 2 to 12 recordings |
| [../TROUBLESHOOTING.md](../TROUBLESHOOTING.md) | `vite.config.js`, `package.json`, `src/lib/` | `tests/troubleshooting-facts-test.mjs` | the legal guard's switches, the eval port, the 30 s stall limit, the converter size, the preference keys and their defaults |
| [../PROJECT-CONTEXT.md](../PROJECT-CONTEXT.md) | `server/ai/provider.js`, `server/billing/config.js`, the billing migrations | `tests/project-context-facts-test.mjs` | Haiku 5.5 as the only default model, the three payment steps, the metering switches that start off, and the database project in the security policy |

The older checks of the same kind (links, environment variables, error codes, browser storage keys, module guides) are
listed in [repo-checks.md](repo-checks.md) and [cross-checks.md](cross-checks.md).

## When one fails

The message names the entry that disagrees. Decide which side is right:

- **The code changed on purpose.** Update the guide in the same change. For a new page that means a row in
  [../PAGES-MAP.md](../PAGES-MAP.md) and in [../BUILD-PIPELINE.md](../BUILD-PIPELINE.md); for a new file in `public/`, a
  row in [../PUBLIC-ASSETS.md](../PUBLIC-ASSETS.md); for a new npm script, a row in
  [../NPM-SCRIPTS.md](../NPM-SCRIPTS.md).
- **The guide was wrong.** Fix the guide. Do not change the code to match it.

## Writing another one

Keep the pattern small: read the guide as text, pull the names out with a regular expression that matches the table
shape, and compare them with the names read from the source file. Read the config as text where importing it would pull
in a build tool (as `vite.config.js` would). Print one `ok -` line per comparison so a failure points at the entry. Then
add the test to the `test` script and to [test-index.md](test-index.md) ([../NPM-SCRIPTS.md](../NPM-SCRIPTS.md) shows how).
