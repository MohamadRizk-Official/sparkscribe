// What the PDF export (src/insights/export.js toPdf) writes, with the built-in fonts: the text of each block kind in order,
// time stamps after their blocks, the plain stand-ins for a few symbols, blank lines kept, and a long document moving on to more pages.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const { toPdf } = await import(new URL('../src/insights/export.js', import.meta.url).href);

const make = async (doc) => {
  const info = {};
  const raw = Buffer.from(await (await toPdf(doc, info)).arrayBuffer()).toString('latin1');
  return { info, raw, pages: (raw.match(/\/Type \/Page\b/g) || []).length, lines: [...raw.matchAll(/\(((?:[^()\\]|\\.)*)\) Tj/g)].map((m) => m[1]) };
};

const small = await make({ title: 'Weekly sync', meta: ['Exported test'], sections: [
  { heading: 'Notes', blocks: [
    { t: 'li', text: 'item one', time: 75 },
    { t: 'pre', text: 'first\n\nthird' },
    { t: 'p', text: 'path A → B, about ≈ 5' },
  ] },
] });
ok(small.pages === 1, 'a short document is one page');
ok(small.lines.slice(0, 3).join('|') === 'Weekly sync|Exported test|Notes', 'the title, then the notes, then the section heading');
ok(small.lines.includes('\x95  item one [1:15]'), 'a list item starts with a bullet and ends with its [m:ss] time');
ok(small.lines.join('|').includes('first|' + ' ' + '|third'), 'a preformatted block keeps its blank line as a line of its own');
ok(small.lines.includes('path A -> B, about ~ 5'), 'arrows and ≈ become plain "->" and "~" instead of "?"');
ok(small.info.unicode === false && small.info.replaced === 0, 'nothing needed an embedded font and nothing was replaced');

const paragraph = (i) => ({ t: 'p', text: `Paragraph ${i} ${'word '.repeat(60)}` });
const big = await make({ title: 'Long one', meta: [], sections: [{ heading: 'Transcript', blocks: Array.from({ length: 120 }, (_, i) => paragraph(i)) }] });
ok(big.pages > 5, 'a long transcript runs over many pages');
const first = big.lines.findIndex((l) => l.startsWith('Paragraph 0 '));
const last = big.lines.findIndex((l) => l.startsWith('Paragraph 119 '));
ok(first > 0 && last > first, 'paragraphs stay in order from the first page to the last');

const two = await make({ title: 'Two sections', meta: [], sections: [{ heading: 'One', blocks: [{ t: 'p', text: 'a' }] }, { heading: 'Two', blocks: [] }] });
ok(two.lines.join('|') === 'Two sections|One|a|Two', 'a section with no blocks still shows its heading');

console.log(`${pass} checks passed`);
