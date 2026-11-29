# Privacy and Terms pages

`privacy.html` and `terms.html` are **generated**. Edit the Markdown in `docs/launch/`, then rebuild; never edit the
HTML by hand (each file starts with a comment saying so).

| page | source text |
|---|---|
| `privacy.html` | `docs/launch/04-privacy-policy-DRAFT.md` |
| `terms.html` | `docs/launch/05-terms-of-service-DRAFT.md` |

## Building

```
node scripts/build-legal.mjs            # draft pages
node scripts/build-legal.mjs --final    # the reviewed, published version
```

Both write the two files and print `wrote privacy.html, terms.html`.

### Draft mode (default)
- Pages carry a "Draft, not yet in effect" banner and `<meta name="robots" content="noindex">`, and the title ends in
  "(draft)".
- A reviewer note at the top of the source (a quote starting `> **Draft for review`) is removed from the body, because
  the banner replaces it.
- `[CONFIRM …]` and `[LEGAL REVIEW …]` markers become highlighted notes ("To confirm" and "Legal review").

### Final mode (`--final`)
- Refuses to write anything while a source still has a review note, a leftover placeholder such as `[30]` or
  `[REFUND POLICY]` (any bracketed text that is not a Markdown link), or a title that still says DRAFT. It lists the
  problems per file and exits with status 1.
- Drops the draft banner and the `noindex` tag, and adds a canonical link
  (`https://www.spark-scribe.com/privacy` or `/terms`) so the pages can be indexed.

## The Markdown it understands
The converter in `scripts/build-legal.mjs` handles only what the policies use; everything is HTML-escaped first.

- Headings `#`, `##`, `###` (levels 2 and 3 get an `id` made from the heading text, for links).
- Paragraphs; a line that starts with `**Label:**` begins its own paragraph.
- Bullet lists with `- ` (indented continuation lines join the item).
- Tables with `|` rows; the second row (the separator) is skipped.
- Block quotes with `> `, rendered as a note box.
- Inline `**bold**`, `` `code` ``, and `[text](url)` for `https://` and site-relative `/` links only.

## The page script
`src/pages/legal.js` is four lines: it mounts the account menu (`mountAccountMenu` from `src/lib/account.js`) into the
`accountSlot` element, which gives the page its theme switch whether or not accounts are configured.
