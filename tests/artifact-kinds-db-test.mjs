// Saved result kinds vs the database (read-only): every Create tool in server/ai/tools.js, and the study map's own
// kind, is allowed by the latest transcription_artifacts kind check in supabase/migrations, and the database allows no
// kind the server does not know. A new tool without a migration (or the reverse) fails here instead of at save time.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ARTIFACT_KINDS } from '../server/ai/tools.js';
import { STUDY_MAP_KEY } from '../server/ai/service.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

// the last migration that sets the kind list wins: a table definition or a re-added check constraint
let latest = null;
for (const f of files) {
  const text = readFileSync(new URL(f, dir), 'utf8').replace(/--.*$/gm, '');
  for (const m of text.matchAll(/transcription_artifacts_kind_check\s+check\s*\(\s*kind\s+in\s*\(([^)]*)\)/gi)) latest = { file: f, list: m[1] };
  const create = text.match(/create\s+table\s+public\.transcription_artifacts\s*\([\s\S]*?kind\s+text\s+not\s+null\s+check\s*\(kind\s+in\s*\(([^)]*)\)/i);
  if (create) latest = { file: f, list: create[1] };
}
ok(latest !== null, 'a kind list is found in the migrations');
const allowed = [...latest.list.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
ok(allowed.length >= 12, `the database allows ${allowed.length} kinds (from ${latest.file})`);

const missing = ARTIFACT_KINDS.filter((k) => !allowed.includes(k));
ok(missing.length === 0, `every Create tool kind is allowed by the database${missing.length ? ' - missing: ' + missing.join(', ') : ''}`);
ok(allowed.includes('study_map'), 'the study map kind is allowed by the database');
const known = new Set([...ARTIFACT_KINDS, 'study_map']);
const unknown = allowed.filter((k) => !known.has(k));
ok(unknown.length === 0, `the database allows no kind the server does not know${unknown.length ? ' - extra: ' + unknown.join(', ') : ''}`);
ok(STUDY_MAP_KEY === 'g2', 'the study map is stored under settings key g2 (the migration header says so)');

console.log(`\n${pass} checks passed`);
