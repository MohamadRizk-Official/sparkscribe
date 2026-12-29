# Sweep tests

Most tests name the module and the cases they check. A sweep test finds its subjects by looking: every exported schema,
every Markdown link with a `#fragment`, every guide in a folder. The point is that something added next month is checked
without anyone remembering to list it. All three are part of `npm test` and need no stand-ins.

| test | what it finds | what it asserts |
|---|---|---|
| `tests/ai-schemas-sweep-test.mjs` | every export of `server/ai/*.js` whose name ends in `_SCHEMA` | each object lists all its properties as required and forbids extra ones (the form the model's structured output needs) |
| `tests/docs-anchor-links-test.mjs` | every link in `README.md` and `docs/` with a `#fragment` | the file it names has a heading that turns into that fragment under GitHub's rule |
| `tests/docs-testing-guides-linked-test.mjs` | every guide in `docs/testing/` | another guide links to it, so it can be found from [../TESTING.md](../TESTING.md) |

## Things to know

- **Schemas keyed by name.** `FILL_SCHEMA` and `WRITE_SCHEMA` are not one schema but a set (one per kind of study item).
  The sweep treats an export with no `type` whose values all have a `type` as a set and checks each member. A new export of
  that shape is handled the same way; a new shape would need the sweep taught about it.
- **Heading anchors.** GitHub lower-cases the heading, drops everything except letters, digits, spaces, hyphens and
  underscores, and turns each space into a hyphen; a second heading with the same text gets `-1` added, a third `-2`. Code
  inside fenced blocks is not a heading. A heading that contains a link counts as its link text. If a link breaks because a
  heading was renamed, change the link.
- **Why a link to a file is not enough.** `tests/docs-links-test.mjs` checks that the file in a link exists; it cannot tell
  that `#mock-ai-provider` was renamed to `#mock-provider`. The anchor sweep covers that half.

## Adding a sweep

1. Pick something that is *found*, not listed: a folder, an export-name pattern, a regular expression over the docs.
2. Assert that the sweep found a sensible number (`seen >= 10`), so a renamed folder or pattern fails loudly instead of
   checking nothing.
3. Put the failing item's name in the message, as the three above do, so a failure says what to fix.
4. Add the script to the end of the `test` script in `package.json` and a row to [test-index.md](test-index.md).

Other tests that read the repository itself are listed in [repo-checks.md](repo-checks.md); tests that keep a guide's
numbers in step with the code are in [docs-drift-checks.md](docs-drift-checks.md).
