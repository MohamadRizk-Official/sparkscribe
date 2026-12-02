// public/site.webmanifest: the installable-app description is valid JSON, points at real files and is linked from the pages.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const m = JSON.parse(readFileSync(new URL('public/site.webmanifest', root), 'utf8'));

ok(m.name === 'SparkScribe' && m.short_name === 'SparkScribe', 'the app is named SparkScribe');
ok(typeof m.description === 'string' && m.description.length > 10 && m.description.length <= 200, 'there is a short description');
ok(m.start_url === '/' && m.display === 'standalone', 'it starts at the home page in its own window');
ok(/^#[0-9a-f]{6}$/i.test(m.background_color) && /^#[0-9a-f]{6}$/i.test(m.theme_color), 'colours are 6-digit hex');
ok(Array.isArray(m.icons) && m.icons.length >= 1, 'at least one icon is listed');
for (const icon of m.icons) {
  ok(icon.src.startsWith('/') && existsSync(new URL('public' + icon.src, root)), `icon ${icon.src} exists in public/`);
  ok(icon.type === 'image/svg+xml' ? icon.src.endsWith('.svg') : true, `icon ${icon.src} has the right type`);
}
const pages = readdirSync(root).filter((f) => f.endsWith('.html'));
const linking = pages.filter((f) => /rel="manifest"\s+href="\/site\.webmanifest"|href="\/site\.webmanifest"\s+rel="manifest"/.test(readFileSync(new URL(f, root), 'utf8')));
ok(linking.includes('index.html'), 'the home page links the manifest');

console.log(`\n${pass} checks passed`);
