// What the Word export (src/insights/export.js toDocx) puts in the document: the title, notes, every block kind, the
// time stamps, and text with characters that XML treats specially. The .docx is a zip; its word/document.xml is read back.
import assert from 'node:assert/strict';
import JSZip from 'jszip';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const { toDocx } = await import(new URL('../src/insights/export.js', import.meta.url).href);

const doc = {
  title: 'Biology Lecture 8',
  meta: ['Exported from SparkScribe', '12 minutes'],
  sections: [
    { heading: 'Summary', blocks: [
      { t: 'p', text: 'Cells are the unit of life.', time: 75 },
      { t: 'h', text: 'Key terms' },
      { t: 'li', text: 'Mitochondria make energy', time: 3600 },
      { t: 'quote', text: 'Structure follows function' },
      { t: 'meta', text: 'Generated from the transcript' },
      { t: 'pre', text: 'line one\nline two' },
      { t: 'p', text: 'R&D <b> "quoted" it\'s' },
    ] },
    { heading: 'Empty section', blocks: [] },
  ],
};
const xml = await (await JSZip.loadAsync(await (await toDocx(doc)).arrayBuffer())).file('word/document.xml').async('string');
const textOf = (s) => [...s.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('|');
const text = textOf(xml);

ok(/<w:pStyle w:val="Title"/.test(xml) && text.startsWith('Biology Lecture 8'), 'the title comes first, in the Title style');
ok(text.includes('Exported from SparkScribe|12 minutes'), 'every note line is written after the title');
ok(/Heading1/.test(xml) && text.includes('Summary') && text.includes('Empty section'), 'each section heading is a level-1 heading, even for an empty section');
ok(/Heading2/.test(xml) && text.includes('Key terms'), 'a "h" block is a level-2 heading');
ok(/<w:numPr>/.test(xml) && text.includes('Mitochondria make energy'), 'a list block is a bullet');
ok(text.includes('[1:15]') && text.includes('[1:00:00]'), 'time stamps follow their blocks as [m:ss] (or [h:mm:ss])');
ok(/<w:i\/>/.test(xml) && text.includes('Structure follows function'), 'a quote is italic');
ok(text.includes('line one|line two') || (text.includes('line one') && text.includes('line two')), 'a preformatted block is written line by line');
ok(text.includes('R&amp;D &lt;b&gt;') , 'characters XML reserves are escaped, so the file still opens');
ok(!/<w:t[^>]*>undefined|null</.test(xml), 'no "undefined" or "null" leaks into the document');

const bare = await (await JSZip.loadAsync(await (await toDocx({ title: 'Only a title', meta: [], sections: [] })).arrayBuffer())).file('word/document.xml').async('string');
ok(textOf(bare) === 'Only a title', 'a document with no notes and no sections is just its title');

console.log(`${pass} checks passed`);
