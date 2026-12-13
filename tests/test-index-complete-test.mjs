// docs/testing/test-index.md lists every test script in tests/ exactly once, and lists nothing that does not exist, so the index cannot drift from the folder.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('./', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('-test.mjs'));
const index = readFileSync(new URL('../docs/testing/test-index.md', import.meta.url), 'utf8');
const rows = [...index.matchAll(/^\| `tests\/([^`]+)` \|/gm)].map((m) => m[1]);

const missing = files.filter((f) => !rows.includes(f));
ok(missing.length === 0, `every test script has a row in the index${missing.length ? ' - missing: ' + missing.join(', ') : ''}`);
const unknown = rows.filter((f) => !files.includes(f));
ok(unknown.length === 0, `every row names a script that exists${unknown.length ? ' - unknown: ' + unknown.join(', ') : ''}`);
const dupes = rows.filter((f, i) => rows.indexOf(f) !== i);
ok(dupes.length === 0, `no script is listed twice${dupes.length ? ' - twice: ' + dupes.join(', ') : ''}`);
const sorted = [...rows].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
ok(rows.join() === sorted.join(), 'the rows are in alphabetical order');
const empty = [...index.matchAll(/^\| `tests\/([^`]+)` \| *\|/gm)].map((m) => m[1]);
ok(empty.length === 0, 'no row has an empty description');
console.log(`\n${pass} checks passed`);
