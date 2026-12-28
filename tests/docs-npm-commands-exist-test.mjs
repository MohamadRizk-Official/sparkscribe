// Every `npm run <script>` named in README.md and docs/ is a script that exists in package.json, so a renamed script cannot leave stale instructions behind.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const scripts = new Set(Object.keys(JSON.parse(readFileSync(new URL('package.json', root), 'utf8')).scripts));

const files = ['README.md'];
const walk = (dir) => {
  for (const name of readdirSync(new URL(dir, root))) {
    const rel = dir + name;
    if (statSync(new URL(rel, root)).isDirectory()) walk(rel + '/');
    else if (name.endsWith('.md')) files.push(rel);
  }
};
walk('docs/');

const used = new Map();
for (const f of files) {
  for (const m of readFileSync(new URL(f, root), 'utf8').matchAll(/\bnpm run ([a-z][a-z0-9:-]*)/g)) {
    if (!used.has(m[1])) used.set(m[1], new Set());
    used.get(m[1]).add(f);
  }
}
ok(used.size >= 5, `the docs name several npm scripts (${[...used.keys()].join(', ')})`);
for (const [name, where] of used) ok(scripts.has(name), `npm run ${name} exists (named in ${[...where][0]}${where.size > 1 ? ` and ${where.size - 1} more` : ''})`);
ok(scripts.has('test') && files.some((f) => /\bnpm test\b/.test(readFileSync(new URL(f, root), 'utf8'))), 'npm test is documented');

console.log(`\n${pass} checks passed`);
