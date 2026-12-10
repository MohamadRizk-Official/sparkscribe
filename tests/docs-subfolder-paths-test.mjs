// Every source, test, script or migration path written in backticks in docs/testing, docs/database, docs/api, docs/auth
// and docs/seo must exist. tests/docs-links-test.mjs covers the top-level docs and tests/module-docs-links-test.mjs the
// module guides; this covers the other guide folders, so moving or renaming a file cannot leave a guide pointing nowhere.
// (docs/launch is left out on purpose: those pages are dated records, see docs/FOUND-ISSUES.md.)
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const PATH_RE = /`((?:src|server|api|tests|scripts|accuracy|supabase|public|cloudflare|qa|auth)\/[A-Za-z0-9_./-]+\.[a-z]{1,4})`/g;

for (const folder of ['docs/testing', 'docs/database', 'docs/api', 'docs/auth', 'docs/seo']) {
  const files = readdirSync(new URL(`${folder}/`, root)).filter((f) => f.endsWith('.md'));
  ok(files.length > 0, `${folder} has guides (${files.length})`);
  const missing = [];
  let named = 0;
  for (const f of files) {
    for (const m of readFileSync(new URL(`${folder}/${f}`, root), 'utf8').matchAll(PATH_RE)) {
      named++;
      if (!existsSync(new URL(m[1], root))) missing.push(`${folder}/${f}: ${m[1]}`);
    }
  }
  ok(missing.length === 0, `${folder}: every file path named in backticks exists (${named} checked)${missing.length ? ' - missing: ' + missing.join('; ') : ''}`);
}
console.log(`\n${pass} checks passed`);
