// The noindex header rule in vercel.json and the noindex tag in the pages agree (read-only): every page that says <meta name="robots" content="noindex"> (except the internal accuracy page, which is not deployed) is matched by the X-Robots-Tag path rule, and no indexable page is, so a search engine gets the same answer from the header as from the page. Static check of vercel.json and the root *.html files.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const vercel = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8'));
const rule = vercel.headers.find((h) => h.headers.some((x) => x.key === 'X-Robots-Tag' && x.value === 'noindex') && h.source !== '/api/(.*)');
ok(!!rule, 'vercel.json has a path rule that sends X-Robots-Tag: noindex for pages');
const matches = new RegExp(`^${rule.source}$`);

const pages = readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'eval.html' && f !== 'mascot-lab.html').sort();
const route = (f) => (f === 'index.html' ? '/' : `/${f.replace(/\.html$/, '')}`);
for (const page of pages) {
  const tagged = /<meta name="robots" content="noindex"/.test(readFileSync(new URL(page, root), 'utf8'));
  ok(matches.test(route(page)) === tagged, `${route(page)}: header rule ${tagged ? 'matches' : 'does not match'}, as the page's own tag ${tagged ? 'says noindex' : 'allows indexing'}`);
}
ok(matches.test('/library/anything') || matches.test('/transcript/abc'), 'sub-paths of a private page are covered too');
ok(!matches.test('/pricing') && !matches.test('/'), 'the home and pricing pages are not covered');

console.log(`\n${pass} checks passed`);
