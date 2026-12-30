// Files the page heads link to exist (read-only): the single stylesheet link in each page (/src/style.css, which the build swaps for src/app.css), the icon and the web manifest, plus the preview image that the build adds (scripts/seo.mjs). Icons and manifests must be in public/, and vite.config.js must still contain the swap that sends every page to app.css. Static text check of the root *.html files.
import assert from 'node:assert/strict';
import { OG_IMAGE } from '../scripts/seo.mjs';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'mascot-lab.html').sort();
const vite = readFileSync(new URL('vite.config.js', root), 'utf8');

ok(vite.includes(`.replace('href="/src/style.css"', 'href="/src/app.css"')`), 'the build swaps the stylesheet link for src/app.css');
ok(existsSync(new URL('src/app.css', root)) && existsSync(new URL('src/style.css', root)), 'both src/style.css and src/app.css exist');

let icons = 0;
for (const page of pages) {
  const head = readFileSync(new URL(page, root), 'utf8').replace(/<!--[\s\S]*?-->/g, '').split('</head>')[0];
  const sheets = [...head.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1]).filter((h) => h.startsWith('/src/'));
  ok(sheets.length === 1 && sheets[0] === '/src/style.css', `${page}: one app stylesheet link, ${sheets[0]}`);
  for (const m of head.matchAll(/<link[^>]*rel="(icon|manifest)"[^>]*href="(\/[^"]+)"/g)) {
    icons++;
    ok(existsSync(new URL(`public${m[2]}`, root)), `${page}: ${m[1]} ${m[2]} is in public/`);
  }
}
ok(icons >= 10, `the pages link icons or manifests (${icons})`);

ok(OG_IMAGE.startsWith('https://www.spark-scribe.com/') && existsSync(new URL(`public/${OG_IMAGE.split('/').pop()}`, root)), `the preview image ${OG_IMAGE} is in public/`);

console.log(`\n${pass} checks passed`);
