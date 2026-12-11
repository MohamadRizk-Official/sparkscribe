// The transport's length (src/electric/transport.js): the audio element's own duration when it is a real number, else
// the length the page already knows (the `duration` option), else 0 (no divide-by-zero, no NaN on screen). Markup and
// audio are small stand-ins, as in transport-controls-test.mjs.
import assert from 'node:assert/strict';
let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

class Target {
  constructor() { this.l = {}; }
  addEventListener(t, f) { (this.l[t] ||= []).push(f); }
  fire(t, e = {}) { for (const f of this.l[t] || []) f({ target: this, preventDefault() {}, stopImmediatePropagation() {}, ...e }); }
}
class El extends Target {
  constructor() { super(); this.attrs = {}; this.cls = new Set(); this.vars = {}; this.value = ''; this.textContent = ''; this.innerHTML = ''; this.title = ''; }
  get classList() { return { toggle: (c, on) => (on ? this.cls.add(c) : this.cls.delete(c)), contains: (c) => this.cls.has(c) }; }
  get style() { return { setProperty: (k, v) => { this.vars[k] = v; } }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  closest() { return null; }
}
const doc = new Target(); doc.activeElement = null; doc.querySelector = () => null;
globalThis.document = doc;
const { mountTransport } = await import(new URL('../src/electric/transport.js', import.meta.url).href);

function mount(audioOver, opts) {
  const roles = {}; const root = new El();
  for (const r of ['play', 'seek', 'time', 'mute', 'vol', 'back', 'fwd']) roles[r] = new El();
  root.querySelector = (sel) => roles[/data-pb="(\w+)"/.exec(sel)[1]] || null;
  const audio = Object.assign(new Target(), { duration: NaN, currentTime: 0, paused: true, muted: false, volume: 1 }, audioOver);
  mountTransport(root, audio, opts);
  return { roles, audio };
}

let { roles, audio } = mount({ duration: 120, currentTime: 30 }, { duration: () => 999 });
audio.fire('timeupdate');
ok(roles.time.textContent === '0:30 / 2:00' && roles.seek.value === '250', "a real audio duration wins over the page's own length");

({ roles, audio } = mount({ duration: NaN, currentTime: 30 }, { duration: () => 90 }));
audio.fire('loadedmetadata');
ok(roles.time.textContent === '0:30 / 1:30' && roles.seek.value === '333', 'while the audio duration is unknown the page length is used');
ok(roles.seek.attrs['aria-valuetext'] === '0:30 of 1:30', 'screen readers get the same figures');

({ roles, audio } = mount({ duration: Infinity, currentTime: 10 }, { duration: () => '45' }));
audio.fire('durationchange');
ok(roles.time.textContent === '0:10 / 0:45', 'an infinite duration (a stream not yet measured) is not used; a numeric string from the page is');

({ roles, audio } = mount({ duration: 0, currentTime: 12 }, { duration: () => undefined }));
audio.fire('seeked');
ok(roles.time.textContent === '0:12 / 0:00' && roles.seek.value === '0' && roles.seek.vars['--fill'] === '0%', 'with no length anywhere the bar rests at 0 and the total shows 0:00');

({ roles, audio } = mount({ duration: NaN, currentTime: 5 }));
audio.fire('timeupdate');
ok(roles.time.textContent === '0:05 / 0:00', 'with no option and no duration the default reads NaN as 0');

({ roles, audio } = mount({ duration: 3700, currentTime: 3661 }));
audio.fire('timeupdate');
ok(roles.time.textContent === '1:01:01 / 1:01:40', 'a recording over an hour shows h:mm:ss');

({ roles, audio } = mount({ duration: 100, currentTime: 250 }));
audio.fire('timeupdate');
ok(roles.seek.vars['--fill'] === '100%' && roles.seek.value === '1000', 'a time past the end never fills the bar beyond 100%');
console.log(`\n${pass} checks passed`);
