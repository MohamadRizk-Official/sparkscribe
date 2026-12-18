// Page chrome (src/electric/chrome.js): the sticky header gets "is-scrolled" after the page scrolls past 8px (set up once per header), and the nav indicator sits under the current page's link, glides to a hovered or focused link, returns on leave, and hides in a stacked (column) nav. window, document and the elements are small stand-ins.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// ---- stand-in page
const winListeners = {};
globalThis.addEventListener = (t, fn) => { (winListeners[t] ||= []).push(fn); };
let frame = null;
globalThis.requestAnimationFrame = (fn) => { frame = fn; return 1; };   // a frame runs when the test says so
const nextFrame = () => { const f = frame; frame = null; f?.(); };
globalThis.scrollY = 0;
let topbar = null;
let fontsReady = null;
globalThis.document = {
  querySelector: (sel) => (sel === '.topbar' ? topbar : null),
  createElement: () => ({ style: {}, attrs: {}, className: '', setAttribute(k, v) { this.attrs[k] = v; } }),
  get activeElement() { return null; },
  fonts: { ready: { then: (fn) => { fontsReady = fn; } } },
};
const { mountHeaderState, mountNavIndicator } = await import('../src/electric/chrome.js');

// ---- the header
topbar = { dataset: {}, classes: new Set(), classList: { toggle(c, on) { on ? topbar.classes.add(c) : topbar.classes.delete(c); } } };
mountHeaderState();
ok(topbar.dataset.eState === '1', 'the header is marked as set up');
ok(!topbar.classes.has('is-scrolled'), 'at the top of the page the header is not scrolled');
const onScroll = winListeners.scroll?.[0];
ok(typeof onScroll === 'function', 'a scroll listener is added');
scrollY = 8; onScroll(); nextFrame();
ok(!topbar.classes.has('is-scrolled'), 'exactly 8px down is still the resting header');
scrollY = 9; onScroll(); onScroll(); nextFrame();
ok(topbar.classes.has('is-scrolled'), 'past 8px the header is scrolled');
scrollY = 0; onScroll(); nextFrame();
ok(!topbar.classes.has('is-scrolled'), 'back at the top it returns to the resting header');
mountHeaderState();
ok(winListeners.scroll.length === 1, 'mounting again does not add a second listener');
topbar = null;
mountHeaderState();
ok(winListeners.scroll.length === 1, 'a page with no header does nothing');

// ---- the nav indicator
let column = false, hovering = false;
const rect = (left, width) => ({ left, width });
const makeLink = (left, width, current) => {
  const a = { handlers: {}, rect: rect(left, width), addEventListener(t, fn) { a.handlers[t] = fn; }, getBoundingClientRect: () => a.rect, matches: (s) => s === '[aria-current="page"]' && current };
  return a;
};
const home = makeLink(100, 80, false), study = makeLink(200, 104, true), pricing = makeLink(320, 20, false);
const links = {
  handlers: {}, children: [], bar: null,
  querySelector(sel) { if (sel === '.nav-indicator') return this.bar; if (sel === '.nav-link[aria-current="page"]') return study; return null; },
  querySelectorAll: () => [home, study, pricing],
  appendChild(el) { this.bar = el; },
  addEventListener(t, fn) { this.handlers[t] = fn; },
  getBoundingClientRect: () => rect(90, 400),
  contains: () => false,
  matches: (sel) => hovering && /hover/.test(sel),
};
globalThis.getComputedStyle = () => ({ flexDirection: column ? 'column' : 'row' });
mountNavIndicator({ querySelector: (sel) => (sel === '.nav-links' ? links : null) });
let bar = links.bar;
ok(bar && bar.className === 'nav-indicator' && bar.attrs['aria-hidden'] === 'true', 'one decorative indicator is added to the links');
ok(bar.style.width === '80px', 'it is as wide as the link minus 24px of padding (104 - 24)');
ok(bar.style.transform === 'translateX(122px)', 'it starts under the current page: link left - nav left + 12 (200 - 90 + 12)');
ok(bar.style.opacity === '1', 'under the current page it is visible');
ok(bar.style.transition === '', 'the instant first placement leaves the transition as it was');

hovering = true;
home.handlers.pointerenter();
ok(bar.style.transform === 'translateX(22px)' && bar.style.opacity === '1', 'pointing at another link glides the indicator to it');
ok(bar.style.width === '56px', 'its width follows that link (80 - 24)');
pricing.handlers.focus();
ok(bar.style.width === '16px', 'a narrow link never makes it thinner than 16px (20 - 24 is below the floor)');
hovering = false;
links.handlers.pointerleave();
ok(bar.style.transform === 'translateX(122px)', 'leaving the nav returns it to the current page');
hovering = false;
home.handlers.pointerenter();
ok(bar.style.opacity === '.0', 'a link that is neither current nor under the pointer or focus does not light the indicator');

column = true;
home.handlers.pointerenter();
ok(bar.style.opacity === '0', 'in a stacked (column) nav the indicator is hidden');
column = false;
winListeners.resize[0]();
ok(bar.style.transform === 'translateX(122px)' && bar.style.opacity === '1', 'on resize it is placed again under the current page');
fontsReady();
ok(bar.style.transform === 'translateX(122px)', 'once the fonts have loaded the link widths are re-measured and the indicator placed again');

// ---- no .nav-links, no indicator
const before = Object.keys(winListeners).length;
mountNavIndicator({ querySelector: () => null });
ok(Object.keys(winListeners).length === before, 'a nav with no link list is left alone');

console.log(`\n${pass} checks passed`);
