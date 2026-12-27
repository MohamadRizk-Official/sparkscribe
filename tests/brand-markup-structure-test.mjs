// Brand markup (src/lib/brand-markup.js): the mark's structure, the gradient defs rule and the header HTML.
// brand-markup.js is plain strings, so it loads in Node without a DOM.
import assert from 'node:assert/strict';
import { markSvg, BRAND_HTML, MARK_HTML, BRAND_FONT_LINK } from '../src/lib/brand-markup.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const count = (s, re) => (s.match(re) || []).length;

ok(count(MARK_HTML, /<rect /g) === 8 && count(MARK_HTML, /<path /g) === 2, 'the mark is four bars and a bolt, drawn twice (base and light)');
ok(count(MARK_HTML, /class="sm /g) === 5 && count(MARK_HTML, /class="sl /g) === 5, 'five base shapes and five light shapes');
ok(!MARK_HTML.includes('<defs>'), 'the plain mark carries no gradient defs (the header owns them)');
ok(markSvg({ defs: true }).includes('id="sparkBars"') && markSvg({ defs: true }).includes('id="sparkBolt"'), 'defs: true adds both gradients');
ok(count(markSvg({ defs: true }), /<defs>/g) === 1, 'defs appear once per mark');
ok(markSvg({ cls: 'big' }).startsWith('<svg class="spark-mark big"'), 'an extra class is added after spark-mark');
ok(markSvg().startsWith('<svg class="spark-mark"'), 'no extra class leaves a clean class attribute');
ok(MARK_HTML.includes('aria-hidden="true"') && MARK_HTML.includes('focusable="false"'), 'the mark is hidden from assistive technology');
ok(MARK_HTML.includes('viewBox="0 0 40 40"'), 'the mark is drawn on a 40 by 40 grid');
ok(BRAND_HTML.includes('href="/"') && BRAND_HTML.includes('aria-label="SparkScribe home"'), 'the header brand links home with a label');
ok(count(BRAND_HTML, /id="sparkBars"/g) === 1, 'the header brand carries the gradient defs exactly once');
ok(BRAND_HTML.includes('<span class="bn-spark">Spark</span><span class="bn-scribe">Scribe</span>'), 'the wordmark is Spark and Scribe in two spans');
ok(BRAND_FONT_LINK.includes('family=Sora') && BRAND_FONT_LINK.startsWith('<link rel="stylesheet"'), 'the font link loads Sora');

console.log(`\n${pass} checks passed`);
