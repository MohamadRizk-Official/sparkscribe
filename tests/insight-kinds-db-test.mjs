// Analysis kinds vs the database (read-only): the four kinds the server can generate and store (server/ai/service.js
// KINDS: overview, detailed summary, notes, insights) are exactly the kinds the latest transcription_insights kind
// check in supabase/migrations allows, and the recording types the check allows include every type the Library names.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { KINDS } from '../server/ai/service.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

let kinds = null, from = '';
for (const f of files) {
  const text = readFileSync(new URL(f, dir), 'utf8').replace(/--.*$/gm, '');
  for (const m of text.matchAll(/transcription_insights_kind_check\s+check\s*\(\s*kind\s+in\s*\(([^)]*)\)/gi)) { kinds = [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]); from = f; }
  const create = text.match(/create\s+table\s+public\.transcription_insights\s*\([\s\S]*?kind\s+text\s+not\s+null\s+check\s*\(kind\s+in\s*\(([^)]*)\)/i);
  if (create) { kinds = [...create[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]); from = f; }
}
ok(kinds !== null, `the latest kind list is found (${from})`);
ok([...kinds].sort().join() === [...KINDS].sort().join(), `the database allows exactly the server's kinds: ${kinds.join(', ')}`);

const lib = readFileSync(new URL('../supabase/migrations/20261015100000_launch_integrity.sql', import.meta.url), 'utf8');
const libTypes = [...lib.matchAll(/in\s*\(\s*'lecture'([^)]*)\)/g)].flatMap((m) => ['lecture', ...[...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1])]);
const insights = readFileSync(new URL('../supabase/migrations/20261008000000_phase3_insights.sql', import.meta.url), 'utf8');
const dbTypes = [...insights.match(/recording_type\s+in\s*\(([^)]*)\)/)[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
ok(libTypes.length >= 5 && libTypes.every((t) => dbTypes.includes(t)), `every recording type search_library names (${[...new Set(libTypes)].join(', ')}) is allowed by the insights table`);
ok(dbTypes.includes('general'), 'general is the default recording type');

console.log(`\n${pass} checks passed`);
