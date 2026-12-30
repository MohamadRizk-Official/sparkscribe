// The stylesheet bundle (src/app.css) is wired correctly (read-only): every @import points at a file that exists, nothing is imported twice, every stylesheet in src/electric is imported (none is left out by mistake), legacy styles load first and the electric layer second so the redesign wins, and tokens.css comes before the files that read its variables. Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../src/', import.meta.url);
const app = readFileSync(new URL('app.css', root), 'utf8');
const imports = [...app.matchAll(/@import\s+url\(\s*'([^']+)'\s*\)\s*layer\((\w+)\)/g)].map((m) => ({ file: m[1], layer: m[2] }));

ok(imports.length >= 10, `app.css imports its stylesheets (${imports.length})`);
const missing = imports.filter((i) => !existsSync(new URL(i.file, root)));
ok(missing.length === 0, `every import names a file that exists${missing.length ? ' - missing: ' + missing.map((i) => i.file).join(', ') : ''}`);
ok(new Set(imports.map((i) => i.file)).size === imports.length, 'no stylesheet is imported twice');
const electric = readdirSync(new URL('electric/', root)).filter((f) => f.endsWith('.css')).sort();
const left = electric.filter((f) => !imports.some((i) => i.file === `./electric/${f}`));
ok(left.length === 0, `every stylesheet in src/electric is imported${left.length ? ' - left out: ' + left.join(', ') : ''}`);
ok(imports[0].file === './style.css' && imports[0].layer === 'legacy', 'the legacy stylesheet is first and in the legacy layer');
ok(imports.slice(1).every((i) => i.layer === 'electric'), 'every other import is in the electric layer');
ok(imports[1].file === './electric/tokens.css', 'the design tokens load before the files that use them');
const order = app.match(/@layer\s+([^;]+);/);
ok(order && order[1].replace(/\s/g, '') === 'legacy,electric', 'the layer order puts electric after legacy, so it wins ties');

console.log(`\n${pass} checks passed`);
