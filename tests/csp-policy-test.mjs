// The Content-Security-Policy-Report-Only header in vercel.json: it reports (does not block) and locks down the
// parts that are never needed: plugins, framing, base URL changes and foreign form targets.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const all = vercel.headers.find((h) => h.source === '/(.*)').headers;
const get = (k) => all.find((h) => h.key === k)?.value;
const report = get('Content-Security-Policy-Report-Only');
const enforced = get('Content-Security-Policy');
const dir = (name, policy = report) => (policy.split(';').map((s) => s.trim()).find((s) => s.startsWith(name + ' ')) || '').split(/\s+/).slice(1);

ok(typeof report === 'string' && report.length > 100, 'a report-only policy is set');
ok(enforced === "frame-ancestors 'none'", 'the enforced policy only forbids being framed');
ok(get('X-Frame-Options') === 'DENY', 'X-Frame-Options agrees: DENY');
ok(dir('default-src').join() === "'self'", "default-src is 'self' only");
ok(dir('object-src').join() === "'none'", 'plugins (object-src) are off');
ok(dir('base-uri').join() === "'self'", 'the base URL cannot be changed');
ok(dir('form-action').join() === "'self'", 'forms only post to this site');
ok(dir('frame-ancestors').join() === "'none'", 'no site may frame the app');
ok(!/'unsafe-eval'/.test(dir('script-src').join(' ')), 'script-src does not allow eval');
ok(dir('script-src').includes("'wasm-unsafe-eval'"), 'WebAssembly (the models) is allowed to compile');
ok(dir('script-src').every((s) => !/^https?:\/\/\*/.test(s)), 'script-src has no wildcard hosts');
ok(dir('worker-src').includes('blob:') && dir('worker-src').includes("'self'"), 'workers load from this site or blob URLs');
ok(dir('frame-src').join() === 'https://challenges.cloudflare.com', 'the only embedded frame is the Turnstile challenge');
ok(dir('connect-src').some((s) => /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(s)), 'the Supabase project is an allowed connection');
ok(dir('connect-src').some((s) => /^wss:\/\/[a-z0-9]+\.supabase\.co$/.test(s)), 'its websocket is allowed too');
ok(!/https?:\/\/\*\s|https?:\/\/\*;|\*\s*;|\s\*\s/.test(report), 'there is no bare * source anywhere');
ok(get('Referrer-Policy') === 'strict-origin-when-cross-origin' && get('X-Content-Type-Options') === 'nosniff', 'referrer policy and nosniff are set');
ok(/camera=\(\)/.test(get('Permissions-Policy')) && /payment=\(\)/.test(get('Permissions-Policy')) && !/microphone=\(\)/.test(get('Permissions-Policy')), 'camera and payment are off; the microphone is left available for recording');

console.log(`\n${pass} checks passed`);
