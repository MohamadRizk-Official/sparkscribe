// The brand mark builder (src/lib/brand-markup.js): markSvg adds the gradient definitions only when asked, keeps the five bars with the bolt in the middle, and BRAND_HTML / MARK_HTML / LEGAL_HTML are built from it.
import assert from 'node:assert/strict';
const B = await import(new URL('../src/lib/brand-markup.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const count = (s, re) => (s.match(re) || []).length;

const plain = B.markSvg();
ok(plain.startsWith('<svg class="spark-mark"') && plain.endsWith('</svg>'), 'the mark is one svg element with the spark-mark class');
ok(!plain.includes('<defs>'), 'the gradient definitions are left out by default, so a page carries them once');
ok(B.markSvg({ defs: true }).includes('<defs>') && B.markSvg({ defs: true }).includes('id="sparkBars"'), 'defs: true adds the gradients');
ok(B.markSvg({ cls: 'big' }).startsWith('<svg class="spark-mark big"'), 'an extra class is added after spark-mark');
ok(plain.includes('aria-hidden="true"') && plain.includes('focusable="false"'), 'the mark is hidden from screen readers');
ok(count(plain, /<rect/g) === 8 && count(plain, /<path/g) === 2, 'there are two layers (base and light), each with four bars and one bolt');
ok(count(plain, /class="sm /g) === 5 && count(plain, /class="sl /g) === 5, 'each layer has five shapes');
ok(plain.indexOf('class="sm c"') > plain.indexOf('class="sm i"') && plain.indexOf('class="sm c"') < plain.lastIndexOf('class="sm i"'), 'the bolt sits between the inner bars, in the middle');

ok(B.MARK_HTML === B.markSvg(), 'MARK_HTML is the plain mark');
ok(B.BRAND_HTML.startsWith('<a class="brand" href="/"') && B.BRAND_HTML.includes('aria-label="SparkScribe home"'), 'the brand link goes to the home page and has a label');
ok(B.BRAND_HTML.includes('id="sparkBars"') && B.BRAND_HTML.includes('brand-mark'), 'the header brand carries the gradients that other copies of the mark reuse');
ok(B.BRAND_HTML.includes('<span class="bn-spark">Spark</span><span class="bn-scribe">Scribe</span>'), 'the wordmark is Spark and Scribe in two spans');
ok(B.BRAND_FONT_LINK.startsWith('<link rel="stylesheet" href="https://fonts.googleapis.com/'), 'the font link is a stylesheet from Google Fonts');
ok(['/pricing', '/help', '/privacy', '/terms'].every((h) => B.LEGAL_HTML.includes(`href="${h}"`)), 'the footer links to pricing, help, privacy and terms');
ok(B.LEGAL_HTML.startsWith('<footer') && B.LEGAL_HTML.endsWith('</footer>'), 'the footer is one footer element');

console.log(`\n${pass} checks passed`);
