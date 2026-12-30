// Every internal route the app links or navigates to exists (read-only): root-relative href="/..." links in the pages and in script templates, location.replace/assign/href targets in src/, and '/api/...' calls resolve to a page (an .html file at the root, or / for the home page), a function in api/, or a file in public/. A typo here is a dead link on the live site. Static text check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : e.name.endsWith('.js') ? [new URL(e.name, dir)] : []));
const texts = [
  ...readdirSync(root).filter((f) => f.endsWith('.html')).map((f) => [f, readFileSync(new URL(f, root), 'utf8')]),
  ...walk(new URL('src/', root)).map((u) => [u.pathname.slice(root.pathname.length), readFileSync(u, 'utf8')]),
];

const exists = (path) => {
  const p = path.split(/[?#]/)[0];
  if (p === '/' || p === '') return true;
  const name = p.replace(/^\//, '').replace(/\/$/, '');
  if (existsSync(new URL(`${name}.html`, root))) return true;
  if (/^api\//.test(name)) return existsSync(new URL(`${name}.js`, root));
  return existsSync(new URL(`public/${name}`, root));
};

const patterns = [
  /href="(\/[a-z][a-z0-9-]*(?:\/[a-z0-9-]+)*)(?:[?#"])/g,
  /location\.(?:replace|assign)\(\s*['"`](\/[a-z][a-z0-9-]*)/g,
  /location\.href\s*=\s*['"`](\/[a-z][a-z0-9-]*)/g,
  /fetch\(\s*['"`](\/api\/[a-z-]+)/g,
];
const seen = new Map();
for (const [name, text] of texts) for (const re of patterns) for (const m of text.matchAll(re)) seen.set(m[1], [...(seen.get(m[1]) || []), name]);
const routes = [...seen.keys()].sort();
ok(routes.length >= 12, `the app links to many internal routes (${routes.length}: ${routes.join(' ')})`);
const dead = routes.filter((r) => !exists(r));
ok(dead.length === 0, `every route resolves${dead.length ? ' - dead: ' + dead.map((r) => `${r} (in ${[...new Set(seen.get(r))].join(', ')})`).join('; ') : ''}`);
ok(routes.some((r) => r.startsWith('/api/')), 'API calls are among the routes checked');

console.log(`\n${pass} checks passed`);
