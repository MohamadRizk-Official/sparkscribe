# Electric stylesheets (`src/electric/*.css`, `src/mascot/mascot.css`)

How the page styling is layered. Written from `src/app.css` and the header comment of each file. No test covers the
CSS (it needs a browser); `qa/e2e/edge-audit.js` and `edge-sweep.js` measure rendered edges.

## Entry point and layers
Every page links `src/app.css`. It declares two cascade layers, `@layer legacy, electric;`, and imports
`src/style.css` into `legacy` and the Electric files into `electric`. A later layer wins whatever the selector's
specificity, so Electric can restyle a component without fighting old rules, and old rules nobody restyled still apply.
Inside the `electric` layer the files are imported in the order below, and a later file wins over an earlier one.

| file | what it styles |
|---|---|
| `tokens.css` | design tokens (`--e-*`): type, radii, motion, colours, surfaces, elevations; dark by default, `html[data-theme="light"]` overrides |
| `base.css` | canvas, type, buttons, focus, inputs |
| `chrome.css` | header, brand, navigation, theme switch, account menu, footer |
| `home.css` | the generic `.panel`, the upload card, the signed-in home |
| `library.css` | Library and courses, plus shared icon buttons, selects, dialogs, toasts, empty states |
| `workspace.css` | the recording workspace: header, tabs, transcript, player, speakers, timeline |
| `study.css` | the Summary, Notes, Ask and Create panels |
| `quiz.css` | Practice Quiz and flashcard screens |
| `process.css` | transcription in progress and the fresh result |
| `landing.css` | signed-out home, student landing pages, sign-in, Help, legal pages |
| `pricing.css` | the four plan cards (hover and focus effects only, never looping) |
| `settings.css` | Settings and Plan & billing |
| `thunder.css` | the Thunder plan mark |
| `surfaces.css` | which role a large surface plays (canvas, main, feature, card) |
| `edges.css` | last word on lines: an edge is at least 2px and solid, or there is none |

`src/mascot/mascot.css` is separate: the mascot is a fixed, zero-size container, and only the round hit area over its
body takes the pointer, so the page behind it is never blocked.

## Surface hierarchy (from `tokens.css`)
canvas (`--e-canvas`) → workspace (`--e-s0`) → raised (`--e-s1`, elevation 1, hover 2) → floating (`--e-s2`, elevation 3,
for menus, player and popovers) → utility (`--e-s3`, inset, for inputs and segmented controls). Borders are for inputs,
selection and tight grouping only; everything else is depth.

## Rules of thumb when reading or changing a page's look
- Put a colour or size in a token, not in a component file.
- Rules in `electric` beat `legacy` regardless of specificity, so match the class a rule means rather than raising specificity.
- Both themes must work; the light theme is set by `data-theme="light"` on `html`.
- Effects play on hover or focus only; numbers on the pricing page stay plain text.
