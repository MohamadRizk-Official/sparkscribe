# Cross-checks: places that must say the same thing

Some facts live in more than one place: a limit in the database and in a text box, a price in a migration and in the
Terms page, an error code in the server and in the docs. A change to one copy alone is the usual way such a fact goes
wrong, so a group of read-only tests puts the copies side by side. They need no stand-ins, run in milliseconds, change
nothing, and are part of `npm test`. They are the same kind as the [repository checks](repo-checks.md); these compare
**values**, those compare **files**.

| fact | copies compared | test |
|---|---|---|
| lengths and counts a save may hold (title 300, course name 80, exam topics 1000, exam date 2020–2100, question length, 2–12 recordings) | the table checks in the migrations and the limits applied in the code | `tests/database-limits-match-code-test.mjs` |
| the same limits as typed in the browser (`maxlength` on each box) | the pages and the database or server limit | `tests/input-limits-test.mjs` |
| every function and table the code calls by name | the code and the migrations (created, granted to signed-in users, withheld from anonymous callers) | `tests/database-calls-exist-test.mjs` |
| every key to a person, recording or folder deletes with it | the foreign keys across all migrations | `tests/migrations-cascade-test.mjs` |
| redefined database functions keep their security mode | all definitions of each function, in order | `tests/migrations-function-lineage-test.mjs` |
| the four premium feature names, and "up to 12 / up to 10 recordings" in the copy | the database check, the server gate, the pricing and account pages | `tests/premium-feature-names-test.mjs` |
| seeded AI limits per plan | the two migrations that insert them, and the plan prices | `tests/ai-limits-seeds-test.mjs` |
| plan prices, allowances, first-month price and extras in the Terms table and the Help answer | the seeded plans | `tests/terms-plan-table-test.mjs` |
| "kept for at most one hour", "within 10 minutes", the reset link's hour | the Privacy page and messages, the code and the database function | `tests/published-time-limits-test.mjs` |
| the `action` values each function accepts | the handlers in `api/` and the action tables in `docs/api/` | `tests/api-actions-doc-test.mjs` |
| every error code a function can send | the code and [../API-ERROR-CODES.md](../API-ERROR-CODES.md) | `tests/api-error-codes-doc-test.mjs` |
| every key kept in the browser | the code and [../BROWSER-STORAGE.md](../BROWSER-STORAGE.md) | `tests/browser-storage-doc-test.mjs` |
| model prices | the table in [../modules/ai-usage.md](../modules/ai-usage.md) and `estimateCost` | `tests/ai-price-table-doc-test.mjs` |
| the tuned constants | the values on [../modules/tuned-constants.md](../modules/tuned-constants.md) and the exports | `tests/tuned-constants-doc-test.mjs` |
| page titles, descriptions and the sitemap | the pages and `public/sitemap.xml` | `tests/page-titles-unique-test.mjs` |
| labels on form fields, names on buttons and links | the page sources | `tests/form-labels-test.mjs`, `tests/button-names-test.mjs` |

## When one fails
- Decide which copy is the truth, then change the other. The database and the server are the truth for limits; a
  price in a migration is the truth for the Terms table; the code is the truth for a documentation page.
- If a limit really is changing, change every copy in the same commit, including the migration. A browser box that
  allows more than the database does means people type text that is then refused.
- A **new** error code, storage key or tuned constant needs its row on the matching page; the test names the one that
  is missing.
- These checks read source text with regular expressions. If a refactor moves a value into a helper, update the
  expression in the test rather than loosening it.

## Why text and not behaviour
Behaviour is covered by the module tests. What these catch is the case where every module test still passes because
each side is internally consistent, and the two sides have drifted apart. They are deliberately small and name both
sides in the failure message.
