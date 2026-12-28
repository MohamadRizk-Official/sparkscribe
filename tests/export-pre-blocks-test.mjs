// export (src/insights/export.js): a "pre" block (several lines that must stay lines) in Markdown and plain text.
import assert from 'node:assert/strict';
import { toMarkdown, toText } from '../src/insights/export.js';

let pass = 0;
const eq = (got, want, msg) => { assert.equal(got, want, msg); pass++; console.log('ok -', msg); };
const doc = (blocks) => ({ title: 'T', meta: [], sections: [{ heading: 'S', blocks }] });

const md = toMarkdown(doc([{ t: 'pre', text: 'a_b\n- item\n1. one' }, { t: 'p', text: 'after' }]));
eq(md, '# T\n\n## S\n\na\\_b  \n\\- item  \n\\1. one  \n\nafter\n', 'every line of a pre block ends with two spaces (a hard line break) and is escaped on its own');
assert.ok(md.split('\n').filter((l) => l.endsWith('  ')).length === 3); pass++; console.log('ok - three lines, three hard breaks');

const single = toMarkdown(doc([{ t: 'pre', text: 'one line' }]));
eq(single, '# T\n\n## S\n\none line\n', 'the last line of the file loses its trailing spaces (the whole file is trimmed)');

const txt = toText(doc([{ t: 'pre', text: 'a_b\n- item\n1. one' }, { t: 'p', text: 'after' }]));
eq(txt, 'T\n\nS\n=\n\na_b\n- item\n1. one\n\nafter\n', 'plain text keeps the pre lines exactly as written, with no escaping');

const empty = toMarkdown(doc([{ t: 'pre', text: '' }]));
eq(empty.includes('undefined') || empty.includes('null'), false, 'an empty pre block does not print "undefined" or "null"');

console.log(`\n${pass} checks passed`);
