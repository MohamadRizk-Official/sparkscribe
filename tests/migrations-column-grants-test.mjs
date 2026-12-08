// Migrations (read-only): the browser can never choose who owns a row or change billing state. No column-level
// insert or update grant to the signed-in role names user_id, plan, status of a subscription or any Stripe id, and no
// table-wide insert or update is granted on the tables that hold a user_id. Static text check of supabase/migrations.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(new URL(f, dir), 'utf8').replace(/--.*$/gm, '')).join('\n');

// grant insert (a, b) on public.t to authenticated
const colGrants = [...sql.matchAll(/grant\s+(insert|update)\s*\(([^)]*)\)\s+on\s+(?:table\s+)?public\.([a-z_]+)\s+to\s+([a-z_, ]+)/gi)]
  .map((m) => ({ verb: m[1].toLowerCase(), cols: m[2].split(',').map((c) => c.trim().toLowerCase()), table: m[3].toLowerCase(), to: m[4].toLowerCase() }));
ok(colGrants.length >= 12, `there are column grants to check (${colGrants.length})`);

const toAuthed = colGrants.filter((g) => /\bauthenticated\b/.test(g.to));
const owner = toAuthed.filter((g) => g.cols.includes('user_id'));
ok(owner.length === 0, `no column grant lets the browser set user_id${owner.length ? ' - on: ' + owner.map((g) => g.table).join(', ') : ''}`);

const secret = toAuthed.filter((g) => g.cols.some((c) => /^stripe_|^plan$|^livemode$|^cancel_at/.test(c)));
ok(secret.length === 0, `no column grant lets the browser write plans or Stripe fields${secret.length ? ' - on: ' + secret.map((g) => g.table).join(', ') : ''}`);

// whole-table write grants to authenticated (grant insert on …, grant update on …, grant all on …)
const whole = [...sql.matchAll(/grant\s+([a-z, ]+?)\s+on\s+(?:table\s+)?public\.([a-z_]+)\s+to\s+([a-z_, ]+)/gi)]
  .filter((m) => /\bauthenticated\b/i.test(m[3]) && /\b(insert|update|all)\b/i.test(m[1])).map((m) => m[2].toLowerCase());
ok(whole.length === 0, `no whole-table insert or update is granted to authenticated${whole.length ? ' - on: ' + whole.join(', ') : ''}`);

const subs = colGrants.filter((g) => g.table === 'subscriptions' || g.table === 'usage');
ok(subs.length === 0, 'subscriptions and usage have no column grants at all: they are read-only for the browser');

console.log(`\n${pass} checks passed`);
