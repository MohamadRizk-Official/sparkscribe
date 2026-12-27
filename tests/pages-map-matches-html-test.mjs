// docs/PAGES-MAP.md matches the HTML files: each page's script, and which pages say noindex.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const doc = read('docs/PAGES-MAP.md');

// rows of the two tables that name a script: | `/url` | `file.html` | `script` | indexable | ...
const rows = [...doc.matchAll(/^\| (?:`([^`]+)`|\(eval build only\)) \| `([^`]+\.html)` \| `([^`]+\.js)` \| (yes|no)?/gm)];
ok(rows.length === 10, `the product and eval tables list ten pages (${rows.length})`);

for (const [, url, file, script, indexable] of rows) {
  ok(existsSync(new URL('../' + file, import.meta.url)), `${file} exists`);
  ok(existsSync(new URL('../' + script, import.meta.url)), `${script} exists`);
  const html = read(file);
  ok(html.includes(`src="/${script}"`), `${file} loads /${script}`);
  const noindex = /<meta name="robots" content="noindex"/.test(html);
  if (indexable) ok(noindex === (indexable === 'no'), `${url}: the table's indexable "${indexable}" matches ${noindex ? 'a' : 'no'} noindex tag`);
  else ok(noindex, `${file} (not deployed) says noindex`);
}

const info = [...doc.matchAll(/^\| `(\/[^`]+)` \| `([^`]+\.html)` \|/gm)].map((m) => m[2]);
for (const file of ['privacy.html', 'terms.html', 'help.html', 'lecture-notes.html', 'flashcards.html', 'exam-prep.html']) {
  ok(info.includes(file), `the information pages table lists ${file}`);
  ok(read(file).includes('src="/src/pages/legal.js"'), `${file} runs the shared legal.js script`);
  ok(!/<meta name="robots" content="noindex"/.test(read(file)) || /legal-banner|legal-flag/.test(read(file)), `${file} is indexable unless it is still a draft`);
}

console.log(`\n${pass} checks passed`);
