// package.json and package-lock.json agree (read-only): the lock's root entry lists the same dependencies and devDependencies, each locked version satisfies its range (same major for ^ ranges, identical for exact pins), the three libraries that handle documents and money (docx, jspdf, stripe) stay pinned to exact versions, and the project is private ES modules. Reads the two files only; nothing is installed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const pkg = read('package.json'), lock = read('package-lock.json');
const root = lock.packages[''];

ok(pkg.private === true && pkg.type === 'module', 'the project is private and uses ES modules');
ok(lock.name === pkg.name && lock.version === pkg.version, 'the lock names the same project and version');
ok(JSON.stringify(root.dependencies) === JSON.stringify(pkg.dependencies), 'the lock lists the same dependencies');
ok(JSON.stringify(root.devDependencies) === JSON.stringify(pkg.devDependencies), 'the lock lists the same devDependencies');

const all = { ...pkg.dependencies, ...pkg.devDependencies };
const major = (v) => Number(String(v).replace(/^[^\d]*/, '').split('.')[0]);
for (const [name, range] of Object.entries(all)) {
  const locked = lock.packages[`node_modules/${name}`]?.version;
  ok(!!locked, `${name} is locked (${locked})`);
  if (/^\d/.test(range)) ok(locked === range, `${name} is pinned exactly: ${range}`);
  else ok(range.startsWith('^') && major(locked) === major(range), `${name} ${range} is locked to the same major version (${locked})`);
}
for (const name of ['docx', 'jspdf', 'stripe']) ok(/^\d+\.\d+\.\d+$/.test(pkg.dependencies[name]), `${name} is pinned to an exact version`);

console.log(`\n${pass} checks passed`);
