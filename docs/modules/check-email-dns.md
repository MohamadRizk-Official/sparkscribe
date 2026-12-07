# Email DNS check (`scripts/check-email-dns.mjs`)

A **read-only** command that reports whether a domain's DNS is ready for company mail and for SparkScribe's
transactional auth emails (sent through Resend on a subdomain). It changes nothing and needs no credentials. Background
and the records to add: `docs/auth/EMAIL-SETUP.md` and `docs/launch/01-email-delivery.md`. No test covers it (it needs
live DNS).

```
node scripts/check-email-dns.mjs <domain> [--sub auth]
```
- `<domain>` is validated (letters, digits, hyphens, at least one dot); a bad one prints the usage line and exits `2`.
- `--sub` is the subdomain auth mail is sent from (default `auth`, so `auth.<domain>`).
- Exit code `0` = READY, `1` = NOT READY (at least one required record is MISSING).

Lookups use Google (8.8.8.8) and Cloudflare (1.1.1.1) resolvers, not the machine's own, so a stale local cache cannot
hide a change. A name that does not exist (`ENOTFOUND`, `ENODATA`) counts as an empty answer; other DNS errors are
returned as an error object and treated as "not there".

## Information lines (never fail the run)
Nameservers (with a note when they are GoDaddy's), MX records, and the DMARC record (`_dmarc.<domain>`).

## Company mail on the domain itself
Only checked when the MX records point at **Microsoft 365** (`mail.protection.outlook.com`) or **Google**; otherwise the
section says it is skipped.
- Exactly one `v=spf1` record at the root, and it must reach `spf.protection.outlook.com` (or `_spf.google.com`).
  `spfReaches` follows `include:` chains up to three levels deep, as receivers do. Two SPF records are reported as an
  error ("merge the v=spf1 records into one").
- Microsoft 365 only: `selector1._domainkey` and `selector2._domainkey` CNAMEs (DKIM).
- If DMARC is `p=quarantine` or `p=reject`, an info line explains that mail failing alignment will be spam-foldered or
  refused.

## SparkScribe auth emails from `<sub>.<domain>` (Resend)
Each is a MISSING/OK line with the exact fix printed under a MISSING one:
1. MX `send.<sub>.<domain>` → `feedback-smtp.us-east-1.amazonses.com` (priority 10), for bounces.
2. TXT `send.<sub>.<domain>` containing `v=spf1 … include:amazonses.com`.
3. TXT `resend._domainkey.<sub>.<domain>` containing `p=` (the DKIM key Resend shows for that subdomain).
4. If the domain has no DMARC at all: a starter `v=DMARC1; p=none; rua=mailto:dmarc@<domain>` record.

The last line is either "READY: DNS for company mail and auth emails is in place." or "NOT READY: add the MISSING
records above (GoDaddy → DNS), then run this again."
