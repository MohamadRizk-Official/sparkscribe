// The logo pulse (src/lib/brand.js): sparkPulse restarts the "is-sparking" class on every mark, and the last step of the
// animation (the outer bars' light, "sp-light-o") removes it again. document is a small stand-in.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const listeners = {};
const mark = () => {
  const set = new Set(); const log = [];
  return { log, classList: { add: (c) => { set.add(c); log.push('+' + c); }, remove: (c) => { set.delete(c); log.push('-' + c); }, has: (c) => set.has(c) }, getBoundingClientRect() { log.push('reflow'); return {}; }, closest(sel) { return sel === '.spark-mark' ? this : null; } };
};
globalThis.document = { addEventListener: (t, fn) => { listeners[t] = fn; }, querySelectorAll: () => [] };
const { sparkPulse } = await import('../src/lib/brand.js');

ok(typeof listeners.animationend === 'function', 'importing the module listens for animationend once');

const a = mark(), b = mark();
let selector = '';
sparkPulse({ querySelectorAll(sel) { selector = sel; return [a, b]; } });
ok(selector === '.spark-mark', 'every .spark-mark in the root is pulsed');
ok(a.log.join() === '-is-sparking,reflow,+is-sparking' && b.log.join() === '-is-sparking,reflow,+is-sparking', 'the class is removed, layout is forced, then it is added again so the animation restarts');
ok(a.classList.has('is-sparking') && b.classList.has('is-sparking'), 'both marks end up sparking');

listeners.animationend({ animationName: 'sp-light-o', target: a });
ok(!a.classList.has('is-sparking') && b.classList.has('is-sparking'), 'the outer bars finishing clears only that mark');
listeners.animationend({ animationName: 'sp-bolt', target: b });
ok(b.classList.has('is-sparking'), 'an earlier step of the animation leaves the pulse running');
listeners.animationend({ animationName: 'sp-light-o', target: { /* not inside a mark */ } });
ok(true, 'an animation end outside any mark is ignored without error');

sparkPulse({ querySelectorAll: () => [a] });
ok(a.classList.has('is-sparking'), 'a mark can be pulsed again after it finished');
console.log(`\n${pass} checks passed`);
