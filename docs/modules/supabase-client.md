# The shared Supabase client: `src/lib/supabase.js`

Every page that talks to accounts imports from this one module.

## Configuration
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are read from `import.meta.env`. Both values are
public by design (the key is an `sb_publishable_` key); data is protected by Row Level Security in the database, so a
secret key must never be put in the browser.

- `isConfigured` is `true` only when **both** values are set.
- When it is `false`, `supabase` is `null` and `isolatedClient()` returns `null`. The transcription tool keeps working and
  the account features hide.
- `supabaseUrl` is the URL, or `''` when it is not set.

## The main client
Created with `flowType: 'pkce'`, `persistSession: true`, `autoRefreshToken: true` and `detectSessionInUrl: true`. Auth
codes come back in redirects and are exchanged with a verifier kept in the browser that started the sign-in.

## Helpers
| export | what it does |
|---|---|
| `revokeSessionNow(accessToken)` | ends one session on the server (`POST /auth/v1/logout?scope=local`) with a `keepalive` request sent synchronously, so it still goes out while the page is closing. Does nothing without configuration or a token; network errors are swallowed. |
| `authSettings()` | fetches the public `/auth/v1/settings` once and caches the promise (including a failure, which caches `null`). `src/pages/auth.js` uses `external.google` to decide whether to show the Google button. Resolves `null` when not configured. |
| `isolatedClient()` | a second client with `persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false` and its own `storageKey` (`sb-sparkscribe-isolated`). Its session lives in memory only, so using an email link never touches whoever is signed in. Used by `src/pages/callback.js` and `src/pages/auth.js`. |

Tests that cover it: `tests/supabase-configured-test.mjs` and `tests/supabase-unconfigured-test.mjs`.
