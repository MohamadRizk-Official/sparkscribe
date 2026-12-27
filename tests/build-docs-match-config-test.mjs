// docs/BUILD-PIPELINE.md and docs/NPM-SCRIPTS.md match vite.config.js and package.json: every page, plugin and script is documented.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const vite = read('vite.config.js');
const pipeline = read('docs/BUILD-PIPELINE.md');
const scripts = read('docs/NPM-SCRIPTS.md');
const pkg = JSON.parse(read('package.json'));

const pagesBlock = vite.match(/const pages = \{([\s\S]*?)\};/)[1];
const pageFiles = [...pagesBlock.matchAll(/:\s*'([^']+\.html)'/g)].map((m) => m[1]);
ok(pageFiles.length >= 10, `vite.config.js lists its pages (${pageFiles.length})`);
for (const f of pageFiles) {
  ok(existsSync(new URL('../' + f, import.meta.url)), `${f} exists`);
  ok(pipeline.includes('`' + f + '`'), `BUILD-PIPELINE.md lists ${f}`);
}

const cleanBlock = vite.match(/const cleanRoutes = new Set\(\[([^\]]*)\]/)[1];
const routes = [...cleanBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]);
for (const r of routes) ok(pipeline.includes('`' + r + '`'), `BUILD-PIPELINE.md shows the clean URL ${r}`);
ok(routes.length === pageFiles.length - 1, 'every page except the home page has a clean route');

const pluginNames = [...vite.matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1]);
ok(pluginNames.length >= 5, `vite.config.js defines its plugins (${pluginNames.join(', ')})`);
for (const n of pluginNames) ok(pipeline.includes('`' + n + '`'), `BUILD-PIPELINE.md describes the ${n} plugin`);

for (const name of Object.keys(pkg.scripts)) {
  ok(scripts.includes(name === 'test' ? 'npm test' : `npm run ${name}`), `NPM-SCRIPTS.md covers the ${name} script`);
}

console.log(`\n${pass} checks passed`);
