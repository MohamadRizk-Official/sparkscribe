// Basics every page's HTML head must have (the root *.html files): language, character set, mobile viewport, and a page script that exists.
// Static reading of the files only; the pages are not loaded in a browser.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html'));
const read = (f) => readFileSync(new URL(f, root), 'utf8');

ok(pages.length >= 15, `the site has its pages (${pages.length})`);
for (const f of pages) {
  const html = read(f);
  ok(/^\s*<!doctype html>/i.test(html), `${f} starts with the HTML5 doctype`);
  ok(/<html[^>]*\slang="en"/.test(html), `${f} declares lang="en"`);
  ok(/<meta charset="utf-8"\s*\/?>/i.test(html), `${f} declares UTF-8`);
  ok(/<meta name="viewport" content="[^"]*width=device-width/.test(html), `${f} has a mobile viewport`);
  ok(/<title>[^<]{3,}<\/title>/.test(html), `${f} has a title`);
  const scripts = [...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  ok(scripts.length >= 1 || /<script type="module">/.test(html), `${f} runs a module script (a file, or inline for the lab page)`);
  for (const s of scripts) ok(s.startsWith('/') && existsSync(new URL('.' + s, root)), `${f}: the script ${s} exists`);
  const head = html.slice(0, html.indexOf('</head>'));
  ok(head.length > 0 && (head.match(/<meta charset/gi) || []).length === 1, `${f} declares its character set once, inside the head`);
}

console.log(`\n${pass} checks passed`);
