// docs/FOUND-ISSUES.md keeps its shape: the at-a-glance table and the numbered sections list the same issues, in order, with no gaps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const md = readFileSync(new URL('../docs/FOUND-ISSUES.md', import.meta.url), 'utf8');

const rows = [...md.matchAll(/^\| (\d+) \| (.+?) \|/gm)].map((m) => ({ n: Number(m[1]), what: m[2] }));
const sections = [...md.matchAll(/^## (\d+)\. (.+)$/gm)].map((m) => ({ n: Number(m[1]), title: m[2] }));

ok(rows.length > 0 && sections.length > 0, `the file has a table (${rows.length} rows) and numbered sections (${sections.length})`);
ok(rows.length === sections.length, 'the table has one row for every numbered section');
ok(rows.every((r, i) => r.n === i + 1), 'the table is numbered 1, 2, 3 … with no gaps or repeats');
ok(sections.every((s, i) => s.n === i + 1), 'the sections are numbered 1, 2, 3 … with no gaps or repeats');
ok(rows.every((r) => r.what.trim().length > 10), 'every table row says what the issue is');
const cells = [...md.matchAll(/^\| \d+ \|.*$/gm)].map((m) => m[0].split('|').length - 2);
ok(cells.every((c) => c === 4), 'every table row has the four columns: number, what, affects the app, impact');
ok(/nothing here has been changed in the app/i.test(md), 'the file says these are write-ups only and nothing was changed in the app');
const intro = md.slice(0, md.indexOf('## 1.'));
ok(/Affects the running app/.test(intro), 'the table heading explains what "Affects the running app" means');

console.log(`${pass} checks passed`);
