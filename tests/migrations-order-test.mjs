// Migration file names (supabase/migrations): a 14-digit timestamp, a snake_case name, no two with the same stamp, and listed in time order.
// Static reading of the folder only; no database is used.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const files = readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();

ok(files.length >= 19, `the migrations are there (${files.length})`);
const odd = files.filter((f) => !/^\d{14}_[a-z0-9]+(_[a-z0-9]+)*\.sql$/.test(f));
ok(odd.length === 0, `every name is a 14-digit timestamp, an underscore and a snake_case name${odd.length ? ' - odd: ' + odd.join(', ') : ''}`);
const stamps = files.map((f) => f.slice(0, 14));
ok(new Set(stamps).size === stamps.length, 'no two migrations share a timestamp');
ok(stamps.join() === [...stamps].sort().join(), 'file order and time order are the same');
ok(files[0].includes('phase1_accounts'), 'the first migration creates the accounts');
const names = files.map((f) => f.slice(15));
ok(new Set(names).size === names.length, 'no two migrations share a name');

console.log(`\n${pass} checks passed`);
