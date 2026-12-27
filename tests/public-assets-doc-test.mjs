// docs/PUBLIC-ASSETS.md describes every file in public/, and each path it names exists.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const doc = readFileSync(new URL('docs/PUBLIC-ASSETS.md', root), 'utf8');

// every top-level entry of public/ has a row: a file by name, a folder as `folder/` or by a file inside it
for (const name of readdirSync(new URL('public/', root))) {
  const dir = statSync(new URL('public/' + name, root)).isDirectory();
  ok(doc.includes('| `' + name + (dir ? '/' : '')) && (!dir || doc.includes('| `' + name + '/') || doc.includes('`/' + name + '/')), `PUBLIC-ASSETS.md has a row for public/${name}`);
}

// every served path in the "served at" column exists in public/
const served = [...doc.matchAll(/^\| `[^`]+` \| ([^|]+) \|/gm)].flatMap((m) => [...m[1].matchAll(/`(\/[^`]+)`/g)].map((x) => x[1]));
ok(served.length >= 10, `the table names served paths (${served.length})`);
for (const p of served) ok(existsSync(new URL('public' + p, root)), `public${p} exists`);

// the sitemap row says private pages are never listed: none of them is
const sitemap = readFileSync(new URL('public/sitemap.xml', root), 'utf8');
for (const priv of ['/library', '/transcript', '/settings', '/account', '/across', '/auth']) {
  ok(!sitemap.includes(`spark-scribe.com${priv}<`), `the sitemap does not list ${priv}`);
}
ok(readFileSync(new URL('public/fonts/OFL.txt', root), 'utf8').length > 100, 'the font licence stays next to the fonts');

console.log(`\n${pass} checks passed`);
