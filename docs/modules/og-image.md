# Social preview image (`scripts/og-image.mjs`)

Generates `public/og-image.png`, the 1200×630 picture used for Open Graph and the X large card. The image is
**committed**; run the script again only after the brand or the headline changes. The tags that point at it are added at
build time by `scripts/seo.mjs` ([seo-build.md](seo-build.md)).

```
node scripts/og-image.mjs
```

## How it works
1. The card is composed as one HTML string: the SparkScribe mark (inline SVG: the bolt and four coloured bars), the
   wordmark, the headline "Turn lectures into notes, flashcards and quizzes.", two sub-lines and a lit waveform
   (27 bars whose heights come from `|sin(i·0.61)·cos(i·0.23)|`, so the picture is deterministic).
2. The HTML is written to a temporary directory and screenshotted by headless Chrome at exactly 1200×630 with scale
   factor 1 (`--headless=new`, `--virtual-time-budget=4000` to let the Google Fonts load). Set the `CHROME`
   environment variable to the browser's path; the default is a Windows Chrome install path.
3. `sharp` resizes it to 1200×630 and writes a palette PNG (`compressionLevel 9`, `quality 90`) to
   `public/og-image.png`.

## Notes
- Needs network access for the two fonts (Geist, Sora) at generation time, and `sharp`, which is **not** a dependency in
  `package.json`; install it where you run the script.
- Nothing in the app reads this script; the site only serves the PNG it produced.
- The marketing copy in the image should stay in step with `index.html` and with the `og:image:alt` text that
  `seoHead` writes ("SparkScribe: turn lectures into notes, flashcards and quizzes").
