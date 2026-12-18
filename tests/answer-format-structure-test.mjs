// Ask answer rendering (src/insights/answer-format.js), block structure: heading levels, numbered lists that start above 1, nested bullets under numbered steps, ragged table rows, and where lists end.
import assert from 'node:assert/strict';
const { renderAnswer } = await import(new URL('../src/insights/answer-format.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const html = (t) => renderAnswer(t, { cite: (g) => `<sup>${g.n}</sup>` }).html;

// ---- headings: one or two # are the larger heading, three or more the smaller one; a closing run of # is dropped
ok(html('# Title') === '<h4 class="aa-h">Title</h4>', 'a single # is the main heading');
ok(html('## Title ##') === '<h4 class="aa-h">Title</h4>', 'a closing run of # is dropped');
ok(html('### Part') === '<h5 class="aa-h aa-h-sm">Part</h5>', 'three # is the small heading');
ok(html('###### Deep') === '<h5 class="aa-h aa-h-sm">Deep</h5>', 'six # is still the small heading (there are only two sizes)');
ok(html('####### seven') === '<p>####### seven</p>', 'seven # is not a heading, it stays as text');
ok(html('#nospace') === '<p>#nospace</p>', 'a # with no space after it is plain text');

// ---- ordered lists keep the number they start from
ok(html('1. a\n2. b') === '<ol><li>a</li><li>b</li></ol>', 'a list starting at 1 has no start attribute');
ok(html('3. c\n4. d') === '<ol start="3"><li>c</li><li>d</li></ol>', 'a list starting at 3 keeps start="3"');
ok(html('1) a\n2) b') === '<ol><li>a</li><li>b</li></ol>', '"1)" works like "1."');
ok(html('1234. no') === '<p>1234. no</p>', 'a four-digit number is not a list marker');

// ---- indented lines nest one level under the item before them
ok(html('1. step\n   - detail one\n   - detail two\n2. next') === '<ol><li>step<ul><li>detail one</li><li>detail two</li></ul></li><li>next</li></ol>', 'indented bullets nest under a numbered step');
ok(html('- a\n  1. inner') === '<ul><li>a<ul><li>inner</li></ul></li></ul>', 'an indented number nests under a bullet (as a bullet)');
ok(html('  - first') === '<ul><li>first</li></ul>', 'an indented bullet with nothing before it starts the list');
ok(html('- a\n  - b\n  - c\n- d') === '<ul><li>a<ul><li>b</li><li>c</li></ul></li><li>d</li></ul>', 'nested items return to the outer list');

// ---- lists end at a blank line, a heading or a switch of list type
ok(html('- a\n\n- b') === '<ul><li>a</li></ul><ul><li>b</li></ul>', 'a blank line ends the list');
ok(html('- a\n1. b') === '<ul><li>a</li></ul><ol><li>b</li></ol>', 'a bullet list followed by numbers is two lists');
ok(html('- a\n## H\n- b') === '<ul><li>a</li></ul><h4 class="aa-h">H</h4><ul><li>b</li></ul>', 'a heading ends the list');
ok(html('- a\ntext') === '<ul><li>a</li></ul><p>text</p>', 'a plain line ends the list');
ok(html('• dot\n* star') === '<ul><li>dot</li><li>star</li></ul>', '"•" and "*" are bullets too');

// ---- rules and blank lines produce nothing
ok(html('---') === '' && html('***') === '' && html('___') === '' && html('\n\n') === '', 'rules and blank lines produce no HTML');
ok(html('a\n---\nb') === '<p>a</p><p>b</p>', 'a rule separates paragraphs');

// ---- tables
const head = '<div class="aa-table" role="region" aria-label="Table" tabindex="0"><table>';
ok(html('| A | B |\n|---|---|\n| 1 | 2 |') === `${head}<thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>`, 'a simple table');
ok(html('| A | B |\n|---|---|\n| only |') === `${head}<thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><td>only</td><td></td></tr></tbody></table></div>`, 'a short row is padded with empty cells');
ok(!html('| A | B |\n|---|---|\n| 1 | 2 | 3 |').includes('<td>3</td>'), 'cells beyond the header are dropped');
ok(html('| A |\n|---|') === `${head}<thead><tr><th scope="col">A</th></tr></thead><tbody></tbody></table></div>`, 'a table with no body rows still renders its header');
ok(html('| A | B |\n| 1 | 2 |') === '<p>| A | B |</p><p>| 1 | 2 |</p>', 'a table row with no separator line under it is plain text');
ok(html('| A |\n|---|\n| x |\nafter') === `${head}<thead><tr><th scope="col">A</th></tr></thead><tbody><tr><td>x</td></tr></tbody></table></div><p>after</p>`, 'the table ends at the first line that is not a row');
ok(html('| **A** |\n|---|\n| *b* |').includes('<th scope="col"><strong>A</strong></th>') && html('| **A** |\n|---|\n| *b* |').includes('<td><em>b</em></td>'), 'cells get bold and italic');

// ---- quotes
ok(html('> quoted') === '<blockquote>quoted</blockquote>' && html('>tight') === '<blockquote>tight</blockquote>', 'quotes, with or without a space after >');

console.log(`\n${pass} checks passed`);
