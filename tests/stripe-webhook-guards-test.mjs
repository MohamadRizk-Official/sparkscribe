// POST /api/stripe-webhook (api/stripe-webhook.js): what it refuses before any event is handled. No Stripe account is
// contacted: signature checking is local, and global fetch throws so any network use would show.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
for (const k of ['STRIPE_WEBHOOK_SECRET', 'STRIPE_SECRET_KEY', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) delete process.env[k];
let fetched = 0;
globalThis.fetch = async () => { fetched++; throw new Error('no network in tests'); };
const logs = [];
const origLog = console.log; console.log = (...a) => logs.push(a.join(' '));
const hook = (await import(new URL('../api/stripe-webhook.js', import.meta.url).href)).default;

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); origLog('ok -', msg); pass++; };
async function call({ method = 'POST', headers = {}, body = '' } = {}) {
  const req = Readable.from([Buffer.from(body)]);
  Object.assign(req, { method, headers });
  const res = { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(s) { this.body += s || ''; } };
  await hook(req, res);
  return { status: res.statusCode, json: res.body ? JSON.parse(res.body) : null, headers: res.headers };
}

let r = await call({ method: 'GET' });
ok(r.status === 405 && r.json.error === 'method_not_allowed', 'only POST is served');
r = await call({ headers: { 'stripe-signature': 't=1,v1=x' } });
ok(r.status === 503 && r.json.error === 'billing_not_configured', 'with no secrets set the endpoint says billing is not configured');
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';
r = await call();
ok(r.status === 503, 'both the webhook secret and the Stripe key are needed');
process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';
r = await call({ body: '{}' });
ok(r.status === 400 && r.json.error === 'missing_signature', 'a request with no Stripe-Signature header is 400');
r = await call({ headers: { 'stripe-signature': 't=1,v1=deadbeef' }, body: '{"id":"evt_1"}' });
ok(r.status === 400 && r.json.error === 'invalid_signature', 'a bad signature is 400 invalid_signature');
ok(logs.some((l) => l.includes('webhook_rejected')), 'a rejected webhook is logged by reason');
ok(!logs.join('\n').includes('evt_1') && !logs.join('\n').includes('whsec_'), 'the log carries neither the body nor the secret');

const payload = JSON.stringify({ id: 'evt_old', object: 'event', type: 'customer.created', data: { object: {} } });
const stale = Math.floor(Date.now() / 1000) - 3600;
const sig = (t, p, secret) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${p}`).digest('hex')}`;
r = await call({ headers: { 'stripe-signature': sig(stale, payload, 'whsec_test_secret') }, body: payload });
ok(r.status === 400 && r.json.error === 'invalid_signature', 'a correctly signed but hour-old request is refused (replay window)');
const now = Math.floor(Date.now() / 1000);
r = await call({ headers: { 'stripe-signature': sig(now, payload, 'whsec_other_secret') }, body: payload });
ok(r.status === 400 && r.json.error === 'invalid_signature', 'a fresh request signed with another secret is refused');
r = await call({ headers: { 'stripe-signature': sig(now, 'x'.repeat(600 * 1024), 'whsec_test_secret') }, body: 'x'.repeat(600 * 1024) });
ok(r.status === 400 && r.json.error === 'invalid_signature', 'a body over 512 KB is refused before it is verified');
ok(fetched === 0, 'no request left the machine');
console.log = origLog;
console.log(`\n${pass} checks passed`);
