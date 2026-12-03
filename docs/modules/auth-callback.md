# Email and sign-in links: `src/pages/callback.js`

`/auth/callback` is where Google sign-in, sign-up confirmation emails, magic links and password-reset links land. The page
runs one async function once and always ends in a redirect or a message via `fail()`.

## Two kinds of link
| link | looks like | who handles it |
|---|---|---|
| Supabase's own link | `?code=…` | the Supabase client (`flowType: 'pkce'`, `detectSessionInUrl`) swaps the code for a session; the page then calls `getSession()`. It only works in the browser that asked for it, because that browser holds the PKCE verifier. |
| Our email templates | `#token_hash=…&type=…` (or `?token_hash=`) | `emailLink()`. The token sits in the fragment, so it never reaches a server log or a `Referer` header. |

## Order of checks
1. Not configured (`isConfigured` false) → "Accounts aren't available".
2. An `error_code` / `error` in the query or fragment → one of three known messages (`otp_expired`, `access_denied`,
   `email_not_confirmed`) or a generic one. Text from the link itself is never shown.
3. A `token_hash` → `emailLink(tokenHash, type)`.
4. Otherwise `getSession()`; no session means the link was used up, expired or opened in another browser.

## What each email link type does
- **recovery** (our link): nothing is verified on this page, so a mail scanner opening the link changes nothing. The token
  must match `/^[A-Za-z0-9_-]{10,200}$/`; it is kept for this tab only (`keepResetLink`) and the browser is sent to
  `/auth?mode=update` with `location.replace`, so the token leaves the address bar and the history.
- **magiclink**: waits for the button, then `verifyOtp` on the normal client; this browser is signed in and goes to `next`.
- **signup / email / email_change / invite**: waits for the button, then `verifyOtp` in `isolatedClient()` (memory only)
  and signs that client out again. The link never signs anyone in; the person signs in with their password.
- An unknown `type` shows "This link didn't work".

Every button press is single-use: the button is disabled on click, and `history.replaceState` removes the token from the
URL before it is used.

## After a `?code=` session
- `next` starting with `/auth?mode=update` → straight to the new-password form.
- `flow=signup` → the session is ended (`endSession`) and the person is sent to sign in with a "verified" note.
- A Google sign-in without consent (`hasConsent` false) → the age/Terms ticks stored in `sessionStorage` under
  `sparkscribe.consentAt` are recorded if they are under one hour old; otherwise the person goes to `consentUrl(next)`.
- Everything else → `next` (always passed through `safeNext`, so only same-site paths are possible).

Related: `src/pages/auth.js` shows the one-time "Email verified" note this page leaves in `sessionStorage`
(`sparkscribe.verified`, valid for ten minutes), and `src/lib/supabase.js` provides the clients.
