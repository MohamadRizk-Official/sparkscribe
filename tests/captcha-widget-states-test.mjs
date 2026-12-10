// The Turnstile widget wrapper (src/lib/captcha.js createCaptcha) with a site key, driven by a stand-in for
// Cloudflare's script (window.turnstile). The test calls the callbacks the widget registers, the way Cloudflare would, and
// checks the state the form sees and that a token is handed out only once.
import assert from 'node:assert/strict';
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, '({VITE_TURNSTILE_SITE_KEY:"0x4AAAAAAAtestkey1234"})') };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));

// Cloudflare's script, as far as the wrapper uses it
const calls = { render: [], reset: [], remove: [] };
globalThis.window = { turnstile: {
  render: (el, opts) => { calls.render.push({ el, opts }); return `w${calls.render.length}`; },
  reset: (id) => { calls.reset.push(id); },
  remove: (id) => { calls.remove.push(id); },
} };
const C = await import(new URL('../src/lib/captcha.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const tick = () => new Promise((r) => setTimeout(r, 0));
const slot = () => { const cls = new Set(); return { dataset: {}, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), has: (c) => cls.has(c) } }; };

ok(C.captchaEnabled === true, 'a site key of ten or more letters, digits, - or _ turns the check on');

// ---- starting
const el = slot();
const seen = [];
const w = C.createCaptcha(el, { action: 'signup', onChange: (s) => seen.push(s) });
ok(w.enabled === true && w.state() === 'loading' && el.dataset.captcha === 'loading', 'it starts in "loading" and says so on the element');
ok(el.classList.has('captcha-slot'), 'the element is marked as the widget slot');
ok(w.take() === undefined, 'no token before the check has passed');
await tick();
ok(calls.render.length === 1 && calls.render[0].el === el, 'once the script is there the widget is rendered into the element');
const o = calls.render[0].opts;
ok(o.sitekey === '0x4AAAAAAAtestkey1234' && o.action === 'signup' && o.appearance === 'always' && o.size === 'flexible', 'with the site key, the action it was given, and an always-visible flexible widget');
ok(o['refresh-expired'] === 'auto' && o.retry === 'auto', 'expired tokens and failures are refreshed by Cloudflare itself');
ok(w.state() === 'verifying' && seen.join() === 'verifying', 'after rendering it is "verifying"');

// ---- a token arrives
o.callback('tok-1');
ok(w.state() === 'ready' && el.dataset.captcha === 'ready', 'the callback makes it "ready"');
ok(w.take() === 'tok-1', 'take() gives the token');
ok(w.take() === undefined && w.state() === 'verifying', 'a token is never given out twice; the next check starts');

// ---- the other states
o['before-interactive-callback']();
ok(w.state() === 'interactive' && el.classList.has('is-interactive'), 'a challenge the person must solve: "interactive" (and the slot is made room for)');
o.callback('tok-2');
ok(w.state() === 'ready' && !el.classList.has('is-interactive'), 'solving it leaves "interactive"');
o['expired-callback']();
ok(w.state() === 'expired' && w.take() === undefined, 'an expired token is dropped');
o.callback('tok-3');
o['timeout-callback']();
ok(w.state() === 'interactive' && w.take() === undefined, 'a timeout drops the token and asks the person');
ok(o['error-callback']() === true && w.state() === 'error', 'an error is reported as "error", and the callback returns true so Cloudflare retries');
o['unsupported-callback']();
ok(w.state() === 'unavailable', 'a browser Turnstile does not support is "unavailable"');
o.callback('tok-4');
o['after-interactive-callback']();
ok(w.state() === 'ready', 'finishing a challenge while a token is held stays ready');

// ---- listeners
const more = [];
const stop = w.onChange((s) => more.push(s));
o['expired-callback']();
stop();
o.callback('tok-5');
ok(more.join() === 'expired', 'onChange returns a function that stops listening');
ok(seen.includes('expired') && seen.includes('ready'), 'the listener given at creation heard every change');
w.onChange(() => { throw new Error('a broken listener'); });
o['expired-callback'](); o.callback('tok-6');
ok(w.state() === 'ready', 'a listener that throws does not break the widget');

// ---- settle
ok(await w.settle() === 'ready', 'settle() returns at once when the check is already done');
w.reset();
ok(calls.reset.join() === 'w1' && w.state() === 'verifying' && w.take() === undefined, 'reset() drops the token and starts the next challenge');
const waiting = w.settle(500);
setTimeout(() => o.callback('tok-7'), 5);
ok(await waiting === 'ready', 'settle() waits for the check to finish');
w.reset();
ok(await w.settle(20) === 'verifying', 'settle() gives up after its timeout and reports where things stand');

// ---- remove
w.remove();
ok(calls.remove.join() === 'w1' && !el.classList.has('captcha-slot'), 'remove() takes the widget out and clears the slot');
console.log(`\n${pass} checks passed`);
