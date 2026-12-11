// The playback speed menu (src/electric/speed-menu.js): the button shows the current speed, opens a menu of speeds,
// picking one applies it and closes the menu, keys move/close. document and the button/audio are small stand-ins.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const docListeners = new Map();
const body = { children: [], appendChild(el) { el.parent = body; body.children.push(el); } };
let active = null;
const makeItem = (r) => ({ dataset: { r: String(r) }, focus() { active = this; }, closest(sel) { return sel === '[data-r]' ? this : null; } });
const makeMenu = () => {
  const menu = {
    attrs: {}, style: {}, className: '', offsetWidth: 100, offsetHeight: 60, listeners: {}, items: [],
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(t, fn) { this.listeners[t] = fn; },
    contains: () => false,
    remove() { body.children = body.children.filter((c) => c !== this); },
    querySelectorAll() { return this.items; },
    querySelector(sel) { return sel.includes('aria-checked') ? this.items.find((i) => i.checked) || null : this.items[0] || null; },
  };
  Object.defineProperty(menu, 'innerHTML', { set(html) {
    const rs = [...html.matchAll(/data-r="([^"]+)"/g)].map((m) => Number(m[1]));
    const checked = [...html.matchAll(/aria-checked="(true|false)"/g)].map((m) => m[1] === 'true');
    menu.items = rs.map((r, i) => Object.assign(makeItem(r), { checked: checked[i] }));
    menu.html = html;
  } });
  return menu;
};
globalThis.innerWidth = 1000;
globalThis.addEventListener = () => {};
globalThis.document = {
  body,
  createElement: makeMenu,
  addEventListener: (t, fn) => docListeners.set(t, fn),
  removeEventListener: (t, fn) => { if (docListeners.get(t) === fn) docListeners.delete(t); },
  get activeElement() { return active; },
};
const { attachSpeedMenu, SPEED_OPTIONS } = await import('../src/electric/speed-menu.js');

const makeButton = () => ({
  attrs: {}, text: '', title: '', focused: 0, handlers: {},
  setAttribute(k, v) { this.attrs[k] = String(v); },
  set textContent(v) { this.text = v; }, get textContent() { return this.text; },
  addEventListener(t, fn) { this.handlers[t] = fn; },
  focus() { this.focused++; },
  getBoundingClientRect: () => ({ left: 400, bottom: 500, top: 450, width: 40 }),
});
const makeAudio = (rate) => ({ playbackRate: rate, listeners: {}, addEventListener(t, fn) { this.listeners[t] = fn; } });
const click = (b) => b.handlers.click({ stopImmediatePropagation() {} });

ok(SPEED_OPTIONS.join() === '0.75,1,1.25,1.5,1.75,2', 'the offered speeds are 0.75× to 2×');

const btn = makeButton(); const audio = makeAudio(1.5); const changed = [];
attachSpeedMenu(btn, audio, { onChange: (r) => changed.push(r) });
ok(btn.text === '1.5×' && btn.attrs['aria-label'] === 'Playback speed 1.5×. Change speed', 'the button shows the current speed and says so to screen readers');
ok(btn.attrs['aria-haspopup'] === 'menu' && btn.attrs['aria-expanded'] === 'false', 'the button announces a menu that starts closed');

audio.playbackRate = 0; audio.listeners.ratechange();
ok(btn.text === '1×', 'a zero/unknown rate is shown as 1×');
audio.playbackRate = 2; audio.listeners.ratechange();
ok(btn.text === '2×', 'the button follows rate changes made elsewhere');

audio.playbackRate = 1.25;
click(btn);
const menu = body.children[0];
ok(body.children.length === 1 && menu.attrs.role === 'menu' && btn.attrs['aria-expanded'] === 'true', 'a click opens one menu and marks the button expanded');
ok(menu.items.length === 6 && menu.items.filter((i) => i.checked).length === 1 && menu.items.find((i) => i.checked).dataset.r === '1.25', 'exactly the current speed is checked');
ok(menu.html.includes('Normal') && menu.html.split('Normal').length === 2, 'only 1× carries the "Normal" hint');
ok(active === menu.items.find((i) => i.checked), 'focus starts on the checked speed');
ok(docListeners.size === 0, 'the outside-click listener is added after the opening click, not during it');

menu.listeners.keydown({ key: 'ArrowDown', preventDefault() {} });
ok(active.dataset.r === '1.5', 'ArrowDown moves to the next speed');
menu.listeners.keydown({ key: 'ArrowUp', preventDefault() {} });
menu.listeners.keydown({ key: 'ArrowUp', preventDefault() {} });
ok(active.dataset.r === '1', 'ArrowUp moves back');
active = menu.items[0];
menu.listeners.keydown({ key: 'ArrowLeft', preventDefault() {} });
ok(active.dataset.r === '2', 'the arrows wrap around from the first speed to the last');

menu.listeners.click({ target: menu.items[4] });
ok(audio.playbackRate === 1.75 && changed.join() === '1.75', 'picking a speed applies it and reports it');
ok(btn.text === '1.75×' && body.children.length === 0 && btn.attrs['aria-expanded'] === 'false' && btn.focused === 1, 'the menu closes and focus returns to the button');

click(btn);
const menu2 = body.children[0];
menu2.listeners.keydown({ key: 'Escape', preventDefault() {} });
ok(body.children.length === 0 && btn.focused === 2 && changed.length === 1, 'Escape closes without changing the speed');
click(btn); click(btn);
ok(body.children.length === 0, 'clicking the button while the menu is open closes it');
console.log(`\n${pass} checks passed`);
