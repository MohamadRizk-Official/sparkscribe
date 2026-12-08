// Migrations (read-only): every migration file has a 14-digit timestamp name, starts with a comment that says what it
// does, has a unique timestamp, holds at least one statement and ends on a finished statement. Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const read = (f) => readFileSync(new URL(f, dir), 'utf8');

ok(files.length >= 19, `there are migrations (${files.length})`);
const badName = files.filter((f) => !/^\d{14}_[a-z0-9_]+\.sql$/.test(f));
ok(badName.length === 0, `names are a 14-digit timestamp, an underscore and lower-case words${badName.length ? ' - odd: ' + badName.join(', ') : ''}`);
const noHeader = files.filter((f) => !read(f).trimStart().startsWith('--'));
ok(noHeader.length === 0, `every migration starts with a comment${noHeader.length ? ' - not: ' + noHeader.join(', ') : ''}`);
const ts = files.map((f) => f.slice(0, 14));
ok(new Set(ts).size === ts.length, 'no two migrations share a timestamp');
const tiny = files.filter((f) => read(f).split('\n').filter((l) => l.trim() && !l.trim().startsWith('--')).length < 1);
ok(tiny.length === 0, `every migration has at least one statement besides comments${tiny.length ? ' - empty: ' + tiny.join(', ') : ''}`);
const unterminated = files.filter((f) => { const t = read(f).replace(/--.*$/gm, '').trimEnd(); return t && !/;\s*$/.test(t); });
ok(unterminated.length === 0, `every migration ends with a finished statement (;)${unterminated.length ? ' - not: ' + unterminated.join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
