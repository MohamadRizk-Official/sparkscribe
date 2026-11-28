# Stripe key for the setup scripts (`scripts/stripe-key.mjs`, `scripts/hidden-input.mjs`)

How `scripts/stripe-setup.mjs` decides which Stripe key to use, and how `scripts/stripe-live-setup.mjs` types a key in
without it appearing on screen. Covered by `tests/stripe-key-test.mjs`, `tests/stripe-key-edges-test.mjs` and
`tests/hidden-input-test.mjs`. These are developer scripts; the running app never loads them.

## `resolveStripeKey({ argv, env, fileEnv })`
Returns `{ key, live, restricted, source }` or `{ error }`. It never prints and never puts the key in an error message.

| situation | key used |
|---|---|
| run on its own | `STRIPE_SECRET_KEY` from the environment, else from `.env.local` (`fileEnv`): the test-mode key used in QA |
| started by the live setup (`--key-from-env`) | only `STRIPE_SECRET_KEY` from the environment. `.env.local` is never read for the key, so a live run cannot fall back to the local test key |

Steps, in order:
1. `--expect-mode` must be `live` or `test` (values are case-sensitive), else `--expect-mode must be live or test`.
2. The key is trimmed. An empty one is an error ("not set"; a different message under `--key-from-env`).
3. It must look like `sk_` or `rk_` + `test` or `live` + letters and digits only. A publishable key (`pk_`), a webhook secret (`whsec_`) and anything else is "not a Stripe secret (sk_…) or restricted (rk_…) key".
4. If a mode was expected, the key's mode must match: `Expected a live key but got a test key.`
5. `live` is true for `_live_` keys, `restricted` for `rk_` keys, and `source` is `environment` or `.env.local`.

Restricted keys are accepted because the live setup uses a restricted setup key (2026-10-20: it was refused when only `sk_` keys were allowed).

## `readHidden(question, { input, output })`
A password-style prompt that reads keystrokes itself (raw mode on a terminal) and prints one `*` per character.

- Paste works: several characters in one chunk, and bracketed-paste markers and other escape sequences are removed.
- Backspace (`DEL` or `\b`) removes the last character and erases one `*`.
- Enter (`\r` or `\n`) finishes and returns the text trimmed. Ctrl+C or Ctrl+D rejects with `cancelled`.
- Other control characters are ignored. Raw mode is switched back off and the input paused when the prompt ends.

It replaces a readline prompt that printed a pasted key back to the terminal. The typed text is never written to the output.
