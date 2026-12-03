# Security headers and ignore files

What the site tells browsers (set in `vercel.json`) and which files are kept out of git and out of uploads. Written from
the files; the checks that keep it true are named at the end.

## Headers on every response (`source: /(.*)`)
| header | value | why |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | the browser trusts the declared type of a file |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | other sites see only the origin, never the path |
| `X-Frame-Options` | `DENY` | the app cannot be put in a frame (older browsers) |
| `Content-Security-Policy` | `frame-ancestors 'none'` | the same, for current browsers. This is the only **enforced** policy |
| `Permissions-Policy` | `camera=(), geolocation=(), payment=()` | these features are off. The microphone is left on: recording needs it |
| `Content-Security-Policy-Report-Only` | the full policy below | reports what would be blocked, blocks nothing yet |

## The report-only policy, in words
- `default-src 'self'`: anything not listed below must come from this site.
- **Scripts**: this site, one inlined script (the theme boot script, pinned by its sha256), `blob:`, jsDelivr and
  Cloudflare Turnstile. `'wasm-unsafe-eval'` lets the on-device models compile WebAssembly; `'unsafe-eval'` is not allowed.
- **Workers**: this site and `blob:`.
- **Connections**: this site, the project's Supabase API and websocket, Hugging Face (model downloads), jsDelivr, and
  `blob:` / `data:`.
- **Frames**: only the Turnstile challenge. **Plugins** (`object-src`): none. **`base-uri`** and **`form-action`**:
  this site only.
- **Images / media / fonts / styles**: this site, `data:` and `blob:` where needed, Google Fonts, and Google profile pictures.

Turning the report-only header into an enforced one is a release decision, not a code change: it would first need a
period of watching reports. If a new host is needed (a new CDN, a new model host), it must be added here and to the
docs for that feature.

## Other headers
- `/assets/*`: `Cache-Control: public, max-age=31536000, immutable`. Built files carry a content hash in their name.
- `/library`, `/transcript`, `/settings`, `/account`, `/across`, `/auth`, and `/api/*`: `X-Robots-Tag: noindex`.
  Private pages also say `noindex` in their HTML. `robots.txt` does not disallow them, so crawlers can see that.

## Function limits
`api/ask.js` and `api/insights.js`: 60 s. `api/tools.js` and `api/across.js`: 300 s (long AI runs).

## Files kept out of git and out of uploads
`.gitignore` keeps files out of the repository; `.vercelignore` keeps them out of `vercel deploy` uploads, which do
**not** read `.gitignore`. Both list, among others:
- `.env` and `.env.*` (but `.env.example` is allowed, and must come after the `.env.*` rule)
- `whsec*.txt` (webhook signing secrets written by the Stripe setup script)
- `.claude`, `cloudflare/.dev.vars`, `cloudflare/.wrangler`, `cloudflare/node_modules`
- `public/__*`, `public/ns_*`, `dist-eval`, `dist-eval-*`
- `accuracy/testset/**` except its README (the recordings can be private)

## Checks
`tests/repo-layout-test.mjs` (header basics), `tests/csp-policy-test.mjs` (the policy above), `tests/ignore-files-test.mjs`,
`tests/secrets-hygiene-test.mjs` (no secret-shaped strings, no stray `.env` files), `tests/env-example-safety-test.mjs`
(nothing secret behind a `NEXT_PUBLIC_` or `VITE_` prefix) and `tests/web-manifest-test.mjs` (the install manifest).
