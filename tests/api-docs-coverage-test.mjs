// docs/api/ (read-only): every serverless function in api/ has its own guide page, linked from docs/api/README.md, and
// that page names its source file; every guide page belongs to a function that exists. Keeps the API docs complete.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const fns = readdirSync(new URL('api/', root)).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));
const guides = readdirSync(new URL('docs/api/', root)).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => f.replace(/\.md$/, ''));
const readme = readFileSync(new URL('docs/api/README.md', root), 'utf8');

ok(fns.length >= 6, `there are api functions (${fns.join(', ')})`);
const noGuide = fns.filter((f) => !guides.includes(f));
ok(noGuide.length === 0, `every api function has a guide page${noGuide.length ? ' - none for: ' + noGuide.join(', ') : ''}`);
const orphan = guides.filter((g) => !fns.includes(g));
ok(orphan.length === 0, `every guide page describes an existing function${orphan.length ? ' - orphans: ' + orphan.join(', ') : ''}`);
const unlinked = guides.filter((g) => !readme.includes(`(${g}.md)`));
ok(unlinked.length === 0, `every guide page is linked from the README${unlinked.length ? ' - not: ' + unlinked.join(', ') : ''}`);
const noSource = fns.filter((f) => !readFileSync(new URL(`docs/api/${f}.md`, root), 'utf8').includes(`api/${f}.js`));
ok(noSource.length === 0, `every guide names its source file${noSource.length ? ' - not: ' + noSource.join(', ') : ''}`);
const noRoute = fns.filter((f) => !readme.includes(`/api/${f}\``));
ok(noRoute.length === 0, `the README table lists every route${noRoute.length ? ' - not: ' + noRoute.join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
