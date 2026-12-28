// Every test script opens with its own one-line "//" comment (the test index is built from it), and no two scripts share one.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('./', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.mjs'));
const first = new Map(files.map((f) => [f, readFileSync(new URL(f, dir), 'utf8').split('\n')[0]]));

const noComment = files.filter((f) => !first.get(f).startsWith('// '));
ok(noComment.length === 0, `every script starts with a "// " comment${noComment.length ? ' - not: ' + noComment.join(', ') : ''}`);

const short = files.filter((f) => first.get(f).length < 30);
ok(short.length === 0, `every opening comment says something (30 characters or more)${short.length ? ' - short: ' + short.join(', ') : ''}`);

const seen = new Map();
const same = [];
for (const [f, l] of first) { if (seen.has(l)) same.push(`${seen.get(l)} = ${f}`); else seen.set(l, f); }
ok(same.length === 0, `no two scripts have the same opening comment${same.length ? ' - ' + same.join('; ') : ''}`);

const tests = files.filter((f) => f.endsWith('-test.mjs'));
const noPipe = tests.filter((f) => /^\|/.test(first.get(f).slice(3)));
ok(noPipe.length === 0, 'no opening comment starts with a table character, which would break its row in the test index');

console.log(`\n${pass} checks passed`);
