// docs/database/: the README lists every guide once, every guide and migration it names exists, and the tables and functions the guides mention are in the SQL.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const dir = new URL('docs/database/', root);
const read = (u) => readFileSync(u, 'utf8');
const guides = readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').sort();
const readme = read(new URL('README.md', dir));
const migrations = readdirSync(new URL('supabase/migrations/', root)).filter((f) => f.endsWith('.sql')).map((f) => f.replace(/\.sql$/, ''));
const sql = migrations.map((m) => read(new URL(`supabase/migrations/${m}.sql`, root))).join('\n').toLowerCase();

// the README
const rows = [...readme.matchAll(/^\| \[([^\]]+\.md)\]\(([^)]+)\) \| (.+) \|$/gm)];
ok(rows.length === guides.length && rows.map((r) => r[1]).sort().join() === guides.join(), `the README has one row for each of the ${guides.length} guides`);
ok(rows.every((r) => r[1] === r[2]), 'every row links to the file it names');
const named = rows.flatMap((r) => [...r[3].matchAll(/`(\d{14}_[a-z0-9_]+)`/g)].map((m) => m[1]));
ok(named.length >= guides.length && named.every((n) => migrations.includes(n)), 'every migration the README names exists');
ok(rows.every((r) => /`\d{14}_|five versions|search_library/.test(r[3])), 'every row says which migration the guide is read from');

// the guides
for (const g of guides) {
  const t = read(new URL(g, dir));
  ok(/^# .{8,}/.test(t), `${g}: opens with a title`);
  const files = [...t.matchAll(/supabase\/(?:migrations|proposed(?:\/rollback)?)\/[\w.]+\.sql/g)].map((m) => m[0]);
  ok(files.every((f) => existsSync(new URL(f, root))), `${g}: every migration or rollback path it names exists${files.length ? ` (${files.length})` : ''}`);
  const links = [...t.matchAll(/\]\((\.\.?\/[^)#]+|[\w-]+\.md)(?:#[^)]*)?\)/g)].map((m) => m[1]);
  ok(links.every((l) => existsSync(new URL(l, dir))), `${g}: every relative link resolves${links.length ? ` (${links.length})` : ''}`);
  const ids = [...new Set([...t.matchAll(/`(?:public\.)?([a-z][a-z0-9]*(?:_[a-z0-9]+)+)(?:\([^`]*\))?`/g)].map((m) => m[1]))];
  const missing = ids.filter((i) => !sql.includes(i));
  ok(missing.length === 0, `${g}: every table, column and function name in code font is in the SQL${missing.length ? ' - not found: ' + missing.join(', ') : ` (${ids.length})`}`);
}

console.log(`\n${pass} checks passed`);
