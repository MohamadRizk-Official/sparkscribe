// Buttons and links in the HTML pages have an accessible name (read-only): each <button> and <a> has visible text, an aria-label or aria-labelledby, or a title, so an icon-only control is never announced as just "button" or "link". Static text check of the page sources; markup that scripts add later is not checked here, and neither are empty controls that start hidden and are filled in by a script.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html')).sort();

let controls = 0;
const unnamed = [];
for (const page of pages) {
  const html = readFileSync(new URL(page, root), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  for (const m of html.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const hiddenShell = /\shidden(\s|$|=)|class="[^"]*\bhidden\b/.test(` ${m[2]}`) && !m[3].trim(); // an empty shell a script fills in before showing it
    if (hiddenShell) continue;
    controls++;
    const text = m[3].replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;|\s+/g, ' ').trim();
    const named = text.length > 0 || /\baria-label(ledby)?="[^"]+"/.test(m[2]) || /\btitle="[^"]+"/.test(m[2]);
    if (!named) unnamed.push(`${page}: <${m[1]}${m[2].trim() ? ' ' + m[2].trim().slice(0, 50) : ''}>`);
  }
}
ok(controls >= 100, `the pages have many buttons and links to check (${controls})`);
ok(unnamed.length === 0, `every button and link has a name${unnamed.length ? ' - not: ' + unnamed.join('; ') : ''}`);

console.log(`\n${pass} checks passed`);
