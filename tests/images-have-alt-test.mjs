// Every image the app can show has an alt attribute (read-only): each <img> in the root *.html files and in the HTML that scripts under src/ build carries alt, so a screen reader either reads a description or skips a decorative picture on purpose (alt=""). Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : e.name.endsWith('.js') ? [new URL(e.name, dir)] : []));
const sources = [
  ...readdirSync(root).filter((f) => f.endsWith('.html')).map((f) => [f, new URL(f, root)]),
  ...walk(new URL('src/', root)).map((u) => [u.pathname.split('/src/')[1], u]),
];
ok(sources.length > 40, `there are sources to check (${sources.length})`);

let images = 0;
const missing = [];
for (const [name, url] of sources) {
  for (const m of readFileSync(url, 'utf8').matchAll(/<img\b[^>]*>/g)) {
    images++;
    if (!/\balt=/.test(m[0])) missing.push(`${name}: ${m[0].slice(0, 60)}`);
  }
}
ok(images >= 3, `the app has images to check (${images})`);
ok(missing.length === 0, `no image lacks alt${missing.length ? ' - lacking: ' + missing.join('; ') : ''}`);

console.log(`\n${pass} checks passed`);
