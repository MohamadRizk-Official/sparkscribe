# Auth email template installer (`scripts/apply-email-templates.mjs`)

Pushes the nine generated auth emails (from `TEMPLATES` in `scripts/build-email-templates.mjs`) into the Supabase project through the Management API. It is run by hand, with your own access token, and has no exports: it talks to the API as soon as it loads. Because of that `tests/email-templates-apply-map-test.mjs` reads its source instead of importing it.

## Usage
Set `SUPABASE_ACCESS_TOKEN` first (the script exits with a message if it is missing). The token should be scoped to this one project with two permissions, Auth Config read-write and Project Settings read-write, have the shortest expiry, and be deleted afterwards.
- `node scripts/apply-email-templates.mjs`: **dry run**. Prints the project's site URL, custom SMTP status, email rate limit, OTP lifetime and CAPTCHA state, then a plan with `=` (already matches) or `~` (would change) per template. Nothing is written.
- `node scripts/apply-email-templates.mjs --apply`: saves a backup, applies, reads the config back and reports any key that differs.
- `node scripts/apply-email-templates.mjs --restore <backup.json>`: puts a backup back.

## What it changes
`MAP` ties each template name to Supabase config keys: a subject key and a content key, for example `reset-password` to `mailer_subjects_recovery` and `mailer_templates_recovery_content`. The three security notifications (`password-changed`, `email-changed`, `identity-linked`) have a third key, `mailer_notifications_*_enabled`, which `--apply` sets to `true`. `KEYS` is the flat list of all of them, so nothing else in the config is touched.

## Safety
- It never reads, prints or writes SMTP passwords or other secrets. Only non-secret SMTP fields (host, port, user, sender) are shown, to confirm the sender.
- Before `--apply` it checks every template contains a Supabase variable or the forgot-password link, and throws if one does not.
- The backup is written to `qa/out/supabase-email-templates-backup-<timestamp>.json` (falling back to the current directory if that folder cannot be written). It stores only the keys in `KEYS`.
- `--restore` sends only keys with a stored value; a key the backup holds as `null` is left as Supabase has it.
- A non-2xx API answer throws with the status and the first 300 characters of the body.

## Edge cases
- `SUPABASE_API_BASE` replaces the API host, so the script can be tried against a local stand-in.
- After applying, a mismatch on read-back is reported, not treated as a failure exit.
- The Supabase project reference (`REF`) is fixed in the script, so it can only ever write to this one project.

## Typical run (about a minute)
1. Rebuild the templates with `scripts/build-email-templates.mjs` so `TEMPLATES` matches the files under `docs/auth/email-templates/`.
2. Do a dry run and read the plan: every `~` line is a template that differs from what Supabase has now.
3. Run with `--apply`, keep the backup file path it prints, and check the final "read back" line says all 9 match.
4. If something looks wrong in a real inbox, run `--restore` with that backup.
