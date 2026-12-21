// The plain-text and Markdown builders (src/insights/export.js toText, toMarkdown) for the block kinds the other export tests do not
// reach: "pre" and "meta" blocks, a list item that starts with "#", a paragraph that looks like a numbered list, and an empty section.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const { toText, toMarkdown } = await import(new URL('../src/insights/export.js', import.meta.url).href);

const doc = { title: 'T_1', meta: ['a*b'], sections: [
  { heading: 'Sec', blocks: [
    { t: 'quote', text: 'q <x>', time: 5 },
    { t: 'meta', text: 'm' },
    { t: 'pre', text: 'l1\n- l2' },
    { t: 'p', text: '1. not a list' },
    { t: 'li', text: '# x', time: 61 },
  ] },
  { heading: 'Nothing here', blocks: [] },
] };
const text = toText(doc);
const md = toMarkdown(doc);

// ---- plain text: nothing is escaped
ok(text.startsWith('T_1\na*b\n'), 'text: the title and notes are written as they are, with no escaping');
ok(text.includes('q <x> [0:05]'), 'text: a quote is a plain paragraph with its time in square brackets');
ok(text.includes('\n\nm\n\n'), 'text: a meta line is a paragraph of its own');
ok(text.includes('l1\n- l2'), 'text: a preformatted block keeps its own lines');
ok(text.includes('- # x [1:01]'), 'text: a list item gets "- " in front and its time after');
ok(text.includes('NOTHING HERE\n============'), 'text: an empty section still shows its heading, underlined');
ok(!/\n{3,}/.test(text) && text.endsWith('\n') && !text.endsWith('\n\n'), 'text: no run of blank lines, and exactly one newline at the end');

// ---- Markdown: only what would turn into formatting is escaped
ok(md.startsWith('# T\\_1\n\n*a\\*b*  \n'), 'markdown: an underscore in the title and a star in a note are escaped, notes are italic with a line break');
ok(md.includes('> q \\<x\\> *(0:05)*'), 'markdown: a quote starts with ">", its angle brackets are escaped and its time is italic');
ok(md.includes('\n*m*\n'), 'markdown: a meta line is italic');
ok(md.includes('l1  \n\\- l2  \n'), 'markdown: each preformatted line ends with a hard break, and a leading "- " is escaped');
ok(md.includes('\n\\1. not a list\n'), 'markdown: a paragraph that begins "1. " is escaped so it does not become a list');
ok(md.includes('- \\# x *(1:01)*'), 'markdown: a list item that starts with "#" is escaped');
ok(md.includes('## Nothing here\n'), 'markdown: an empty section still has its heading');
ok(md.endsWith('\n') && !md.endsWith('\n\n'), 'markdown: ends with one newline');

console.log(`${pass} checks passed`);
