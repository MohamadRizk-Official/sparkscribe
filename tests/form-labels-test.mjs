// Form fields in the HTML pages are labelled (read-only): every text, email, password, search, file, number or date input, textarea and select has a visible <label for>, sits inside a <label>, or has an aria-label, so screen readers can name it. Fields that are `hidden` are skipped. The internal accuracy page (eval.html) is left out. Static text check of the page sources.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'eval.html').sort();
ok(pages.length >= 14, `there are pages to check (${pages.length})`);

let fields = 0;
const unlabelled = [];
for (const page of pages) {
  const html = readFileSync(new URL(page, root), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of html.matchAll(/<(input|textarea|select)\b([^>]*)>/g)) {
    const attrs = m[2];
    const type = (attrs.match(/\btype="([^"]+)"/) || [, 'text'])[1];
    if (m[1] === 'input' && ['hidden', 'submit', 'button', 'checkbox', 'radio', 'image', 'reset'].includes(type)) continue;
    if (/\shidden(\s|$|=)/.test(` ${attrs}`)) continue; // never shown, so nothing to name
    fields++;
    const id = attrs.match(/\bid="([^"]+)"/)?.[1];
    const before = html.slice(0, m.index);
    const insideLabel = before.lastIndexOf('<label') > before.lastIndexOf('</label>');
    const named = /\baria-label(ledby)?="[^"]+"/.test(attrs) || insideLabel || (id && new RegExp(`<label[^>]*\\bfor="${id}"`).test(html));
    if (!named) unlabelled.push(`${page}: <${m[1]}${id ? ` id="${id}"` : ''}>`);
  }
}
ok(fields >= 10, `the pages have form fields to check (${fields})`);
ok(unlabelled.length === 0, `every field has a label or aria-label${unlabelled.length ? ' - not: ' + unlabelled.join('; ') : ''}`);

console.log(`\n${pass} checks passed`);
