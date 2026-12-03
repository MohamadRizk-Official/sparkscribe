// Repo hygiene: nothing that looks like a real secret is committed, and no .env file other than .env.example is tracked.
// Patterns need a long random-looking tail, so the short fixtures used by other tests do not trip them.
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const files = execSync('git ls-files', { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean);

ok(files.length > 100, `the repo lists its files (${files.length})`);
ok(files.filter((f) => /(^|\/)\.env(\..*)?$/.test(f) && f !== '.env.example').length === 0, 'no .env file other than .env.example is tracked');
ok(!files.some((f) => /^whsec.*\.txt$/.test(f.split('/').pop())), 'no saved webhook secret file is tracked');
ok(!files.some((f) => /\.(pem|p12|pfx|key)$/i.test(f)), 'no private key or certificate files are tracked');

const BINARY = /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|otf|onnx|wasm|mp3|wav|m4a|ogg|pdf|zip|gz|bin)$/i;
const PATTERNS = [
  ['live Stripe secret key', /\b(sk|rk)_live_[A-Za-z0-9]{24,}/],
  ['test Stripe secret key', /\b(sk|rk)_test_[A-Za-z0-9]{24,}/],
  ['Stripe webhook secret', /\bwhsec_[A-Za-z0-9]{24,}/],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{20,}/],
  ['Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{30,}/],
  ['GitHub token', /\b(ghp|gho|ghs|ghu)_[A-Za-z0-9]{30,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['AWS access key id', /\bAKIA[0-9A-Z]{16}\b/],
];
const hits = [];
for (const f of files) {
  if (BINARY.test(f)) continue;
  let text;
  try { text = readFileSync(new URL(f, root), 'utf8'); } catch { continue; }
  for (const [name, re] of PATTERNS) if (re.test(text)) hits.push(`${f}: ${name}`);
}
ok(hits.length === 0, `no secret-shaped strings in tracked text files${hits.length ? ' (' + hits.join('; ') + ')' : ''}`);

console.log(`\n${pass} checks passed`);
