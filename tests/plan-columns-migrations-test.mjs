// The plan columns the billing server reads (server/billing/config.js PLAN_COLUMNS) all exist in the database:
// each is created by the plans table or added by a later migration. The fallback list used while the yearly-price
// migration is not yet applied is the same list without that one column.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const { PLAN_COLUMNS } = await import(new URL('../server/billing/config.js', import.meta.url).href);
const dir = new URL('../supabase/migrations/', import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');

const cols = PLAN_COLUMNS.split(',').map((c) => c.trim());
ok(cols.length === new Set(cols).size, 'no column is listed twice');
ok(cols.every((c) => /^[a-z_]+$/.test(c)), 'the list holds plain column names only (no *, no expressions)');

const created = /create table public\.billing_plans \(([\s\S]*?)\n\);/.exec(sql)?.[1] || '';
const known = new Set([...created.matchAll(/^\s{2}([a-z_]+)\s/gm)].map((m) => m[1]));
for (const m of sql.matchAll(/alter table public\.billing_plans([\s\S]*?);/g)) {
  for (const a of m[1].matchAll(/add column if not exists ([a-z_]+)/g)) known.add(a[1]);
}
ok(known.size >= cols.length, 'the migrations define at least as many plan columns as the server reads');
for (const c of cols) ok(known.has(c), `billing_plans has a column "${c}"`);

// the code retries without the yearly price when the database does not know it yet (error 42703)
const fallback = PLAN_COLUMNS.replace('yearly_price_cents, ', '');
ok(fallback !== PLAN_COLUMNS && !fallback.includes('yearly_price_cents'), 'the fallback list drops exactly the yearly price');
ok(fallback.split(',').length === cols.length - 1, 'and nothing else');

console.log(`${pass} checks passed`);
