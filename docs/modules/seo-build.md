# Build-time SEO (`scripts/seo.mjs`)

Used by the `sparkscribe-seo` plugin in `vite.config.js` while the site is built. It is the one place that decides what
search engines and link previews read. Covered by `tests/seo-test.mjs`; the wider SEO plan is in `docs/seo/`.

## Plans come from the migrations, never from typed numbers
`plansFromMigrations()` reads `supabase/migrations/20261016100000_four_tier.sql` (tiers, monthly seconds, intro price,
features) and `20261017300000_yearly_billing.sql` (yearly prices) with regular expressions and returns
`[{ key, name, price, yearly, intro, seconds, features }]` in tier order, prices in cents and time in seconds. It throws
if the Free plan row is missing or if it does not find exactly four plans, so a migration change that breaks the pattern
fails the build instead of publishing wrong prices. The same source is checked by `tests/pricing-catalog-test.mjs`, so
the static summary, the structured data and the real prices cannot drift apart.

## Pieces
- `pricingStatic(plans)`: four `article.pz-card` blocks placed inside the pricing page's `#plans` placeholder, so a
  crawler that does not run JavaScript still sees every plan and price (`pricing.js` replaces them with the full cards).
  Each says what the plan adds over the previous one (Focused Review, Ask across recordings, Combined study guides).
- `pricingDescription(plans)`: the one-line meta description for `/pricing`.
- `jsonLd(page, plans)`: schema.org JSON-LD. `index` gets Organization + WebSite + WebApplication; `pricing` gets
  Organization + WebApplication; every other page gets `null`. The WebApplication carries one `Offer` per monthly plan and
  one per yearly price. **No ratings, reviews or counts are emitted**: none exist, and Google forbids inventing them.
- `seoHead(html, name)`: returns the page with extra head tags before `</head>`.

## `seoHead` rules
- A page with `<meta name="robots" content="…noindex…">` is returned untouched (private pages).
- A page must declare `<title>`, a meta description and a canonical link; otherwise it is returned untouched.
- Open Graph tags (`type`, `site_name`, `url`, `title`, `description`) are added **only if the page does not already
  have that property**; the 1200×630 image (`https://www.spark-scribe.com/og-image.png`) with its width, height, alt
  text and locale is always added.
- Any existing `twitter:card` is replaced by `summary_large_image`; `twitter:image` is added, and `twitter:title` /
  `twitter:description` only if missing.
- The JSON-LD block is added last, when `jsonLd(name)` returns something.

## Constants
`SITE` is `https://www.spark-scribe.com` and `OG_IMAGE` is `${SITE}/og-image.png` (made by `scripts/og-image.mjs`).
