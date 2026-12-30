// Element ids in each HTML page are unique (read-only): a repeated id makes label links, aria references and getElementById point at the wrong element. Static text check of the root *.html files, comments and scripts left out.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html')).sort();
ok(pages.length >= 14, `there are pages to check (${pages.length})`);

let total = 0;
const repeated = [];
for (const page of pages) {
  const html = readFileSync(new URL(page, root), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  total += ids.length;
  const seen = new Set();
  for (const id of ids) { if (seen.has(id)) repeated.push(`${page}: ${id}`); seen.add(id); }
  ok(ids.every((id) => !/\s/.test(id)), `${page}: no id contains a space`);
}
ok(total > 100, `the pages carry many ids to check (${total})`);
ok(repeated.length === 0, `no id is used twice in one page${repeated.length ? ' - twice: ' + repeated.join('; ') : ''}`);

console.log(`\n${pass} checks passed`);
