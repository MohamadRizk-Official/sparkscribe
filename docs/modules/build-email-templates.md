# Auth email template builder (`scripts/build-email-templates.mjs`)

Generates SparkScribe's nine Supabase authentication emails from one shared layout, so they look the same and follow the same rules. Run it with `node scripts/build-email-templates.mjs`. Covered by `tests/email-templates-rules-test.mjs` (the generated output) and `tests/email-templates-apply-map-test.mjs` (the key map the apply script uses).

## What it exports and writes
- `TEMPLATES` is exported: an object keyed by file name, each entry holding `supabase` (which Supabase template it fills), `subject` and `html`. `scripts/apply-email-templates.mjs` imports it.
- Run directly (the script checks that it is the entry point), it writes to `docs/auth/email-templates/`: one `<name>.html` per template, `subjects.json` (subject and Supabase template name per template) and `preview.html` (every email in an iframe with sample values). Importing it writes nothing.

## The nine templates
`confirm-signup`, `reset-password`, `magic-link`, `change-email`, `invite`, `reauthentication` (a one-time code box instead of a button), and three security notifications: `password-changed` (button to the forgot-password page), `email-changed` and `identity-linked` (information only).

## Layout rules (`layout()`)
- Email-client HTML only: tables, inline styles, no SVG, no scripts, no required web fonts. The logo is a hosted PNG (`/email/sparkscribe-mark.png`) with a text wordmark.
- Dark mode is a `prefers-color-scheme` block with `!important` overrides, plus an Outlook `[data-ogsc]` rule and a VML button for Outlook.
- Links go to our own callback page with the token in the URL fragment: `https://www.spark-scribe.com/auth/callback#token_hash={{ .TokenHash }}&type=<type>`. The page waits for a button press, so mail scanners cannot use the link up, and the fragment never reaches a server. The link types are `email`, `recovery`, `magiclink`, `email_change` and `invite`.
- A button gets a "Button not working?" plain link underneath unless `fallback: false`.
- Only Supabase's documented variables appear (`{{ .TokenHash }}`, `{{ .Token }}`, `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .OldEmail }}`, `{{ .Provider }}`).
- No invented expiry times: the link lifetime is set in Supabase. The footer only says the link works once and expires "after a short time".

## Edge cases
- The live site address is hard-coded as `APP`, not `{{ .SiteURL }}`, so a trailing slash in the Supabase Site URL cannot produce `//auth/callback`.
- Sample values (for example code `482913`) are substituted only in `preview.html`, never in the templates, and the preview points the logo at the local copy.
- The generated files in `docs/auth/email-templates/` are output: change the script and rebuild, do not edit them by hand.
- Each template starts from `<!doctype html>` with a hidden preheader line, so inbox lists show a useful preview.

## Changing a template
1. Edit the `layout()` call for that name in `TEMPLATES` (heading, paragraphs, button label and link type, footer).
2. Run `node scripts/build-email-templates.mjs` and look at `docs/auth/email-templates/preview.html` in a browser.
3. Install with `scripts/apply-email-templates.mjs` (a dry run first).
4. Keep `tests/email-templates-rules-test.mjs` passing: it checks for no scripts or SVG, only documented Supabase variables, and that every template is listed in `subjects.json`.
