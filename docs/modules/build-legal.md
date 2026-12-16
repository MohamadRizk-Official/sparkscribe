# Legal page builder (`scripts/build-legal.mjs`)

Builds `privacy.html` and `terms.html` from the Markdown policies in `docs/launch/` (`04-privacy-policy-DRAFT.md` and `05-terms-of-service-DRAFT.md`), which are the single source of the text. Run it again whenever the Markdown changes. The script has no exports; it reads, converts and writes files as soon as it runs. Covered end to end by `tests/legal-guard-test.mjs`.

## Usage
- `node scripts/build-legal.mjs` writes **draft** pages: a visible "Draft, not yet in effect" banner, `<meta name="robots" content="noindex">`, "(draft)" in the title, and review notes highlighted.
- `node scripts/build-legal.mjs --final` writes the **published** pages: no banner, a canonical link to `https://www.spark-scribe.com/privacy` or `/terms`, and no "(draft)".

## Final mode refuses open decisions
Before writing anything, `--final` scans both sources and exits with status 1 and a "Not final yet" list if it finds:
- a `[CONFIRM ...]` or `[LEGAL REVIEW ...]` note;
- any other `[bracketed placeholder]` that is not a Markdown link, such as `[30]` or `[REFUND POLICY]`;
- a title that still says "— DRAFT" (an em dash, then DRAFT).

The reviewer note at the top of each source (a block quote starting "Draft for review") is stripped, because the page banner replaces it.

## The Markdown subset
`toHtml` understands only what the policies use:
- headings `#` to `###` (level 2 and 3 get an `id` made from the text);
- paragraphs, joined across lines; a line starting `**Label:**` begins its own paragraph;
- `-` lists with indented continuation lines;
- block quotes, rendered as `<aside class="legal-note">`;
- pipe tables, rendered inside `.legal-table`.

`inline` escapes `&`, `<` and `>` first, then handles `**bold**`, `` `code` ``, links (only `http(s)://` and site-relative `/` targets become `<a>`), and the review markers, which become `<mark class="legal-flag">` ("To confirm" or "Legal review").

## Edge cases
- The generated pages contain the `<!-- sparkscribe:brand -->` and `<!-- sparkscribe:legal -->` markers, which the Vite build replaces with the shared header and footer, and load `src/pages/legal.js`.
- The pages start with a comment saying they are generated; edit the Markdown, not the HTML.
- The production build refuses draft pages (`tests/legal-guard-test.mjs` builds drafts, checks that refusal, then restores the final pages).
