// Every guide in docs/testing is linked from another guide (docs/TESTING.md or a sibling), so a new testing guide cannot be written and then
// forgotten, and every testing/ link in docs/TESTING.md points at a guide that exists.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const guides = readdirSync(new URL('../docs/testing/', import.meta.url)).filter((f) => f.endsWith('.md'));
const top = readFileSync(new URL('../docs/TESTING.md', import.meta.url), 'utf8');
const linked = new Set([...top.matchAll(/\]\(testing\/([^)#\s]+)\)/g)].map((m) => m[1]));

ok(guides.length >= 10, `docs/testing has guides (${guides.length})`);
const others = (g) => guides.filter((o) => o !== g).map((o) => readFileSync(new URL('../docs/testing/' + o, import.meta.url), 'utf8')).concat(top);
for (const g of guides) ok(others(g).some((t) => t.includes(`](${g})`) || t.includes(`](testing/${g})`) || t.includes(`](testing/${g}#`) || t.includes(`](${g}#`)), `testing/${g} is linked from another guide`);
for (const l of linked) ok(existsSync(new URL('../docs/testing/' + l, import.meta.url)), `the link to testing/${l} points at a file that exists`);
console.log(`\n${pass} checks passed`);
