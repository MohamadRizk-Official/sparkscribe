// The saved-recording audio transport (src/electric/transport.js: mountTransport). Markup and audio are small
// stand-ins: elements that record attributes, classes and listeners, and an audio object that fires events.
import assert from 'node:assert/strict';
let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

class Target {
  constructor() { this.l = {}; }
  addEventListener(t, f) { (this.l[t] ||= []).push(f); }
  fire(t, e = {}) { for (const f of this.l[t] || []) f({ target: this, preventDefault() {}, stopImmediatePropagation() {}, ...e }); }
}
class El extends Target {
  constructor() { super(); this.attrs = {}; this.cls = new Set(); this.vars = {}; this.value = ''; this.textContent = ''; this.innerHTML = ''; this.title = ''; this.clicks = 0; }
  get classList() { return { toggle: (c, on) => (on ? this.cls.add(c) : this.cls.delete(c)), contains: (c) => this.cls.has(c) }; }
  get style() { return { setProperty: (k, v) => { this.vars[k] = v; } }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  click() { this.clicks++; this.fire('click'); }
  closest() { return null; }
}
const roles = {};
const root = new El();
for (const r of ['play', 'seek', 'time', 'mute', 'vol', 'back', 'fwd']) roles[r] = new El();
root.querySelector = (sel) => roles[/data-pb="(\w+)"/.exec(sel)[1]] || null;
const doc = new Target();
doc.activeElement = null;
doc.querySelector = () => null;
globalThis.document = doc;

const { mountTransport } = await import(new URL('../src/electric/transport.js', import.meta.url).href);

function makeAudio(over = {}) {
  const a = new Target();
  Object.assign(a, { duration: 100, currentTime: 0, paused: true, muted: false, volume: 1, played: 0, paused_: 0 }, over);
  a.play = () => { a.played++; a.paused = false; return Promise.resolve(); };
  a.pause = () => { a.paused_++; a.paused = true; };
  return a;
}
let audio = makeAudio();
const api = mountTransport(root, audio);

ok(roles.time.textContent === '0:00 / 1:40', 'the time reads current / total as m:ss');
ok(roles.play.attrs['aria-label'] === 'Play' && !root.cls.has('is-playing'), 'it starts paused with a Play button');
ok(roles.seek.attrs['aria-valuetext'] === '0:00 of 1:40', 'the seek bar has a spoken value');

audio.currentTime = 25; audio.fire('timeupdate');
ok(roles.time.textContent === '0:25 / 1:40' && roles.seek.value === '250' && roles.seek.vars['--fill'] === '25%', 'time updates move the seek bar (a thousand steps) and its fill');

roles.play.click();
ok(audio.played === 1, 'Play starts the audio');
audio.fire('play');
ok(root.cls.has('is-playing') && roles.play.attrs['aria-label'] === 'Pause' && roles.play.title === 'Pause (space)', 'while playing the button offers Pause');
roles.play.click();
ok(audio.paused_ === 1, 'clicking again pauses');

roles.back.click();
ok(audio.currentTime === 15, 'back goes ten seconds earlier');
roles.fwd.click(); roles.fwd.click();
ok(audio.currentTime === 35, 'forward goes ten seconds later each time');
audio.currentTime = 3; roles.back.click();
ok(audio.currentTime === 0, 'back stops at the start');
audio.currentTime = 95; roles.fwd.click();
ok(audio.currentTime === 100, 'forward stops at the end');

roles.seek.value = '500'; roles.seek.fire('input');
ok(audio.currentTime === 50, 'dragging the seek bar to the middle seeks to half the duration');

// ---- volume and mute
roles.mute.click();
ok(audio.muted === true, 'Mute mutes');
audio.fire('volumechange');
ok(roles.mute.attrs['aria-label'] === 'Unmute' && roles.vol.value === '0' && roles.vol.attrs['aria-valuetext'] === 'muted', 'a muted player shows Unmute and an empty volume bar');
roles.mute.click();
ok(audio.muted === false, 'a second click unmutes');
audio.volume = 0; audio.muted = false; roles.mute.click();
ok(audio.muted === false && audio.volume === 0.5, 'unmuting from volume 0 brings the volume back to half');
roles.vol.value = '30'; roles.vol.fire('input');
ok(audio.volume === 0.3 && audio.muted === false, 'the volume slider sets the volume');
audio.fire('volumechange');
ok(roles.mute.title === 'Mute (M) · volume 30%' && roles.mute.innerHTML.includes('<svg'), 'the mute button reports the level');
roles.vol.value = '0'; roles.vol.fire('input');
ok(audio.muted === true, 'sliding the volume to zero counts as muted');

// ---- unknown length
audio = makeAudio({ duration: NaN });
const root2 = new El(); const r2 = {};
for (const r of ['play', 'seek', 'time', 'mute', 'vol', 'back', 'fwd']) r2[r] = new El();
root2.querySelector = (sel) => r2[/data-pb="(\w+)"/.exec(sel)[1]];
mountTransport(root2, audio, { duration: () => 62 });
ok(r2.time.textContent === '0:00 / 1:02', 'an audio element with no duration yet falls back to the length it was given');
mountTransport(root2, makeAudio({ duration: Infinity }), { duration: () => 3725 });
ok(r2.time.textContent === '0:00 / 1:02:05', 'long recordings show hours');
ok(typeof api.paint === 'function', 'mountTransport returns a paint function');
console.log(`\n${pass} checks passed`);
