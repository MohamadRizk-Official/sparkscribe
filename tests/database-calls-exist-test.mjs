// Every database function and table the app calls by name exists in the migrations (read-only): each .rpc('name') has a create function in the public schema, is granted to signed-in users and withheld from anonymous callers, and each .from('name') is a table created in the public schema. A renamed or dropped object would otherwise only show up as a runtime error. Static text check of src, server, api and supabase/migrations.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = fileURLToPath(new URL('../', import.meta.url));
const walk = (d) => readdirSync(join(root, d)).flatMap((f) => { const p = join(d, f); return statSync(join(root, p)).isDirectory() ? walk(p) : [p]; });
const code = ['src', 'server', 'api'].flatMap(walk).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(root, f), 'utf8')).join('\n');
const sql = walk('supabase/migrations').map((f) => readFileSync(join(root, f), 'utf8').replace(/--.*$/gm, '')).join('\n');

const rpcs = [...new Set([...code.matchAll(/\.rpc\(\s*'([a-z_]+)'/g)].map((m) => m[1]))].sort();
const tables = [...new Set([...code.matchAll(/\.from\(\s*'([a-z_]+)'\s*\)/g)].map((m) => m[1]))].sort();
ok(rpcs.length >= 9 && tables.length >= 10, `the code calls ${rpcs.length} functions and ${tables.length} tables by name`);

for (const name of rpcs) {
  ok(new RegExp(`create (?:or replace )?function public\\.${name}\\(`, 'i').test(sql), `rpc ${name}: the function exists in the public schema`);
  ok(new RegExp(`grant execute on function public\\.${name}\\([^)]*\\) to authenticated`, 'i').test(sql), `rpc ${name}: signed-in users may run it`);
  ok(new RegExp(`revoke (?:all|execute) on function public\\.${name}\\([^)]*\\) from public, anon`, 'i').test(sql), `rpc ${name}: public and anonymous callers may not`);
}
for (const name of tables) ok(new RegExp(`create table (?:if not exists )?public\\.${name}\\b`, 'i').test(sql), `table ${name}: created in the public schema`);

console.log(`\n${pass} checks passed`);
