// Time limits quoted to people match the limits the code and database apply (read-only): the parked unsaved transcript is kept at most one hour (Privacy page), the recent sign-in needed to delete an account is 10 minutes (the database function and the message the page shows), and the password-reset link lasts one hour (the code). Static text check.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const MIN = 60 * 1000;

// ---- unsaved transcript waiting for sign-in
const ttl = read('src/lib/transcripts.js').match(/const PENDING_TTL = (\d+) \* (\d+) \* (\d+);/);
const ttlMs = ttl.slice(1).reduce((a, b) => a * Number(b), 1);
ok(ttlMs === 60 * MIN, 'the parked transcript expires after 60 minutes in the code');
ok(/waiting for you to sign in, kept for at most one hour/.test(read('privacy.html').replace(/<[^>]+>/g, '')), 'the Privacy page says it is kept for at most one hour');
ok(/at most one hour/.test(read('docs/BROWSER-STORAGE.md')), 'the browser-storage page says the same');

// ---- deleting an account needs a recent sign-in
const sql = read('supabase/migrations/20261012110000_account_deletion.sql');
const seconds = Number(sql.match(/last_auth >= extract\(epoch from now\(\)\) - (\d+)/)[1]);
ok(seconds === 600, 'the database accepts a sign-in up to 600 seconds old');
const account = read('src/lib/account.js');
ok(/delete your account within 10 minutes/.test(account) && seconds / 60 === 10, 'the message shown says 10 minutes, as many as the database allows');
ok(/under 10 minutes old/.test(account), 'the code comment above deleteMyAccount agrees');

// ---- password-reset link
const recovery = read('src/lib/recovery.js');
ok(/RESET_LINK_MAX_MS = 60 \* 60 \* 1000;/.test(recovery), 'the reset link is treated as valid for one hour');
ok(/mailer_otp_exp 3600/.test(recovery), 'the code names the 3600-second Supabase setting it follows');
ok(!/\b\d+ (minutes|hours)\b/.test(read('docs/auth/email-templates/reset-password.html')), 'the reset email promises no lifetime of its own (it says "a short time"), so it cannot contradict the one hour');

console.log(`\n${pass} checks passed`);
