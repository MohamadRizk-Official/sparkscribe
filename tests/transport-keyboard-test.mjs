// Keyboard shortcuts of the saved-recording transport (src/electric/transport.js): space plays/pauses, arrows jump
// five seconds, M mutes; none of it fires while typing, in a dialog, with a modifier key, or while the player is hidden.
import assert from 'node:assert/strict';
let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
class Target {
  constructor() { this.l = {}; }
  addEventListener(t, f) { (this.l[t] ||= []).push(f); }
  fire(t, e = {}) { for (const f of this.l[t] || []) f({ target: this, preventDefault() { e.prevented = true; }, ...e }); }
}
class El extends Target {
  constructor() { super(); this.cls = new Set(); this.clicks = 0; this.value = ''; this.textContent = ''; this.innerHTML = ''; }
  get classList() { return { toggle: (c, on) => (on ? this.cls.add(c) : this.cls.delete(c)), contains: (c) => this.cls.has(c) }; }
  get style() { return { setProperty() {} }; }
  setAttribute() {}
  click() { this.clicks++; this.fire('click'); }
  closest() { return null; }
}
const roles = {}; const root = new El();
for (const r of ['play', 'seek', 'time', 'mute', 'vol', 'back', 'fwd']) roles[r] = new El();
root.querySelector = (sel) => roles[/data-pb="(\w+)"/.exec(sel)[1]] || null;
let dialogOpen = false;
const doc = new Target(); doc.activeElement = null;
doc.querySelector = (sel) => (sel === 'dialog[open]' && dialogOpen ? {} : null);
globalThis.document = doc;
const { mountTransport } = await import(new URL('../src/electric/transport.js', import.meta.url).href);
const audio = new Target();
Object.assign(audio, { duration: 100, currentTime: 50, paused: true, muted: false, volume: 1 });
audio.play = () => { audio.paused = false; return Promise.resolve(); };
audio.pause = () => { audio.paused = true; };
mountTransport(root, audio);
const press = (k, extra = {}) => { const e = { key: k, ...extra }; e.target ||= new El(); let prevented = false; for (const f of doc.l.keydown) f({ ...e, preventDefault() { prevented = true; } }); return prevented; };

ok(press(' ') === true && roles.play.clicks === 1, 'space presses Play and stops the page scrolling');
ok(press('ArrowRight') === true && audio.currentTime === 55, 'right arrow jumps five seconds on');
ok(press('ArrowLeft') === true && audio.currentTime === 50, 'left arrow jumps five seconds back');
ok(press('m') === true && roles.mute.clicks === 1, 'M presses Mute');
ok(press('M') === true && roles.mute.clicks === 2, 'a capital M works too');
ok(press('x') === false, 'other keys are left alone');

const typing = new El(); typing.closest = () => ({});
const before = roles.play.clicks;
ok(press(' ', { target: typing }) === false && roles.play.clicks === before, 'nothing happens while typing in a field or using a button');
ok(press(' ', { ctrlKey: true }) === false && press(' ', { metaKey: true }) === false && press(' ', { altKey: true }) === false, 'shortcuts with Ctrl, Cmd or Alt are not taken');
dialogOpen = true;
ok(press(' ') === false && roles.play.clicks === before, 'an open dialog keeps the keys to itself');
dialogOpen = false;
root.cls.add('hidden');
ok(press(' ') === false && roles.play.clicks === before, 'a hidden player ignores the keys');
root.cls.delete('hidden');
ok(press(' ') === true && roles.play.clicks === before + 1, 'and works again once shown');
console.log(`\n${pass} checks passed`);
