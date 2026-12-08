// Migrations (read-only): every function declared `security definer` pins its search_path in the same statement
// (the security advisor's rule), and no migration drops or truncates a table. Static text check of supabase/migrations.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const strip = (t) => t.replace(/--.*$/gm, '');

// the header of each function: from "create ... function" up to the "as $$" / "as $tag$" that opens its body
let definers = 0;
const loose = [];
for (const f of files) {
  const text = strip(readFileSync(new URL(f, dir), 'utf8'));
  for (const m of text.matchAll(/create\s+(?:or\s+replace\s+)?function\s+([a-z_.]+)\s*\(([\s\S]*?)\bas\s+\$[a-z_]*\$/gi)) {
    if (!/security\s+definer/i.test(m[0])) continue;
    definers++;
    if (!/set\s+search_path\s*=/i.test(m[0])) loose.push(`${f}: ${m[1]}`);
  }
}
ok(definers >= 20, `there are security definer functions to check (${definers})`);
ok(loose.length === 0, `every security definer function sets search_path${loose.length ? ' - not: ' + loose.join('; ') : ''}`);

const destructive = files.filter((f) => /\b(drop\s+table|truncate)\b/i.test(strip(readFileSync(new URL(f, dir), 'utf8'))));
ok(destructive.length === 0, `no migration drops or truncates a table${destructive.length ? ' - in: ' + destructive.join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
