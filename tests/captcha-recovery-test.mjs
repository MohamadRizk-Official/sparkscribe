// How the Turnstile wrapper (src/lib/captcha.js createCaptcha) recovers: reset() before the widget exists, reset() when
// Cloudflare's own reset throws, retry() on a rendered widget (even when removing the old one throws), an interactive
// challenge that ends without a token, and remove() ignoring later errors from Cloudflare's script.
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

const calls = { render: [], reset: [], remove: [] };
const behave = { resetThrows: false, removeThrows: false };
globalThis.window = { turnstile: {
  render: (el, opts) => { calls.render.push(opts); return `w${calls.render.length}`; },
  reset: (id) => { calls.reset.push(id); if (behave.resetThrows) throw new Error('widget gone'); },
  remove: (id) => { calls.remove.push(id); if (behave.removeThrows) throw new Error('already removed'); },
} };
const C = await import(new URL('../src/lib/captcha.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const tick = () => new Promise((r) => setTimeout(r, 0));
const slot = () => { const cls = new Set(); return { dataset: {}, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), has: (c) => cls.has(c) } }; };

// ---- reset() before anything is rendered does nothing
const early = C.createCaptcha(slot());
early.reset();
ok(early.state() === 'loading' && calls.reset.length === 0, 'reset() before the widget is rendered leaves it loading and asks Cloudflare for nothing');
await tick();

// ---- reset() when Cloudflare's reset throws falls back to a full retry
const el = slot();
const w = C.createCaptcha(el, { action: 'login' });
await tick();
calls.render.at(-1).callback('tok');
ok(w.state() === 'ready', 'the widget is ready with a token');
const renders = calls.render.length;
behave.resetThrows = true;
w.reset();
ok(calls.reset.length === 1 && calls.remove.length === 1, 'a throwing reset() removes the old widget instead');
ok(calls.render.length === renders + 1 && w.state() === 'verifying', 'and renders a fresh one that starts verifying');
ok(w.take() === undefined, 'the old token is gone');
behave.resetThrows = false;

// ---- retry() on a rendered widget, even when removing the old one fails
calls.render.at(-1).callback('tok2');
behave.removeThrows = true;
const before = calls.render.length;
w.retry();
ok(calls.render.length === before + 1 && w.state() === 'verifying', 'retry() renders a fresh widget even if removing the old one throws');
ok(w.take() === undefined, 'retry() drops the token that was waiting');
behave.removeThrows = false;

// ---- an interactive challenge that ends without a token goes back to verifying
const opts = calls.render.at(-1);
opts['before-interactive-callback']();
ok(w.state() === 'interactive' && el.classList.has('is-interactive'), 'the person is asked to solve a challenge');
opts['after-interactive-callback']();
ok(w.state() === 'verifying' && !el.classList.has('is-interactive'), 'finishing it with no token yet goes back to verifying');

// ---- remove()
const removed = calls.remove.length;
const seen = [];
w.onChange((s) => seen.push(s));
behave.removeThrows = true;
w.remove();
ok(calls.remove.length === removed + 1, 'remove() asks Cloudflare to remove the widget, ignoring an error from it');
opts.callback('late');
ok(seen.length === 0, 'listeners were cleared, so a late token from Cloudflare is not announced');
w.remove();
ok(calls.remove.length === removed + 1, 'a second remove() has no widget left to remove');

console.log(`\n${pass} checks passed`);
