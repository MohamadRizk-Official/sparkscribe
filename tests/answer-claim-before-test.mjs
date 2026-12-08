// claimBefore (src/insights/answer-format.js): the claim a citation marker supports is the last sentence of its block
// before the marker. There is no browser here: a small tree of fake elements stands in for the DOM, with a Range that
// reads the text of everything in the block that comes before the marker, as a real Range does.
import assert from 'node:assert/strict';
import { claimBefore } from '../src/insights/answer-format.js';

let pass = 0;
const eq = (actual, expected, msg) => { assert.equal(actual, expected, msg); pass++; console.log('ok -', msg); };

const el = (tag, children = []) => {
  const n = { tag, children, parentElement: null };
  children.forEach((c) => { c.parentElement = n; });
  n.closest = (sel) => { const tags = sel.split(',').map((s) => s.trim()); for (let x = n; x; x = x.parentElement) if (tags.includes(x.tag)) return x; return null; };
  return n;
};
const text = (data) => ({ text: true, data, parentElement: null });
// the text inside `block` that comes before `marker`, in document order (the marker's own text is not included)
globalThis.document = {
  createRange() {
    let block, stop;
    return {
      setStart(b) { block = b; },
      setEndBefore(m) { stop = m; },
      toString() {
        let out = '', done = false;
        const visit = (n) => { if (done) return; if (n === stop) { done = true; return; } if (n.text) { out += n.data; return; } n.children.forEach(visit); };
        visit(block);
        return out;
      },
    };
  },
};
const marker = () => el('sup', [text('[1]')]);

// the last sentence before the marker, in a paragraph
let m = marker();
el('p', [text('Cells divide. Mitosis has four phases. '), m]);
eq(claimBefore(m), 'Mitosis has four phases.', 'the claim is the last sentence before the marker');

// a single sentence is returned whole, trimmed
m = marker();
el('p', [text('  The nucleus holds the DNA  '), m]);
eq(claimBefore(m), 'The nucleus holds the DNA', 'one sentence is returned whole and trimmed');

// text after the marker is not part of the claim
m = marker();
el('p', [text('First claim. '), m, text(' Second claim.')]);
eq(claimBefore(m), 'First claim.', 'text after the marker is left out');

// a marker nested inside emphasis still belongs to its paragraph, and inline text before it is read
m = marker();
el('p', [text('Water boils at '), el('strong', [text('100 degrees.')]), el('span', [m])]);
eq(claimBefore(m), 'Water boils at 100 degrees.', 'inline markup before the marker is read as text');

// question and exclamation marks end a sentence too
m = marker();
el('li', [text('Is it true? Yes! It is proven. '), m]);
eq(claimBefore(m), 'It is proven.', 'the closest block can be a list item and ? ! . all end a sentence');

// a block with the marker first has no claim
m = marker();
el('p', [m, text('Later text.')]);
eq(claimBefore(m), '', 'a marker at the very start of its block supports no text');

// outside any block element, the direct parent is used
m = marker();
el('div', [text('Loose text without a paragraph. '), m]);
eq(claimBefore(m), 'Loose text without a paragraph.', 'with no block ancestor the direct parent is used');

// a marker with no parent at all gives an empty claim instead of throwing
const lone = marker(); lone.parentElement = null; lone.closest = () => null;
eq(claimBefore(lone), '', 'a marker with no parent gives an empty claim');

// the nearest block wins when blocks are nested
m = marker();
const inner = el('p', [text('Inner claim. '), m]);
el('blockquote', [text('Quoted intro. '), inner]);
eq(claimBefore(m), 'Inner claim.', 'the nearest enclosing block is the one that is read');

console.log(`\n${pass} checks passed`);
