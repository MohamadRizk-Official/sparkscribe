// Every CSS custom property the stylesheets read is defined somewhere (read-only): each var(--name) written without a fallback in src/**/*.css has a `--name:` declaration in a stylesheet, a script or a page, or is set by script with setProperty. An undefined variable silently turns a colour or size into nothing. Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const walk = (dir, ext) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir), ext) : e.name.endsWith(ext) ? [new URL(e.name, dir)] : []));
const css = walk(new URL('src/', root), '.css').map((u) => readFileSync(u, 'utf8')).join('\n');
const other = [...walk(new URL('src/', root), '.js'), ...readdirSync(root).filter((f) => f.endsWith('.html')).map((f) => new URL(f, root))].map((u) => readFileSync(u, 'utf8')).join('\n');

const defined = new Set([...(css + other).matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map((m) => m[1]));
for (const m of other.matchAll(/setProperty\(\s*['"`](--[a-zA-Z0-9-]+)/g)) defined.add(m[1]);
const bare = [...css.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)\s*([,)])/g)];
const withFallback = bare.filter((m) => m[2] === ',').length;
const names = new Set(bare.filter((m) => m[2] === ')').map((m) => m[1]));

ok(defined.size > 50, `the design defines many custom properties (${defined.size})`);
ok(names.size > 30, `the stylesheets read many of them without a fallback (${names.size})`);
ok(withFallback > 0, `some reads carry a fallback value (${withFallback})`);
const undefinedNames = [...names].filter((n) => !defined.has(n));
ok(undefinedNames.length === 0, `every variable read without a fallback is defined${undefinedNames.length ? ' - undefined: ' + undefinedNames.join(', ') : ''}`);
ok(readFileSync(new URL('src/electric/tokens.css', root), 'utf8').includes('--'), 'the design tokens file declares properties');

console.log(`\n${pass} checks passed`);
