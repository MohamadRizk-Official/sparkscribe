// The QA and research scripts that npm test never runs still parse, and the files they import exist (relative imports, and the root-absolute /qa/... and /src/... paths the browser suites load through the harness).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname, resolve, relative } from 'node:path';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = fileURLToPath(new URL('../', import.meta.url));
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  if (f === 'node_modules' || f === 'out') return [];
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = [...walk(join(root, 'qa')), ...walk(join(root, 'accuracy/research'))].filter((f) => /\.(js|mjs|cjs)$/.test(f));
ok(files.length > 60, `there are QA and research scripts to check (${files.length})`);

// ---- syntax: node --check parses a file without running it
const broken = [];
for (const f of files) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { broken.push(`${relative(root, f)}: ${String(e.stderr).split('\n').find((l) => /Error/.test(l)) || 'does not parse'}`); }
}
ok(broken.length === 0, `every script parses${broken.length ? ' - ' + broken.join('; ') : ''}`);

// ---- imports
const specOf = (m) => m[1] || m[2] || m[3];
const RE = /(?:^|\n)\s*(?:import|export)\s[^'"\n;]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g;
const missing = [];
let checked = 0;
for (const f of files.filter((x) => !x.endsWith('.cjs'))) {
  const text = readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const m of text.matchAll(RE)) {
    const spec = specOf(m).split('?')[0];
    let target = null;
    if (/^\.{1,2}\//.test(spec)) target = resolve(dirname(f), spec);
    else if (/^\/(qa|src|server|tests)\//.test(spec)) target = join(root, spec);
    else continue; // a package or node: module
    checked++;
    if (!existsSync(target) || statSync(target).isDirectory()) missing.push(`${relative(root, f)} -> ${spec}`);
  }
}
ok(checked > 40, `there are local imports to check (${checked})`);
ok(missing.length === 0, `every local import names a file that exists${missing.length ? ' - missing: ' + missing.join('; ') : ''}`);

// ---- every browser suite exports something the guide says to call
const e2e = files.filter((f) => /\.e2e\.js$/.test(f));
const noExport = e2e.filter((f) => !/\bexport\s+(async\s+)?function\s+\w+|\bexport\s+const\s+\w+\s*=/.test(readFileSync(f, 'utf8')));
ok(noExport.length === 0, `every browser suite exports a function to call${noExport.length ? ' - none in: ' + noExport.map((f) => relative(root, f)).join(', ') : ''}`);
const noComment = e2e.filter((f) => !readFileSync(f, 'utf8').trimStart().startsWith('//'));
ok(noComment.length === 0, `every browser suite starts with a comment saying what it covers and how to run it${noComment.length ? ' - not: ' + noComment.map((f) => relative(root, f)).join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
