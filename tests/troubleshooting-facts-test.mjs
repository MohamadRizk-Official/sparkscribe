// docs/TROUBLESHOOTING.md names files, ports, limits and defaults; this checks the ones that can be read from the code.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync, statSync, existsSync } from 'node:fs';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const doc = read('docs/TROUBLESHOOTING.md');
const pkg = JSON.parse(read('package.json'));
const vite = read('vite.config.js');

// building and running
ok(vite.includes("name: 'legal-final-guard'") && /legal-banner\|legal-flag/.test(vite), 'the legal-final-guard plugin exists and looks for legal-banner and legal-flag, as written');
ok(/VERCEL_ENV=production/.test(doc) && vite.includes("process.env.VERCEL_ENV !== 'production'") && vite.includes("process.env.REQUIRE_FINAL_LEGAL !== '1'"), 'it is VERCEL_ENV=production or REQUIRE_FINAL_LEGAL=1 that turns the guard on');
ok(vite.includes("['privacy.html', 'terms.html']"), 'the guard checks privacy.html and terms.html');
ok(existsSync(new URL('scripts/build-legal.mjs', root)) && /build-legal\.mjs --final/.test(doc), 'the build-legal script the guide points at exists');
ok(vite.includes('`[api] ${m[1]}: ${err?.message || err}`') && vite.includes('{"error":"server_error"}'), 'the dev server logs "[api] <name>: message" and answers {"error":"server_error"}');
ok(/--port 4174 --strictPort/.test(pkg.scripts['eval:serve']) && /port 4174 is already in use/.test(doc) && /--port 4175/.test(doc), 'eval:serve is on port 4174 with --strictPort, and the guide offers 4175 as the way out');

// tests
ok(/`node tests\/<name>\.mjs`/.test(doc) && pkg.scripts.test.split(' && ').every((s) => /^node tests\/[\w.-]+\.mjs$/.test(s)), 'npm test is a plain && chain of "node tests/<name>.mjs", as the guide explains');

// in the browser
const stallMs = Number(read('src/lib/fetch-progress.js').match(/stallMs = ([\d_]+)/)[1].replace(/_/g, ''));
ok(stallMs === 30000 && /no bytes for 30 seconds/.test(doc), 'a download that gets no bytes for 30 seconds is cut off (stallMs 30_000)');
const mb = Math.round(statSync(new URL('public/ffmpeg/ffmpeg-core.wasm', root)).size / 1048576);
ok(mb === 31 && /about 31 MB/.test(doc), `the converter is about 31 MB (${mb} MiB on disk)`);

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = new EventTarget();
const { THEME_KEY, getThemePref } = await import('../src/lib/theme.js');
const { MASCOT_KEY, getMascotPref } = await import('../src/lib/prefs.js');
const { QUIZ_SOUND_KEY, quizSoundsOn } = await import('../src/lib/quiz-sound.js');
const keys = [THEME_KEY, MASCOT_KEY, QUIZ_SOUND_KEY];
ok(keys.join() === 'sparkscribe.theme,sparkscribe.mascot,sparkscribe.quizSounds' && keys.every((k) => doc.includes('`' + k + '`')), 'the three preference keys the guide names are the ones in the code');
ok(getThemePref() === 'dark' && getMascotPref() === 'on' && quizSoundsOn() === true, 'with the keys cleared the defaults are Dark, mascot on, quiz sounds on');
ok(/\(Dark, mascot on,\s+quiz sounds on\)/.test(doc), 'and that is what the guide says');

// links
const links = [...doc.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map((m) => m[1]).filter((l) => !/^https?:/.test(l));
ok(links.length > 5 && links.every((l) => existsSync(new URL(`docs/${l}`, root))), `every guide TROUBLESHOOTING.md links to exists (${links.length} links)`);

console.log(`\n${pass} checks passed`);
