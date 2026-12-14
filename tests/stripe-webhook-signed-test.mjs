// POST /api/stripe-webhook (api/stripe-webhook.js) with a correctly signed, fresh event: it reaches handleEvent and the answer is
// passed on as it is (200 received, duplicate, ignored for the other mode), and a database failure while handling it is a 500 so that
// Stripe sends the event again. The signature is computed here with the webhook secret; the database is a fetch stand-in that records rpc calls.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_|VERCEL|NEXT_PUBLIC_)/.test(k)) delete process.env[k];
Object.assign(process.env, { STRIPE_SECRET_KEY: 'sk_test_' + 'a'.repeat(24), STRIPE_WEBHOOK_SECRET: 'whsec_test_secret', BILLING_DB_SECRET: 'db-secret', SUPABASE_URL: 'http://db.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' });

const rpc = [];
let beginAnswer = () => ({ status: 200, body: 'new' });
globalThis.fetch = async (url, init = {}) => {
  const fn = new URL(String(url)).pathname.split('/rpc/')[1];
  rpc.push([fn, JSON.parse(init.body || '{}')]);
  const a = fn === 'billing_event_begin' ? beginAnswer() : { status: 200, body: null };
  return new Response(JSON.stringify(a.body), { status: a.status, headers: { 'content-type': 'application/json' } });
};
const logs = [];
const quiet = console.log, quietErr = console.error;
console.log = (...a) => logs.push(a.join(' '));
console.error = () => {};
const hook = (await import(new URL('../api/stripe-webhook.js', import.meta.url).href)).default;

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
const sign = (payload, secret = 'whsec_test_secret') => { const t = Math.floor(Date.now() / 1000); return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`; };
async function send(event, headers = null) {
  const payload = JSON.stringify(event);
  const req = Readable.from([Buffer.from(payload)]);
  Object.assign(req, { method: 'POST', headers: headers ?? { 'stripe-signature': sign(payload) } });
  const res = { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(s) { this.body += s || ''; } };
  rpc.length = 0;
  await hook(req, res);
  return { status: res.statusCode, json: JSON.parse(res.body), type: res.headers['content-type'] };
}
const event = (over = {}) => ({ id: 'evt_signed_1', object: 'event', type: 'charge.refunded', livemode: false, data: { object: { customer: 'cus_1' } }, ...over });

let r = await send(event());
ok(r.status === 200 && r.json.received === true && r.type === 'application/json', 'a signed event is handled and answered 200 received');
ok(rpc.map((c) => c[0]).join() === 'billing_event_begin,billing_event_finish', 'it was recorded as begun and finished');
ok(rpc[0][1].p_event_id === 'evt_signed_1' && rpc[0][1].p_type === 'charge.refunded' && rpc[0][1].p_secret === 'db-secret', 'the event id and type come from the verified body, and the database call carries the server secret');

beginAnswer = () => ({ status: 200, body: 'duplicate' });
r = await send(event());
ok(r.status === 200 && r.json.duplicate === true && rpc.length === 1, 'an event Stripe sends twice is answered as a duplicate and not processed again');
beginAnswer = () => ({ status: 200, body: 'new' });

r = await send(event({ livemode: true }));
ok(r.status === 200 && r.json.ignored === 'other_mode' && rpc.length === 0, 'a live-mode event on a test-mode server is acknowledged and ignored with no database call');

beginAnswer = () => ({ status: 500, body: { message: 'database unavailable', code: 'XX000' } });
r = await send(event({ id: 'evt_signed_2' }));
ok(r.status === 500 && r.json.error === 'processing_failed', 'when the database cannot record the event, the answer is 500 so Stripe retries');
ok(!JSON.stringify(r.json).includes('database unavailable'), 'the database\'s own message is not sent back to Stripe');
ok(logs.some((l) => l.includes('"result":"error"') && l.includes('evt_signed_2')), 'the failure is logged with the event id');
ok(!logs.join('\n').includes('whsec_') && !logs.join('\n').includes('db-secret'), 'no secret reaches the log');
beginAnswer = () => ({ status: 200, body: 'new' });

// a signed body that is not an event Stripe could send is still just refused or ignored, never a crash
r = await send(event({ type: 'some.future.event', data: { object: {} } }));
ok(r.status === 200 && r.json.received === true, 'an event type this server has never heard of is acknowledged');
const bad = await send(event(), { 'stripe-signature': sign(JSON.stringify(event({ id: 'evt_other' }))) });
ok(bad.status === 400 && bad.json.error === 'invalid_signature' && rpc.length === 0, 'a valid signature for a different body is refused, and nothing is recorded');

console.log = quiet; console.error = quietErr;
console.log(`\n${pass} checks passed`);
