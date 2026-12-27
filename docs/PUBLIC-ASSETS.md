# The public/ folder

Everything in `public/` is served as is, from the site root (`public/robots.txt` is `/robots.txt`). Vite does not
process or hash these files, so a change here is visible as soon as it is deployed. Files that belong to a feature are
fetched by that feature at the moment it needs them; none is part of the page's JavaScript bundle.

| file or folder | served at | used by | notes |
|---|---|---|---|
| `favicon.svg` | `/favicon.svg` | every page's `<link rel="icon">`, `site.webmanifest` | The only icon; its size is `any`. |
| `site.webmanifest` | `/site.webmanifest` | browsers (install and home-screen metadata) | Name, `start_url: "/"`, `display: standalone`, theme colour `#f6f7fb`. |
| `robots.txt` | `/robots.txt` | crawlers | Allows everything and points at the sitemap. It is deliberately not a privacy control: private pages say `noindex` instead, so crawlers can read that. See [SECURITY-HEADERS.md](SECURITY-HEADERS.md). |
| `sitemap.xml` | `/sitemap.xml` | crawlers | Lists only the indexable pages: home, pricing, the three landing pages, help, privacy and terms, all on `https://www.spark-scribe.com`. Private pages are never listed. |
| `og-image.png` | `/og-image.png` | link previews (Open Graph and X cards, `scripts/seo.mjs`) | 1200 by 630. Made by `node scripts/og-image.mjs`; see [modules/og-image.md](modules/og-image.md). Do not edit it by hand. |
| `ffmpeg/` | `/ffmpeg/ffmpeg-core.js`, `/ffmpeg/ffmpeg-core.wasm` | `src/audio.js` | The audio converter (about 31 MB), downloaded once when a file the browser cannot decode itself is dropped. Loaded through `fetchBlobURL` with a stall timeout ([modules/fetch-progress.md](modules/fetch-progress.md)). |
| `models/onset-head-v1.bin` | `/models/onset-head-v1.bin` | `src/align-worker.js` | The small model that sharpens where each word starts for click-to-play ([modules/onset-head.md](modules/onset-head.md)). The `v1` in the name is the version; a new model gets a new file name. |
| `fonts/` | `/fonts/NotoSans-Regular.ttf`, `/fonts/NotoSans-Bold.ttf` | `src/insights/export.js` (PDF export) | Embedded in exported PDFs. `OFL.txt` is the font licence and must stay next to them. `src/insights/pdf-font-coverage.js` is generated from these two files. |
| `mascot/full.webp` | `/mascot/full.webp` | `src/mascot/mascot.js` | The still picture the mascot falls back to when its animation cannot run (`fallback()` in the mascot module). |
| `email/sparkscribe-mark.png` | `/email/sparkscribe-mark.png` | email templates (`scripts/build-email-templates.mjs`) | The logo in emails. Email clients fetch it from the live site, so it has to stay at this address. |

## Rules of thumb

- Large or rarely used files (the converter, models) stay out of the bundle and load on demand, so a first visit stays
  light.
- Do not rename a file here without searching for its path: the paths are written as plain strings in the scripts above,
  and in emails that have already been sent.
- The speech models themselves are not stored here. They are fetched from their hosts and cached in the browser
  ([modules/model-cache.md](modules/model-cache.md), [BROWSER-STORAGE.md](BROWSER-STORAGE.md)).
