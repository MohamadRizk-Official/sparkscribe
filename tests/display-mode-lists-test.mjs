// The fixed choices behind Settings → Preferences (src/lib/prefs.js, src/lib/theme.js): their order and defaults.
// The first entry is what the Settings page lists first, so the order is part of the behaviour.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = new EventTarget();
globalThis.document = { documentElement: { dataset: {} } };

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const P = await import(new URL('../src/lib/prefs.js', import.meta.url).href);
const T = await import(new URL('../src/lib/theme.js', import.meta.url).href);

ok(P.MASCOT_MODES.join() === 'on,quiet,off', 'mascot modes run from most to least present');
ok(T.THEME_MODES.join() === 'system,light,dark', 'appearance modes are System, Light, Dark');
ok(T.THEME_MODES.includes(T.THEME_DEFAULT), 'the default appearance is one of the choices');
ok(T.THEME_DEFAULT === 'dark', 'new visitors start in Dark');
ok(P.getMascotPref() === 'on' && T.getThemePref() === 'dark', 'with nothing stored, the defaults are read back');
ok(T.THEME_BOOT.includes(`'${T.THEME_KEY}'`) && T.THEME_BOOT.includes(`p='${T.THEME_DEFAULT}'`), 'the inline boot script uses the same key and default');
console.log(`\n${pass} checks passed`);
