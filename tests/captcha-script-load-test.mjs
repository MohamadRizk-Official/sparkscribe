// Loading Cloudflare's Turnstile script (src/lib/captcha.js): the page adds one <script>, a failed load leaves the widget
// "unavailable" without throwing, and retry() asks for the script again and carries on once it works. document and window are
// small stand-ins; nothing is downloaded.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, '({VITE_TURNSTILE_SITE_KEY:"0x4AAAAAAAtestkey1234"})') };
  return r;
}`));

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const tick = () => new Promise((r) => setTimeout(r, 5));

const scripts = [];
globalThis.window = {};
globalThis.document = {
  createElement: () => ({ removed: false, remove() { this.removed = true; } }),
  head: { appendChild: (s) => { scripts.push(s); } },
};
const rendered = [];
const fakeTurnstile = { render: (el, opts) => { rendered.push(opts); return 'w1'; }, reset() {}, remove() {} };
const C = await import(new URL('../src/lib/captcha.js', import.meta.url).href);
const slot = () => { const cls = new Set(); return { dataset: {}, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) } }; };

// ---- the page adds the script once, and a load error leaves the widget unavailable
const el = slot();
const w = C.createCaptcha(el, { action: 'login' });
ok(w.state() === 'loading' && scripts.length === 1, 'creating the widget adds one script element and waits');
ok(scripts[0].src === 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit' && scripts[0].async === true, 'it is Cloudflare\'s explicit-render script, loaded async');
const second = C.createCaptcha(slot(), { action: 'signup' });
ok(scripts.length === 1, 'a second widget on the same page shares the script that is already loading');
scripts[0].onerror();
await tick();
ok(w.state() === 'unavailable' && el.dataset.captcha === 'unavailable', 'a script that fails to load leaves the widget "unavailable"');
ok(second.state() === 'unavailable', '…and the other widget with it');
ok(scripts[0].removed === true, 'the failed script element is removed from the page');
ok(w.take() === undefined, 'no token comes out of an unavailable widget');
ok(await w.settle() === 'unavailable', 'settle() answers at once: there is nothing to wait for');

// ---- retry: the script is requested again
w.retry();
ok(w.state() === 'loading' && scripts.length === 2, 'retry() goes back to "loading" and adds a new script element');
window.turnstile = fakeTurnstile;
scripts[1].onload();
await tick();
ok(rendered.length === 1 && rendered[0].action === 'login' && w.state() === 'verifying', 'once the script is there the widget renders with its own action and starts verifying');
rendered[0].callback('tok');
ok(w.take() === 'tok', 'and a token can be taken');
ok(scripts.length === 2, 'no further script is added once Turnstile is on the page');

// ---- once Turnstile has loaded, later widgets reuse it
const later = C.createCaptcha(slot(), { action: 'again' });
await tick();
ok(scripts.length === 2 && rendered.length === 2, 'a widget created after a successful load adds no script and renders at once');

// ---- a script that loads but defines nothing counts as a failure (a fresh copy of the module: it remembers its load)
delete window.turnstile;
const D = await import(new URL('../src/lib/captcha.js?second', import.meta.url).href);
const bad = D.createCaptcha(slot());
ok(scripts.length === 3, 'a fresh page with no Turnstile adds the script');
scripts[2].onload();
await tick();
ok(bad.state() === 'unavailable', 'a script that loads without defining window.turnstile (a blocked or broken script) is "unavailable"');
ok(later.state() === 'verifying', 'the widget that was already running is not affected');
console.log(`\n${pass} checks passed`);
