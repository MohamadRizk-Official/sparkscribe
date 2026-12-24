# Related material placeholder (`src/lib/related-material.js`)

The "Add slides or PDF" entry point. It is **not live**: nothing is uploaded or read. Covered by
`tests/related-material-brand-test.mjs` (markup only).

- `relatedMaterialHtml(mode)` returns a `[data-related]` row with a button, the text "PowerPoint · PDF · optional" and a
  "Coming soon" tag. The button label is "Add slides or PDF" for `mode === 'processing'` (while a recording is being
  transcribed) and "Add related material" otherwise (a finished recording).
- `bindRelatedMaterial(root)` makes each `.related-add` button toggle a small details popover (`details-pop.js`)
  titled "Slides and PDFs · coming soon". It explains the plan: add lecture slides or a PDF, Notes/Ask/Quiz/
  Flashcards/Study Guide use both, sources read like "Recording · 24:18" and "Slide 14", and files are read on the
  device like audio. It tolerates a missing `root`.
- When the feature ships, this file and the "Coming soon" copy are the places to change.

## What the button opens
Clicking an "Add" button toggles a small "Slides and PDFs · coming soon" panel (`toggleDetails` in `src/lib/details-pop.js`) with four rows: Add, Then, Sources and Privacy. The button is marked `aria-expanded="true"` while the panel is open; a second click on the same button, Escape, or a click outside closes it. Nothing is read or uploaded. `tests/related-material-details-panel-test.mjs` checks this with a small stand-in for `document`.
