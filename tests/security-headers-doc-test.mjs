// docs/SECURITY-HEADERS.md says what vercel.json sends: the header table, the cache rule, the noindex paths and the function limits.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const doc = read('docs/SECURITY-HEADERS.md');
const vercel = JSON.parse(read('vercel.json'));
const rule = (source) => vercel.headers.find((h) => h.source === source);
const headersOf = (source) => Object.fromEntries(rule(source).headers.map((h) => [h.key, h.value]));

// ---- the table for "/(.*)"
const table = doc.split('## Headers on every response')[1].split('\n## ')[0];
const rows = [...table.matchAll(/^\| `([A-Za-z-]+)` \| (.+?) \| .+ \|$/gm)].map((m) => [m[1], m[2]]);
const actual = headersOf('/(.*)');
ok(rows.length === Object.keys(actual).length, `the table has one row per header sent on every response (${rows.length})`);
ok(rows.every(([k]) => k in actual) && Object.keys(actual).every((k) => rows.some(([n]) => n === k)), 'the table names exactly the headers in vercel.json');
for (const [name, cell] of rows) {
  if (name === 'Content-Security-Policy-Report-Only') continue; // the table says "the full policy below"
  const m = cell.match(/^`(.+)`$/);
  ok(m && m[1] === actual[name], `${name}: the documented value is the one sent`);
}
ok(/the full policy below/.test(rows.find(([n]) => n === 'Content-Security-Policy-Report-Only')[1]), 'the report-only row points at the policy section instead of copying it');
ok(/only \*\*enforced\*\* policy/.test(table) && actual['Content-Security-Policy'] === "frame-ancestors 'none'", 'the one enforced policy is frame-ancestors, as the guide says')

// ---- other headers
const cache = headersOf('/assets/(.*)')['Cache-Control'];
ok(doc.includes('`/assets/*`: `Cache-Control: ' + cache + '`'), 'the long cache rule for /assets is documented as configured');
const noindex = rule('/(library|transcript|settings|account|across|auth)(.*)');
ok(noindex.headers[0].key === 'X-Robots-Tag' && noindex.headers[0].value === 'noindex', 'the private pages are sent X-Robots-Tag: noindex');
for (const page of ['library', 'transcript', 'settings', 'account', 'across', 'auth']) ok(doc.includes('`/' + page + '`'), `the guide lists /${page} among the noindex pages`);
ok(doc.includes('`/api/*`') && headersOf('/api/(.*)')['X-Robots-Tag'] === 'noindex', 'API responses are noindex and the guide says so');

// ---- function limits
const secs = (glob) => vercel.functions[glob].maxDuration;
ok(secs('api/{ask,insights}.js') === 60 && /`api\/ask\.js` and `api\/insights\.js`: 60 s/.test(doc), 'ask and insights: 60 s, as written');
ok(secs('api/tools.js') === 300 && secs('api/across.js') === 300 && /`api\/tools\.js` and `api\/across\.js`: 300 s/.test(doc), 'tools and across: 300 s, as written');

console.log(`\n${pass} checks passed`);
