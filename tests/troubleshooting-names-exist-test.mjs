// The code names used in docs/TROUBLESHOOTING.md are real (read-only): every identifier written in backticks (camelCase functions and variables, UPPER_SNAKE settings, snake_case error codes) still appears in the source or in .env.example, and every backticked file path with an extension points at a file that exists. When code is renamed, the answer that quotes it has to change too.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, d)) : /\.(js|mjs|html|css)$/.test(e.name) ? [new URL(e.name, d)] : []));
const code = ['src/', 'server/', 'api/', 'scripts/'].flatMap((d) => walk(new URL(d, root))).map((u) => readFileSync(u, 'utf8')).join('\n')
  + readFileSync(new URL('vite.config.js', root), 'utf8') + readFileSync(new URL('.env.example', root), 'utf8');
const doc = readFileSync(new URL('docs/TROUBLESHOOTING.md', root), 'utf8');
const tokens = [...new Set([...doc.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]))];

const names = tokens.filter((t) => /^[a-z][a-zA-Z0-9]*[A-Z][a-zA-Z0-9]*$/.test(t) || /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(t) || /^[a-z]+(_[a-z]+)+$/.test(t));
ok(names.length >= 15, `the guide quotes many code names (${names.length})`);
const gone = names.filter((n) => !code.includes(n));
ok(gone.length === 0, `every quoted code name still exists${gone.length ? ' - gone: ' + gone.join(', ') : ''}`);

const paths = tokens.filter((t) => /^[\w./-]+\.(js|mjs|html|css|md|sql|json)$/.test(t) && t.includes('/') && !t.includes('<'));
ok(paths.length >= 3, `the guide quotes file paths (${paths.length})`);
const missing = paths.filter((p) => !existsSync(new URL(p, root)) && !existsSync(new URL(`docs/${p}`, root)));
ok(missing.length === 0, `every quoted file path exists${missing.length ? ' - missing: ' + missing.join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
