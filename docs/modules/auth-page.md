# The sign-in page: `src/pages/auth.js`

`/auth` is one page with five modes, switched by `setMode()`. It does nothing (and shows a "not configured" card) when
`isConfigured` is false (see `src/lib/supabase.js`).

## Modes
| mode | when | submit does |
|---|---|---|
| `signin` | default | `signInWithPassword`, then `location.replace(next)` |
| `signup` | `?mode=signup` or the tab | `signUp` with `emailRedirectTo` = callback with `flow=signup`; stores `age_13_plus_confirmed_at` and `terms_accepted_at` in the user metadata |
| `forgot` | `?mode=forgot`, the link, or an expired reset | `resetPasswordForEmail` (always answers "If an account exists…") |
| `update` | `?mode=update` after a reset link | saves the new password (below) |
| `consent` | signed in without age/Terms confirmation | `recordConsent()` |

`next` always goes through `safeNext`, so a redirect can only stay on this site.

## Form checks (before anything is sent)
- A valid-looking email (`/^\S+@\S+\.\S+$/`) except in `update` and `consent`.
- Passwords of at least 8 characters for sign-in, sign-up and update; the two fields must match for sign-up and update.
- Sign-up and consent need the age/Terms box ticked.

## One request at a time
`phase` moves `idle → checking → (verifying) → submitting → idle`. `checking` is taken synchronously, so a second click
finds the form busy. `setPhase('idle')` ends every path, so the button can never stay busy.

## Turnstile
`captchaGate()` returns `{ go, token }` from the widget state in `src/lib/captcha.js`: `ready` sends the token once;
`interactive` asks the person to complete the check and sends nothing; `loading`/`verifying`/`expired` wait up to 10 s;
`error`/`unavailable` send without a token so Supabase is the only gate. The token is reset after each attempt.

## Error text
`explain(error)` maps Supabase codes and messages to fixed wording (wrong password, unconfirmed email, weak or reused
password, rate limit, signup disabled, email delivery failure, CAPTCHA rejection). Anything unrecognised becomes "Something
went wrong. Please try again." Server text never reaches the page. An unconfirmed email adds a "Send the link again" button.

## Saving a new password
- **Our reset email** (`resetLink` from `src/lib/recovery.js`): `saveWithResetLink()` verifies the token once, in
  `isolatedClient()`, and calls `updateUser` there. Nothing is stored in this browser. After saving, that account is signed
  out everywhere (`scope: 'global'`, falling back to `revokeSessionNow`) and leaving the page early also revokes it.
- **Supabase's own `?code=` link:** only allowed while the recovery session is fresh (`isFreshRecovery`); otherwise the page
  switches to `forgot`.
- Both finish in `passwordSaved()`, which stores a ten-minute note in `sessionStorage` (`sparkscribe.resetDone`) and
  replaces the history entry with `/auth?reset=done`; the sign-in page then says "Password updated".

## Google
The button only shows when `authSettings()` reports the provider on. Choosing Google on the sign-up tab requires the age
box and stores `sparkscribe.consentAt` so `src/pages/callback.js` can record it.
