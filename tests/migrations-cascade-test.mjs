// Migrations (read-only): everything that belongs to a person or a recording goes away with it. Every foreign key to auth.users, public.transcriptions and public.folders cascades on delete, and the only references that do not cascade point at the plan catalogue. Static text check of supabase/migrations.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const strip = (t) => t.replace(/--.*$/gm, '');
const refs = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
  const text = strip(readFileSync(new URL(f, dir), 'utf8'));
  for (const m of text.matchAll(/references\s+([a-z_]+\.[a-z_]+)\s*\(([a-z_]+)\)([^,\n)]*)/gi)) refs.push({ file: f, target: m[1], col: m[2], tail: m[3] });
}
ok(refs.length >= 18, `there are foreign keys to check (${refs.length})`);

const cascades = (r) => /on\s+delete\s+cascade/i.test(r.tail);
for (const target of ['auth.users', 'public.transcriptions', 'public.folders']) {
  const mine = refs.filter((r) => r.target === target);
  ok(mine.length > 0, `${target} is referenced`);
  const loose = mine.filter((r) => !cascades(r));
  ok(loose.length === 0, `every reference to ${target} cascades on delete${loose.length ? ' - not: ' + loose.map((r) => r.file).join(', ') : ''}`);
}
const others = refs.filter((r) => !['auth.users', 'public.transcriptions', 'public.folders'].includes(r.target));
ok(others.length > 0 && others.every((r) => r.target === 'public.billing_plans' && r.col === 'key'), 'the only other references point at the plan catalogue key');
ok(others.every((r) => !cascades(r)), '…and deleting a plan is never allowed to cascade into subscriptions or limits');
ok(refs.filter((r) => r.target === 'auth.users').every((r) => r.col === 'id'), 'people are always referenced by auth.users(id)');
ok(!refs.some((r) => /on\s+delete\s+(set null|set default|restrict|no action)/i.test(r.tail)), 'no foreign key ends in set null, restrict or no action');

console.log(`\n${pass} checks passed`);
