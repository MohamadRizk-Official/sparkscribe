// The "keep audio" setting (src/lib/audio-store.js): kept in localStorage under a fixed key, on unless it is exactly "0", and safe when storage is unavailable.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const A = await import(new URL('../src/lib/audio-store.js', import.meta.url).href);

ok(A.KEEP_AUDIO_KEY === 'sparkscribe.keepAudio', 'the setting lives under sparkscribe.keepAudio');
ok(A.PENDING_AUDIO_KEY === 'pending', 'audio waiting to be saved is stored under the key "pending"');
ok(A.keepAudioPref() === true, 'nothing stored: audio is kept by default');
A.setKeepAudioPref(false);
ok(store.get(A.KEEP_AUDIO_KEY) === '0' && A.keepAudioPref() === false, 'turning it off stores "0" and reads back as off');
A.setKeepAudioPref(true);
ok(store.get(A.KEEP_AUDIO_KEY) === '1' && A.keepAudioPref() === true, 'turning it on stores "1" and reads back as on');
store.set(A.KEEP_AUDIO_KEY, 'garbage');
ok(A.keepAudioPref() === true, 'an unrecognised stored value counts as on; only "0" turns it off');

// private mode: storage throws, the page still works
globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
ok(A.keepAudioPref() === true, 'storage that throws on read reads as on');
let threw = false;
try { A.setKeepAudioPref(false); } catch { threw = true; }
ok(!threw, 'storage that throws on write does not break the page');

console.log(`${pass} checks passed`);
