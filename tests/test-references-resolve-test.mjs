// The files the tests themselves point at exist (read-only): every relative import (`from '../src/x.js'`, `import('../x')`) and every literal `new URL('../path', import.meta.url)` in tests/ names a file or folder that is there, so renaming a module cannot leave a test quietly reading nothing. Paths built at run time (template strings with ${...}) are not checked. Static text check of tests/*.mjs.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('./', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'test-references-resolve-test.mjs').sort();

let refs = 0;
const dead = [];
const re = /(?:\bfrom\s+|\bimport\(\s*)['"](\.{1,2}\/[^'"]+)['"]|new URL\(\s*['"`](\.{1,2}\/[^'"`$]+)['"`]\s*,\s*import\.meta\.url/g;
for (const f of files) {
  for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(re)) {
    const path = m[1] || m[2];
    refs++;
    if (!existsSync(new URL(path, dir))) dead.push(`${f}: ${path}`);
  }
}
ok(files.length > 300, `there are many test files (${files.length})`);
ok(refs > 300, `the tests name many files (${refs})`);
ok(dead.length === 0, `every named file exists${dead.length ? ' - missing: ' + dead.slice(0, 8).join('; ') : ''}`);

console.log(`\n${pass} checks passed`);
