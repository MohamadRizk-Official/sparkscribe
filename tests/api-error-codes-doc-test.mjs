// docs/API-ERROR-CODES.md (read-only): every error code thrown by the server and the api functions has a row, and every row names a code that is still thrown, so the page cannot drift from the code.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const files = ['server', 'server/ai', 'server/billing', 'api'].flatMap((d) => readdirSync(new URL(`${d}/`, root)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
const thrown = new Map();
for (const f of files) {
  for (const m of readFileSync(new URL(f, root), 'utf8').matchAll(/\{[^{}]*?\bcode: '([a-z_]+)'[^{}]*?\}/g)) {
    if (!/status|AIError|BillingError/.test(m[0]) && !/code: '(refused|too_long)'/.test(m[0])) continue;
    thrown.set(m[1], (thrown.get(m[1]) || 0) + 1);
  }
}
const doc = readFileSync(new URL('docs/API-ERROR-CODES.md', root), 'utf8');
const rows = [...doc.matchAll(/^\| `([a-z_]+)` \|/gm)].map((m) => m[1]);

ok(thrown.size >= 30, `the code throws many distinct error codes (${thrown.size})`);
const missing = [...thrown.keys()].filter((c) => !rows.includes(c));
ok(missing.length === 0, `every thrown code has a row${missing.length ? ' - missing: ' + missing.join(', ') : ''}`);
const FALLBACKS = ['server_error', 'ai_error', 'billing_unavailable', 'processing_failed']; // answered without being thrown with a code (checked below)
const stale = rows.filter((c) => !thrown.has(c) && !FALLBACKS.includes(c));
ok(stale.length === 0, `every row names a code that is still thrown${stale.length ? ' - stale: ' + stale.join(', ') : ''}`);
ok(new Set(rows).size === rows.length, 'no code is listed twice');
ok(/status/.test(doc.split('\n').find((l) => l.startsWith('| code')) || ''), 'the tables give each code its HTTP status');
const statuses = [...doc.matchAll(/^\| `[a-z_]+` \| (\d{3})/gm)].map((m) => Number(m[1]));
ok(statuses.every((s) => [400, 401, 403, 404, 405, 409, 413, 422, 429, 500, 502, 503].includes(s)), 'the statuses listed are ones the functions use');

// the fallbacks used when nothing was thrown with a code
const WHERE = { server_error: 'server/http.js', ai_error: 'server/ai/anthropic.js', billing_unavailable: 'api/billing.js', processing_failed: 'server/billing/service.js' };
for (const [code, where] of Object.entries(WHERE)) {
  ok(readFileSync(new URL(where, root), 'utf8').includes(`'${code}'`), `${where} still answers with ${code}`);
  ok(doc.includes(`| \`${code}\` |`), `${code} is documented`);
}
ok(/\{ error: <code>, message: <text> \}/.test(doc) && /sendJson\(res, status, \{ error: code, message:/.test(readFileSync(new URL('server/http.js', root), 'utf8')), 'the documented body shape is the one sendError sends');

console.log(`\n${pass} checks passed`);
