// toPdf (src/insights/export.js) with no font loader passed, the way the page calls it: the Noto Sans subset is fetched from /fonts on the
// site itself, only for a document that needs it, and only once per weight. A server that does not have the file (404) or cannot be reached
// leaves the export working with "?" and a count of what was replaced. `fetch` is a stand-in that serves the files from public/fonts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { toPdf } = await import(new URL('../src/insights/export.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const fontDir = new URL('../public/fonts/', import.meta.url);
const asked = [];
let mode = 'serve';
globalThis.fetch = async (url) => {
  asked.push(String(url));
  if (mode === 'offline') throw new TypeError('Failed to fetch');
  if (mode === '404') return new Response('not found', { status: 404 });
  const name = String(url).replace('/fonts/', '');
  const bytes = readFileSync(new URL(name, fontDir));
  return new Response(bytes, { status: 200, headers: { 'content-type': 'font/ttf' } });
};
const doc = (title, text) => ({ title, meta: ['Exported test'], sections: [{ heading: 'Transcript', blocks: [{ t: 'p', text }] }] });
const make = async (d) => { const info = {}; const blob = await toPdf(d, info); return { info, size: blob.size, text: Buffer.from(await blob.arrayBuffer()).toString('latin1') }; };

let r = await make(doc('Weekly sync', 'Sam: launch on Monday.'));
ok(asked.length === 0 && !r.info.unicode && r.info.replaced === 0, 'an English document asks for no font at all');

asked.length = 0;
r = await make(doc('Spotkanie', 'Łukasz: dziękuję'));
ok(asked.slice().sort().join() === '/fonts/NotoSans-Bold.ttf,/fonts/NotoSans-Regular.ttf', 'a document with a Polish name asks the site itself for both weights, Regular and Bold');
ok(r.info.unicode && r.info.replaced === 0 && /NotoSans/.test(r.text) && /FontFile2/.test(r.text), 'with the files served, the PDF embeds Noto Sans and loses nothing');
ok(r.size > 40000, 'and it is larger than the built-in-font PDF (the subset is embedded)');

asked.length = 0; mode = '404';
r = await make(doc('Łódź', 'Łukasz'));
ok(asked.length >= 1 && !r.info.unicode && r.info.replaced === 3 && !/NotoSans/.test(r.text), 'a 404 for the font is not fatal: the export falls back to "?" and counts the 3 characters it replaced');
ok(r.size < 20000, 'the fallback PDF is the small one');

mode = 'offline';
r = await make(doc('Αθηνά', 'ευχαριστώ'));
ok(!r.info.unicode && r.info.replaced > 0, 'with no network the export still finishes, and says how many characters were replaced');

mode = 'serve'; asked.length = 0;
r = await make(doc('Mixed', 'Li Wei 李伟'));
ok(r.info.unicode && r.info.replaced === 2, 'a script the subset does not cover (Chinese) is counted even when the font loads');
r = await make(doc('Again', 'Zoë'));
ok(asked.length === 2 && r.info.unicode === false, 'characters inside Windows-1252 (ë) never need the embedded font (the earlier Chinese document did, this one does not)');

console.log(`\n${pass} checks passed`);
