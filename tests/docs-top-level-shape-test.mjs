// Shape of the guides in docs/, docs/api and docs/testing: one title on the first line, real content, no drafting leftovers or Windows line endings, and every file ends with a newline.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../docs/', import.meta.url);

for (const dir of ['', 'api/', 'testing/']) {
  const files = readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.md'));
  ok(files.length >= 5, `docs/${dir} has guides (${files.length})`);
  for (const f of files) {
    const text = readFileSync(new URL(dir + f, root), 'utf8');
    const name = `docs/${dir}${f}`;
    ok(/^# \S/.test(text), `${name} starts with a title`);
    ok(text.split('\n').filter((l) => /^# /.test(l)).length === 1, `${name} has exactly one top-level title`);
    ok(text.length >= 300, `${name} has real content`);
    ok(!/\b(TODO|FIXME|XXX|TBD|lorem ipsum)\b/i.test(text), `${name} has no drafting markers`);
    ok(!text.includes('\r'), `${name} uses Unix line endings`);
    ok(text.endsWith('\n'), `${name} ends with a newline`);
  }
}

console.log(`\n${pass} checks passed`);
