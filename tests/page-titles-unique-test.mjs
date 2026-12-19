// Page titles and descriptions (read-only): every page has one non-empty title that names SparkScribe (or is marked dev only), no two pages share a title, and the public pages in the sitemap each have their own description between 20 and 200 characters, so search results and browser tabs tell the pages apart. Static text check of the page sources and public/sitemap.xml.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const pages = readdirSync(root).filter((f) => f.endsWith('.html')).sort();

const titles = new Map();
for (const p of pages) {
  const all = [...read(p).matchAll(/<title>([^<]*)<\/title>/g)].map((m) => decode(m[1]).trim());
  ok(all.length === 1 && all[0].length > 0, `${p}: exactly one non-empty title`);
  titles.set(p, all[0]);
}
ok(new Set(titles.values()).size === pages.length, 'no two pages share a title');
const unnamed = [...titles].filter(([, t]) => !/SparkScribe|\(dev only\)|lab \(dev only\)/.test(t)).map(([p]) => p);
ok(unnamed.length === 0, `every title names SparkScribe or is a dev page${unnamed.length ? ' - not: ' + unnamed.join(', ') : ''}`);
ok([...titles.values()].every((t) => t.length <= 70), 'no title is longer than 70 characters');

// the public pages in the sitemap
const sitemap = read('public/sitemap.xml');
const paths = [...sitemap.matchAll(/<loc>https:\/\/www\.spark-scribe\.com\/([^<]*)<\/loc>/g)].map((m) => m[1] || 'index');
ok(paths.length >= 8, `the sitemap lists public pages (${paths.length})`);
const descriptions = new Map();
for (const path of paths) {
  const file = `${path}.html`;
  ok(pages.includes(file), `/${path === 'index' ? '' : path} is the page ${file}`);
  const m = decode(read(file)).match(/<meta name="description" content="([^"]*)"/);
  const built = m?.[1] === '__PRICING_DESCRIPTION__'; // the pricing description is written from the plans at build time (tests/seo-test.mjs)
  ok(!!m && (built || (m[1].length >= 20 && m[1].length <= 200)), `${file}: has a description of 20 to 200 characters${m ? ` (${built ? 'built from the plans' : m[1].length})` : ''}`);
  if (m) descriptions.set(file, m[1]);
}
ok(new Set(descriptions.values()).size === descriptions.size, 'no two public pages share a description');
const noindexInMap = paths.filter((p) => /name="robots" content="noindex"/.test(read(`${p}.html`)));
ok(noindexInMap.length === 0, 'no page in the sitemap is marked noindex');

console.log(`\n${pass} checks passed`);
