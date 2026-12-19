// docs/BROWSER-STORAGE.md (read-only): every "sparkscribe." key the code puts in localStorage or sessionStorage has a row, every row names a key the code still uses, each is listed under the storage the code really uses, and "forget this browser" keeps only the two device settings the page says it keeps.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = fileURLToPath(new URL('../', import.meta.url));
const walk = (d) => readdirSync(join(root, d)).flatMap((f) => { const p = join(d, f); return statSync(join(root, p)).isDirectory() ? walk(p) : [p]; });
const src = walk('src').filter((f) => f.endsWith('.js'));
const doc = readFileSync(join(root, 'docs/BROWSER-STORAGE.md'), 'utf8');
const sections = doc.split(/^## /m);
const rowsOf = (title) => [...(sections.find((s) => s.startsWith(title)) || '').matchAll(/^\| `(sparkscribe\.[A-Za-z.]+)` \|/gm)].map((m) => m[1]);
const docLocal = rowsOf('`localStorage`'), docSession = rowsOf('`sessionStorage`');

// the keys the code defines, and the storage each is read or written through
const texts = new Map(src.map((f) => [f, readFileSync(join(root, f), 'utf8')]));
// constants are looked up across all files, because several keys are exported from one module and used in another
const consts = new Map();
for (const text of texts.values()) for (const m of text.matchAll(/(?:const|export const)\s+([A-Z_]+)\s*=\s*'(sparkscribe\.[A-Za-z.]+)'/g)) consts.set(m[1], m[2]);
const keys = new Map(); // key -> Set of storages
for (const text of texts.values()) {
  for (const m of text.matchAll(/(localStorage|sessionStorage)\.(?:get|set|remove)Item\(\s*(?:'(sparkscribe\.[A-Za-z.]+)'|([A-Z_]+))/g)) {
    const key = m[2] || consts.get(m[3]);
    if (key) keys.set(key, (keys.get(key) || new Set()).add(m[1]));
  }
}
ok(keys.size >= 18, `the code uses ${keys.size} storage keys`);

const documented = new Set([...docLocal, ...docSession]);
const undocumented = [...keys.keys()].filter((k) => !documented.has(k));
ok(undocumented.length === 0, `every key the code uses has a row${undocumented.length ? ' - missing: ' + undocumented.join(', ') : ''}`);
const gone = [...documented].filter((k) => ![...texts.values()].some((t) => t.includes(`'${k}'`)));
ok(gone.length === 0, `every row names a key still in the code${gone.length ? ' - gone: ' + gone.join(', ') : ''}`);
ok(documented.size === docLocal.length + docSession.length, 'no key is listed twice');
const wrong = [...keys].filter(([k, s]) => (s.has('localStorage') && !docLocal.includes(k)) || (s.has('sessionStorage') && !docSession.includes(k)));
ok(wrong.length === 0, `each key is listed under the storage the code uses${wrong.length ? ' - check: ' + wrong.map(([k]) => k).join(', ') : ''}`);

// forget this browser
const account = readFileSync(join(root, 'src/lib/account.js'), 'utf8');
const keep = [...account.match(/KEEP_ON_DEVICE = new Set\(\[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
ok(keep.join() === 'sparkscribe.theme,sparkscribe.modelsCached', 'forget this browser keeps exactly the theme and the downloaded-models list');
ok(keep.every((k) => doc.includes(`\`${k}\``)), 'the page names both of the kept keys');
ok(/`sparkscribe-audio`/.test(doc) && /DB_NAME = 'sparkscribe-audio'/.test(readFileSync(join(root, 'src/lib/audio-store.js'), 'utf8')), 'the IndexedDB name is the one in the code');
ok(/`transformers-cache`/.test(doc) && /cacheName = 'transformers-cache'/.test(readFileSync(join(root, 'src/engine/model-cache.js'), 'utf8')), 'the model cache name is the one in the code');

console.log(`\n${pass} checks passed`);
