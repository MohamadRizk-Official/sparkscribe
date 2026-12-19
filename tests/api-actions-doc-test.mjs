// The actions each function accepts (read-only): the `action` values in the table of docs/api/across.md, billing.md and tools.md are exactly the ones api/across.js, billing.js and tools.js handle, so a new action cannot be added (or one removed) without its row. Static text check of the handlers and guides.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// the rows of the table that starts with an `action` header: | `name` | ...
function documented(guide) {
  const lines = read(`docs/api/${guide}.md`).split('\n');
  const start = lines.findIndex((l) => /^\| `action` \|/.test(l));
  if (start < 0) return [];
  const names = [];
  for (let i = start + 2; i < lines.length && lines[i].startsWith('|'); i++) {
    const name = lines[i].match(/^\| `([a-z_]+)`/)?.[1];
    if (name) names.push(name);
  }
  return names;
}
const handled = (fn, re) => [...read(`api/${fn}.js`).matchAll(re)].map((m) => m[1]);

const cases = [
  ['across', handled('across', /case '([a-z_]+)':/g)],
  ['billing', handled('billing', /case '([a-z_]+)':/g)],
  ['tools', handled('tools', /body\.action === '([a-z_]+)'/g)],
];
for (const [fn, code] of cases) {
  const docs = documented(fn);
  ok(code.length >= 3, `${fn}: the handler has actions to compare (${code.join(', ')})`);
  const missing = code.filter((a) => !docs.includes(a));
  ok(missing.length === 0, `${fn}: every action the handler accepts has a row${missing.length ? ' - missing: ' + missing.join(', ') : ''}`);
  const stale = docs.filter((a) => !code.includes(a));
  ok(stale.length === 0, `${fn}: every row is an action the handler still accepts${stale.length ? ' - stale: ' + stale.join(', ') : ''}`);
}

console.log(`\n${pass} checks passed`);
