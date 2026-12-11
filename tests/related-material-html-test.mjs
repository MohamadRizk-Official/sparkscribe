// The "Add related material" row (src/lib/related-material.js): the markup for both modes, and that every button in a
// root opens its "coming soon" Details panel (and nothing is uploaded). document is a small stand-in.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

globalThis.document = { body: { appendChild() {} }, createElement: () => ({ style: {}, setAttribute() {}, contains: () => false, remove() {} }), addEventListener() {}, removeEventListener() {} };
globalThis.addEventListener = () => {};
const { relatedMaterialHtml, bindRelatedMaterial } = await import('../src/lib/related-material.js');

const processing = relatedMaterialHtml('processing');
const result = relatedMaterialHtml('result');
ok(processing.includes('Add slides or PDF') && !processing.includes('Add related material'), 'while processing the button says "Add slides or PDF"');
ok(result.includes('Add related material') && !result.includes('Add slides or PDF'), 'on a finished recording it says "Add related material"');
ok(relatedMaterialHtml('anything else').includes('Add related material'), 'any mode other than "processing" uses the finished wording');
for (const html of [processing, result]) {
  ok(html.includes('data-related') && html.includes('aria-haspopup="dialog"') && html.includes('aria-expanded="false"'), 'the row is marked, and the button starts collapsed with a popup hint');
  ok(html.includes('PowerPoint · PDF · optional') && html.includes('Coming soon'), 'it says what is accepted and that it is not live yet');
  ok(!/<input|type="file"/i.test(html), 'there is no file input: nothing can be picked or uploaded yet');
}

ok(bindRelatedMaterial(null) === undefined, 'a missing root is ignored');
let selectorUsed = '';
const buttons = [0, 1].map(() => ({ listeners: [], addEventListener(t, fn) { this.listeners.push([t, fn]); } }));
bindRelatedMaterial({ querySelectorAll(sel) { selectorUsed = sel; return buttons; } });
ok(selectorUsed === '[data-related] .related-add', 'only add-buttons inside a related row are bound');
ok(buttons.every((b) => b.listeners.length === 1 && b.listeners[0][0] === 'click'), 'each button gets one click handler');
console.log(`\n${pass} checks passed`);
