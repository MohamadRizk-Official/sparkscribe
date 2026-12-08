// Migrations (read-only): every table created in the public schema has row-level security switched on somewhere in the
// migrations, and every table created in the private schema is never granted to the signed-in roles. Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const sql = files.map((f) => readFileSync(new URL(f, dir), 'utf8').replace(/--.*$/gm, '')).join('\n');

const created = (schema) => [...sql.matchAll(new RegExp(`create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?${schema}\\.([a-z_]+)`, 'gi'))].map((m) => m[1].toLowerCase());
const pub = created('public');
const priv = created('private');
ok(pub.length >= 15, `there are public tables to check (${pub.length})`);
ok(priv.length >= 4, `there are private tables to check (${priv.length})`);

const noRls = pub.filter((t) => !new RegExp(`alter\\s+table\\s+public\\.${t}\\s+enable\\s+row\\s+level\\s+security`, 'i').test(sql));
ok(noRls.length === 0, `every public table has row-level security enabled${noRls.length ? ' - missing: ' + noRls.join(', ') : ''}`);

const exposed = priv.filter((t) => new RegExp(`grant\\s+[^;]*\\bon\\s+(?:table\\s+)?private\\.${t}\\b[^;]*\\bto\\s+[^;]*\\b(anon|authenticated)\\b`, 'i').test(sql));
ok(exposed.length === 0, `no private table is granted to anon or authenticated${exposed.length ? ' - exposed: ' + exposed.join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
