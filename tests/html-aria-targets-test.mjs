// The ids that labels and aria attributes point at exist (read-only): every for, aria-labelledby, aria-controls and aria-describedby in the root *.html files names an element in the same page, or one that a script in src/ builds with that id. A dangling reference leaves a control without its name.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html')).sort();
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : e.name.endsWith('.js') ? [new URL(e.name, dir)] : []));
const scripts = walk(new URL('src/', root)).map((u) => readFileSync(u, 'utf8')).join('\n');

let refs = 0, built = 0;
const dangling = [];
for (const page of pages) {
  const html = readFileSync(new URL(page, root), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\s(for|aria-labelledby|aria-controls|aria-describedby)="([^"]+)"/g)) {
    for (const target of m[2].split(/\s+/)) {
      refs++;
      if (ids.has(target)) continue;
      if (new RegExp(`\\bid=["']${target}["']`).test(scripts)) { built++; continue; }
      dangling.push(`${page}: ${m[1]}="${target}"`);
    }
  }
}
ok(refs > 30, `the pages have many references to check (${refs})`);
ok(built > 0 && built < refs, `a few targets are built by a script, most are in the page (${built} of ${refs})`);
ok(dangling.length === 0, `every reference finds its element${dangling.length ? ' - not found: ' + dangling.join('; ') : ''}`);

console.log(`\n${pass} checks passed`);
