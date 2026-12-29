// The test helper tests/vite-env-hook.mjs: it rewrites import.meta.env to an empty object only in module files under src/, and leaves every other
// file, format and source untouched. Every test that loads browser code relies on it, so its limits are pinned here.
import assert from 'node:assert/strict';
import { load } from './vite-env-hook.mjs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const src = 'export const a = import.meta.env.X; export const b = import.meta.env;';
const next = (r) => async () => r;

let r = await load('file:///repo/src/lib/a.js', {}, next({ format: 'module', source: src }));
ok(r.source === 'export const a = ({}).X; export const b = ({});', 'every import.meta.env in a src/ module becomes an empty object');
ok(r.format === 'module', 'the module format is kept');

r = await load('file:///repo/src/lib/a.js', {}, next({ format: 'module', source: Buffer.from(src) }));
ok(typeof r.source === 'string' && !r.source.includes('import.meta.env'), 'a source given as bytes is read as text and rewritten');

r = await load('file:///repo/server/a.js', {}, next({ format: 'module', source: src }));
ok(r.source === src, 'a file outside src/ is left as it is');
r = await load('file:///repo/src/a.cjs', {}, next({ format: 'commonjs', source: src }));
ok(r.source === src, 'a file that is not an ES module is left as it is');
r = await load('file:///repo/src/a.js', {}, next({ format: 'module', source: null }));
ok(r.source === null, 'a module with no source is passed through');
r = await load('file:///repo/src/a.js', {}, next({ format: 'module', source: 'export const x = 1;' }));
ok(r.source === 'export const x = 1;', 'a module that never reads import.meta.env is unchanged');
console.log(`\n${pass} checks passed`);
