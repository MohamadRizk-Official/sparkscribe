// Heading structure of the pages (read-only): every root *.html page except the lab page has one <h1>, except auth.html which has two because its sign-in view and its "accounts aren't available" view are alternatives. No page skips from a title straight to an <h3>, and no heading is empty. Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'mascot-lab.html').sort();

for (const page of pages) {
  const html = readFileSync(new URL(page, root), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  const heads = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => ({ level: Number(m[1]), text: m[2].replace(/<[^>]+>/g, '').trim() }));
  const h1 = heads.filter((h) => h.level === 1).length;
  ok(h1 === (page === 'auth.html' ? 2 : 1), `${page}: ${h1} top-level heading${h1 === 1 ? '' : 's'}`);
  ok(heads.every((h) => h.text.length > 0), `${page}: no empty heading`);
  const firstH3 = heads.findIndex((h) => h.level === 3), firstH2 = heads.findIndex((h) => h.level === 2);
  ok(firstH3 < 0 || (firstH2 >= 0 && firstH2 < firstH3), `${page}: a level-2 heading comes before the first level-3 heading`);
}

console.log(`\n${pass} checks passed`);
