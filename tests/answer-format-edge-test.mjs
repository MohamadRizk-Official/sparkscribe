// extractCitations and renderAnswer (src/insights/answer-format.js): numbering, validity, escaping, the Markdown subset.
import assert from 'node:assert/strict';
import { extractCitations, renderAnswer } from '../src/insights/answer-format.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };
const has = (s, part, msg) => { assert.ok(String(s).includes(part), `${msg}: ${s}`); pass++; console.log('ok -', msg); };
const lacks = (s, part, msg) => { assert.ok(!String(s).includes(part), `${msg}: ${s}`); pass++; console.log('ok -', msg); };

const r = extractCitations('A [3][1] and [1, 3] and [9].', (id) => id < 5);
same(r.groups, [{ n: 1, ids: [1, 3] }], 'one cluster is one numbered group with sorted ids');
has(r.text, '\u00011\u0002', 'the cluster is replaced by a marker');
lacks(r.text, '[9]', 'an invalid id is removed');
same(extractCitations('Friday [99].', (id) => id < 5), { text: 'Friday.', groups: [] }, 'a removed citation leaves no space before the full stop');
same(extractCitations('x [2] y [5] z [2]').groups.map((g) => g.n), [1, 2], 'the same set cited twice shares one number');
same(extractCitations('', undefined), { text: '', groups: [] }, 'empty text is safe');
same(extractCitations(null).groups, [], 'null text is safe');

const cite = (g) => `<a>${g.n}</a>`;
const h1 = renderAnswer('**Bold** <b>x</b> [1]', { cite }).html;
has(h1, '<strong>Bold</strong>', 'bold renders');
has(h1, '&lt;b&gt;x&lt;/b&gt;', 'raw HTML is escaped');
has(h1, '<a>1</a>', 'a citation is handed to the cite callback');
same(renderAnswer('- a\n- b\n\n1. one\n2. two').html, '<ul><li>a</li><li>b</li></ul><ol><li>one</li><li>two</li></ol>', 'bullet and numbered lists render');
const h2 = renderAnswer('# Head\n> quote\n[t](http://x.example)').html;
has(h2, '<blockquote>quote</blockquote>', 'a quote renders');
lacks(h2, 'href', 'links keep only their text');
lacks(h2, 'http://x.example', 'the link address is dropped');
same(renderAnswer('').html, '', 'empty text renders as nothing');
lacks(renderAnswer('see [1]').html, '[1]', 'with no cite callback a citation is removed');
lacks(renderAnswer('<img src=x onerror=alert(1)>').html, '<img', 'an injected tag is not produced');

console.log(`\n${pass} checks passed`);
