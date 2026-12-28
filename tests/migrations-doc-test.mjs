// docs/DATABASE-MIGRATIONS.md lists every file in supabase/migrations in order, and its notes on rollbacks and the proposed folder are true.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const doc = readFileSync(new URL('docs/DATABASE-MIGRATIONS.md', root), 'utf8');
const files = readdirSync(new URL('supabase/migrations/', root)).filter((f) => f.endsWith('.sql')).sort();
const names = files.map((f) => f.replace(/\.sql$/, ''));
const listed = [...doc.matchAll(/^\| `(\d{14}_[a-z0-9_]+)` \| (.+) \|$/gm)].map((m) => ({ name: m[1], what: m[2] }));

ok(listed.map((r) => r.name).join() === names.join(), `the table lists every migration, in file order (${names.length})`);
ok(listed.every((r) => r.what.trim().length >= 20), 'every row says what the migration adds');

// rollbacks
const down = (n) => new URL(`supabase/proposed/rollback/${n}.down.sql`, root);
const withRollback = names.filter((n) => existsSync(down(n)));
ok(withRollback.length > 0 && withRollback.every((n) => n >= '20261012100000'), 'rollback files exist only for migrations from 20261012100000 on, as the guide says');
ok(names.filter((n) => n >= '20261012100000').every((n) => existsSync(down(n))), 'every migration from 20261012100000 on has its rollback file');
const mentions = (n) => readFileSync(new URL(`supabase/migrations/${n}.sql`, root), 'utf8').split('\n').slice(0, 40).some((l) => /\.down\.sql/.test(l));
const silent = names.filter((n) => n >= '20261012100000' && !mentions(n));
ok(silent.join() === '20261017200000_course_exams', 'only 20261017200000_course_exams has a header that does not name its rollback file');
ok(doc.includes('`20261017200000_course_exams` has a rollback file but its header does not mention it'), 'and the guide says so');
const orphans = readdirSync(new URL('supabase/proposed/rollback/', root)).filter((f) => !names.includes(f.replace(/\.down\.sql$/, '')));
ok(orphans.length === 0, `no rollback file is left over for a migration that does not exist${orphans.length ? ': ' + orphans.join(', ') : ''}`);

// the proposed folder
const proposed = readdirSync(new URL('supabase/proposed/', root)).filter((f) => f.endsWith('.sql'));
ok(proposed.every((f) => doc.includes(f)) && !proposed.some((f) => names.includes(f.replace(/\.sql$/, ''))), 'every proposed file is named in the guide and none of them is also a migration');

// the oddity
ok(names.includes('20261017300000_yearly_billing') && /hour part of `30`/.test(doc), 'the impossible hour in 20261017300000 is the one the guide describes');

console.log(`\n${pass} checks passed`);
