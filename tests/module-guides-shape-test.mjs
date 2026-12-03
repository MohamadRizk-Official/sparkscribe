// docs/modules/: every guide is a real page, not a stub: it starts with a level-1 title, has body text, names the
// code it describes in backticks, and uses no placeholder wording left over from drafting.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../docs/modules/', import.meta.url);
const guides = readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md');
const read = (f) => readFileSync(new URL(f, dir), 'utf8');

const noTitle = guides.filter((g) => !/^# \S/.test(read(g)));
ok(noTitle.length === 0, `every guide starts with a level-1 title (${guides.length} guides)${noTitle.length ? ' - missing: ' + noTitle.join(', ') : ''}`);

const titles = guides.map((g) => read(g).split('\n')[0]);
ok(new Set(titles).size === titles.length, 'no two guides share a title');

const short = guides.filter((g) => read(g).split('\n').filter((l) => l.trim()).length < 6);
ok(short.length === 0, `every guide has real content (at least 6 non-empty lines)${short.length ? ' - short: ' + short.join(', ') : ''}`);

const noCode = guides.filter((g) => !/`[^`\n]*\.(js|mjs|css|py|sql)[^`\n]*`|`[a-zA-Z_]+\(/.test(read(g)));
ok(noCode.length === 0, `every guide names the code it describes${noCode.length ? ' - none in: ' + noCode.join(', ') : ''}`);

const draft = guides.filter((g) => /\b(TODO|FIXME|TBD|XXX|lorem ipsum)\b/.test(read(g)));
ok(draft.length === 0, `no drafting leftovers (TODO, FIXME, TBD)${draft.length ? ' - in: ' + draft.join(', ') : ''}`);

const tabs = guides.filter((g) => /\t/.test(read(g)));
ok(tabs.length === 0, 'no tab characters (they break Markdown lists)');
const trailing = guides.filter((g) => !read(g).endsWith('\n'));
ok(trailing.length === 0, `every guide ends with a newline${trailing.length ? ' - not: ' + trailing.join(', ') : ''}`);

const readme = read('README.md');
const rows = readme.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| module') && !l.startsWith('|---'));
ok(rows.length >= guides.length * 0.8, `the README table has a row for (nearly) every guide (${rows.length} rows)`);
ok(rows.every((r) => r.split('|').length === 5), 'every README row has exactly three columns');

console.log(`\n${pass} checks passed`);
