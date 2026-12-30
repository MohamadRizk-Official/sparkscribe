// Each page starts exactly one script, and it is a module that exists (read-only): the root *.html files hold one `<script type="module" src="/src/...">`, no classic external script, and no script loaded from another site. The lab page (mascot-lab.html) has an inline script instead and is checked for that.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html')).sort();
const strip = (h) => h.replace(/<!--[\s\S]*?-->/g, '');

for (const page of pages) {
  const html = strip(readFileSync(new URL(page, root), 'utf8'));
  const tags = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]);
  const external = tags.filter((a) => /\bsrc=/.test(a));
  if (page === 'mascot-lab.html') {
    ok(external.length === 0 && tags.length >= 1, `${page}: the lab page uses an inline script only`);
    continue;
  }
  ok(external.length === 1, `${page}: one external script (${external.length})`);
  const attrs = external[0] || '';
  ok(/type="module"/.test(attrs), `${page}: it is a module`);
  const src = attrs.match(/src="([^"]+)"/)?.[1] || '';
  ok(/^\/src\/[\w/.-]+\.js$/.test(src) && existsSync(new URL(src.slice(1), root)), `${page}: ${src} is a file in src/`);
}

console.log(`\n${pass} checks passed`);
