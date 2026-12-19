// Unlimited accounts migration (read-only): the private list is closed to every API role, the helper and the four replaced
// functions keep their security settings, and the rollback restores them and drops the list. Static text check of
// supabase/migrations/20261027100000_unlimited_accounts.sql and its rollback.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const strip = (t) => t.replace(/--.*$/gm, '');
const up = strip(readFileSync(new URL('../supabase/migrations/20261027100000_unlimited_accounts.sql', import.meta.url), 'utf8'));
const down = strip(readFileSync(new URL('../supabase/proposed/rollback/20261027100000_unlimited_accounts.down.sql', import.meta.url), 'utf8'));

// ---- the list
ok(/create table if not exists private\.unlimited_accounts/.test(up), 'the list is a table in the private schema');
ok(/user_id\s+uuid primary key references auth\.users \(id\) on delete cascade/.test(up), 'one row per user, removed with the account');
ok(/length\(note\) <= 200/.test(up), 'the note is limited to 200 characters');
ok(/revoke all on private\.unlimited_accounts from public, anon, authenticated/.test(up), 'no API role can touch the list');
ok(!/insert into private\.unlimited_accounts/i.test(up), 'the migration adds no accounts (none are kept in the repository)');

// ---- the helper
const helper = up.match(/create or replace function private\.is_unlimited[\s\S]*?\$\$;/)[0];
ok(/language sql stable security definer set search_path = ''/.test(helper), 'is_unlimited is stable, security definer, with an empty search_path');
ok(/revoke all on function private\.is_unlimited\(uuid\) from public, anon, authenticated/.test(up), 'is_unlimited is not callable by API roles');

// ---- the four replaced functions keep their signatures, security and grants
for (const fn of ['private.entitlement', 'private.on_transcription_insert', 'public.billing_status', 'public.ai_reserve']) {
  const m = up.match(new RegExp(`create or replace function ${fn.replace('.', '\\.')}\\([\\s\\S]*?\\bas \\$\\$`));
  ok(!!m, `${fn} is replaced, not duplicated`);
  ok(/security definer/.test(m[0]) && /set search_path = ''/.test(m[0]), `${fn} stays security definer with an empty search_path`);
  ok(new RegExp(`create or replace function ${fn.replace('.', '\\.')}\\(`, 'g')[Symbol.match](up).length === 1, `${fn} is defined once`);
}
ok(/grant execute on function public\.billing_status\(\) to authenticated/.test(up) && /grant execute on function public\.ai_reserve\(text, integer, text\) to authenticated/.test(up), 'the public functions stay executable by signed-in users');
ok(/revoke all on function private\.entitlement\(uuid, timestamptz\) from public, anon, authenticated/.test(up), 'entitlement stays closed to API roles');

// ---- each change is a branch on the list
ok(/private\.quota_enforced\(\) and not private\.is_unlimited\(new\.user_id\)/.test(up), 'the save-time quota check is skipped only for listed accounts');
ok(/'enforced', private\.quota_enforced\(\) and not unl/.test(up) && /'unlimited', unl/.test(up), 'billing_status reports enforced = false and an unlimited flag');
ok(/if unl then enforced := false; end if;/.test(up), 'ai_reserve stops enforcing plan limits for listed accounts');
ok(/hour_count >= 1000/.test(up), 'the 1,000 actions an hour flood ceiling is kept for everyone');
ok(/not exists \(select 1 from private\.unlimited_accounts x where x\.user_id = a\.user_id\)/.test(up), 'listed accounts are left out of the daily breaker sum');
ok(/and not unl then/.test(up), 'and are not stopped by it');
ok(/insert into public\.usage/.test(up), 'usage is still recorded for listed accounts');

// ---- the rollback
ok(/drop table private\.unlimited_accounts|drop table if exists private\.unlimited_accounts/i.test(down), 'the rollback drops the list');
ok(/drop function (if exists )?private\.is_unlimited/i.test(down), 'the rollback drops the helper');
const restored = ['private.entitlement', 'private.on_transcription_insert', 'public.billing_status', 'public.ai_reserve'].filter((fn) => down.includes(`function ${fn}(`));
ok(restored.length === 4, 'the rollback restores all four functions');
ok(!/is_unlimited|unlimited_accounts/.test(down.replace(/drop (table|function)[^;]*;/gi, '')), 'the restored functions no longer mention the list');

console.log(`\n${pass} checks passed`);
