// The line between what the browser gets and what stays on the server (read-only): code in src/ never imports server/ or api/ or the Stripe
// library, never reads process.env, only reads the public settings (NEXT_PUBLIC_*, VITE_*), and never names a secret setting; the server and api
// code never prints a secret value; and no browser file holds a secret-looking string.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const code = (d) => walk(join(root, d)).filter((f) => /\.(js|mjs)$/.test(f));
const read = (f) => readFileSync(f, 'utf8');
const rel = (f) => relative(root, f);
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const src = code('src'), server = [...code('server'), ...code('api')];
ok(src.length > 50 && server.length > 20, `there is code on both sides (${src.length} browser files, ${server.length} server files)`);

const bad = (files, re, text = (f) => stripComments(read(f))) => files.filter((f) => re.test(text(f))).map(rel);
let b = bad(src, /(?:from|import)\s*\(?\s*['"][^'"]*\/(?:server|api)\/[^'"]*['"]/);
ok(b.length === 0, `no browser file imports from server/ or api/${b.length ? ': ' + b.join(', ') : ''}`);
b = bad(src, /(?:from|import)\s*\(?\s*['"](?:stripe|@anthropic-ai\/[^'"]*|node:[^'"]*|fs|path|crypto|child_process)['"]/);
ok(b.length === 0, `no browser file imports Stripe, an AI SDK or a Node-only module${b.length ? ': ' + b.join(', ') : ''}`);
b = bad(src, /\bprocess\.env\b/);
ok(b.length === 0, `no browser file reads process.env${b.length ? ': ' + b.join(', ') : ''}`);

const used = new Set();
for (const f of src) for (const m of stripComments(read(f)).matchAll(/import\.meta\.env\.([A-Za-z0-9_]+)/g)) used.add(m[1]);
const notPublic = [...used].filter((n) => !/^(NEXT_PUBLIC_|VITE_)/.test(n));
ok(used.size >= 5 && notPublic.length === 0, `the browser reads only public settings (${[...used].sort().join(', ')})${notPublic.length ? ' - not public: ' + notPublic.join(', ') : ''}`);
const secretLooking = [...used].filter((n) => /SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|API_KEY|WEBHOOK/.test(n));
ok(secretLooking.length === 0, 'none of the public settings has a secret-looking name');
b = bad(src, /\b(STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|ANTHROPIC_API_KEY|AI_DB_SECRET|BILLING_DB_SECRET|SERVICE_ROLE)\b/);
ok(b.length === 0, `no browser file names a secret server setting${b.length ? ': ' + b.join(', ') : ''}`);
b = bad(src, /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{8,}|\bwhsec_[A-Za-z0-9]{8,}|\bsk-ant-[A-Za-z0-9_-]{8,}/);
ok(b.length === 0, `no browser file holds a Stripe, webhook or Anthropic key${b.length ? ': ' + b.join(', ') : ''}`);

b = bad(server, /console\.(?:log|info|warn|error|debug)\([^)]*process\.env\s*[,)]/);
ok(b.length === 0, `no server file prints the whole of process.env${b.length ? ': ' + b.join(', ') : ''}`);
const logLines = server.flatMap((f) => stripComments(read(f)).split('\n').filter((l) => /console\.(?:log|info|warn|error|debug)\(/.test(l)).map((l) => [rel(f), l]));
const leaks = logLines.filter(([, l]) => /process\.env\.(STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|ANTHROPIC_API_KEY|AI_DB_SECRET|BILLING_DB_SECRET)/.test(l) || /\$\{\s*(?:apiKey|secret|serviceKey)\s*\}/.test(l));
ok(logLines.length > 3 && leaks.length === 0, `${logLines.length} log lines on the server, none prints a secret value${leaks.length ? ': ' + leaks.map(([f]) => f).join(', ') : ''}`);

const leftovers = bad([...src, ...server], /\bdebugger\s*;/);
ok(leftovers.length === 0, 'no debugger statements in browser or server code');

console.log(`\n${pass} checks passed`);
