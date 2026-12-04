// The password-reset link kept in this tab (src/lib/recovery.js keepResetLink / peekResetLink / takeResetLink / dropResetLink):
// stored in sessionStorage, readable until it is taken, single use, and ignored when too short, too old or unreadable.
// Loaded through tests/vite-env-hook.mjs; sessionStorage is a stand-in.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const store = new Map();
globalThis.sessionStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const R = await import(new URL('../src/lib/recovery.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const KEY = 'sparkscribe.resetLink';
const hash = '#access_token=abcdef&type=recovery';

ok(R.peekResetLink() === null, 'nothing stored: no link');
ok(R.keepResetLink(hash) === true, 'a link is kept');
ok(R.peekResetLink().hash === hash, 'peeking returns the hash');
ok(R.peekResetLink() !== null, 'peeking does not remove it');
ok(R.takeResetLink().hash === hash, 'taking returns the hash');
ok(R.peekResetLink() === null && !store.has(KEY), 'a taken link is gone (single use)');

R.keepResetLink('short');
ok(R.peekResetLink() === null && !store.has(KEY), 'a hash under 10 characters is refused and cleared');
store.set(KEY, JSON.stringify({ hash, at: Date.now() - 61 * 60 * 1000 }));
ok(R.peekResetLink() === null && !store.has(KEY), 'a link older than an hour is refused and cleared');
store.set(KEY, JSON.stringify({ hash, at: Date.now() - 59 * 60 * 1000 }));
ok(R.peekResetLink() !== null, 'a link 59 minutes old is still good');
store.set(KEY, 'not json');
ok(R.peekResetLink() === null && !store.has(KEY), 'unreadable storage gives no link');
R.keepResetLink(hash); R.dropResetLink();
ok(R.peekResetLink() === null, 'dropResetLink removes the link');

globalThis.sessionStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
ok(R.keepResetLink(hash) === false, 'blocked storage: keeping reports false');
ok(R.peekResetLink() === null && R.takeResetLink() === null, 'blocked storage: no link and no error');

console.log(`\n${pass} checks passed`);
