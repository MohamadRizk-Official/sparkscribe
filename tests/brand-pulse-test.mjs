// sparkPulse (src/lib/brand.js): replays the logo's one-off pulse by toggling the "is-sparking" class, and clears it when
// the last bar's light animation ends. `document` is a small stand-in; the CSS itself is not tested.
//   node tests/brand-pulse-test.mjs
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const listeners = {};
globalThis.document = { addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); } };
const { sparkPulse } = await import(new URL('../src/lib/brand.js', import.meta.url).href);

const mark = () => {
  const classes = new Set(); const log = [];
  return {
    log, classes,
    classList: { add: (c) => { classes.add(c); log.push('add'); }, remove: (c) => { classes.delete(c); log.push('remove'); } },
    getBoundingClientRect() { log.push('layout'); return {}; },
    closest(sel) { return sel === '.spark-mark' ? this : null; },
  };
};
const root = (...marks) => ({ querySelectorAll: (sel) => (sel === '.spark-mark' ? marks : []) });

// ---- sparkPulse
const a = mark(), b = mark();
sparkPulse(root(a, b));
ok(a.classes.has('is-sparking') && b.classes.has('is-sparking'), 'every logo mark in the root starts sparking');
ok(a.log.join() === 'remove,layout,add', 'the class is removed, layout is forced, then it is added again (so the animation restarts)');
a.classes.add('is-sparking');
sparkPulse(root(a));
ok(a.classes.has('is-sparking') && a.log.slice(-3).join() === 'remove,layout,add', 'a mark that is already sparking is restarted, not left alone');
sparkPulse(root());
ok(true, 'a root with no marks is fine');
let threw = false; try { sparkPulse({ querySelectorAll: () => [] }); } catch { threw = true; }
ok(!threw, 'a page without the logo does nothing');

// ---- the animationend listener
ok(listeners.animationend?.length === 1, 'one animationend listener is registered when the module loads');
const end = listeners.animationend[0];
const m = mark(); m.classes.add('is-sparking');
end({ animationName: 'sp-light-o', target: m });
ok(!m.classes.has('is-sparking'), 'the outer bars\' light ending (sp-light-o) clears the class');
m.classes.add('is-sparking');
end({ animationName: 'sp-bolt', target: m });
ok(m.classes.has('is-sparking'), 'other animations ending leave it running');
end({ animationName: 'sp-light-o', target: {} });
end({ animationName: 'sp-light-o', target: { closest: () => null } });
ok(true, 'an animation on something that is not inside a logo is ignored');

console.log(`\n${pass} checks passed`);
