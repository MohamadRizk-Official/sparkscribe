// Animation respects "reduce motion" (read-only): every stylesheet under src/ that defines @keyframes also has a prefers-reduced-motion block, so people who ask their device for less movement get it. The brand mark's own comment (src/lib/brand.js) promises this for the logo; here it is checked for every stylesheet. Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : e.name.endsWith('.css') ? [new URL(e.name, dir)] : []));
const sheets = walk(new URL('src/', root)).map((u) => ({ name: u.pathname.split('/src/')[1], css: readFileSync(u, 'utf8') }));

const animated = sheets.filter((s) => /@keyframes\b/.test(s.css));
ok(animated.length >= 5, `several stylesheets animate (${animated.length})`);
const unguarded = animated.filter((s) => !/prefers-reduced-motion\s*:\s*reduce/.test(s.css));
ok(unguarded.length === 0, `each animated stylesheet has a reduce-motion block${unguarded.length ? ' - none in: ' + unguarded.map((s) => s.name).join(', ') : ''}`);
const base = sheets.find((s) => s.name === 'style.css');
ok(/@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(base.css), 'the main stylesheet has a reduce-motion media query');
ok(/animation(-duration)?\s*:\s*none|animation-duration\s*:\s*0|animation\s*:\s*none/.test(base.css.slice(base.css.indexOf('prefers-reduced-motion'))), 'a reduce-motion block switches animation off');

console.log(`\n${pass} checks passed`);
