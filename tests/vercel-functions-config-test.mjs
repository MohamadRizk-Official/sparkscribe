// vercel.json functions (read-only): every function pattern names api files that exist, each AI endpoint (ask,
// insights, tools, across) has a time limit, the limits are sensible (between 10 and 300 seconds), the pages that need
// a signed-in user are kept out of search engines, and /api/* is noindex. Static check of the config file.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const cfg = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8'));

// "api/{ask,insights}.js" -> ["api/ask.js", "api/insights.js"]
const expand = (p) => { const m = p.match(/^(.*)\{([^}]+)\}(.*)$/); return m ? m[2].split(',').map((x) => `${m[1]}${x}${m[3]}`) : [p]; };
const limits = {};
for (const [pattern, v] of Object.entries(cfg.functions || {})) for (const f of expand(pattern)) limits[f] = v.maxDuration;

const missing = Object.keys(limits).filter((f) => !existsSync(new URL(f, root)));
ok(Object.keys(limits).length >= 4 && missing.length === 0, `every function pattern names an existing file (${Object.keys(limits).join(', ')})${missing.length ? ' - missing: ' + missing.join(', ') : ''}`);

const ai = ['api/ask.js', 'api/insights.js', 'api/tools.js', 'api/across.js'];
const unlimited = ai.filter((f) => !limits[f]);
ok(unlimited.length === 0, `every AI endpoint has a maxDuration${unlimited.length ? ' - none for: ' + unlimited.join(', ') : ''}`);
const odd = Object.entries(limits).filter(([, s]) => !Number.isInteger(s) || s < 10 || s > 300);
ok(odd.length === 0, `every maxDuration is a whole number of seconds from 10 to 300${odd.length ? ' - odd: ' + odd.map((o) => o.join('=')).join(', ') : ''}`);
ok(limits['api/tools.js'] >= limits['api/ask.js'] && limits['api/across.js'] >= limits['api/ask.js'], 'the long generators (tools, across) get at least as long as Ask');

const noFile = readdirSync(new URL('api/', root)).filter((f) => f.endsWith('.js') && !limits[`api/${f}`]);
ok(noFile.every((f) => !ai.includes(`api/${f}`)), `the api files without their own limit are not AI endpoints (${noFile.join(', ')})`);

const rule = (source) => (cfg.headers || []).find((h) => h.source === source);
const val = (h, key) => h?.headers.find((x) => x.key === key)?.value;
ok(val(rule('/api/(.*)'), 'X-Robots-Tag') === 'noindex', '/api/* is noindex');
const priv = rule('/(library|transcript|settings|account|across|auth)(.*)');
ok(val(priv, 'X-Robots-Tag') === 'noindex', 'the signed-in pages (library, transcript, settings, account, across, auth) are noindex');
ok(val(rule('/(.*)'), 'X-Frame-Options') === 'DENY' && val(rule('/(.*)'), 'X-Content-Type-Options') === 'nosniff', 'every response blocks framing and content sniffing');

console.log(`\n${pass} checks passed`);
