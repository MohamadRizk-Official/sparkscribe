// The /api handlers (api/*.js) refuse the wrong HTTP method before doing any work: nothing is read, no account is
// contacted. The request and response objects are small stand-ins; global fetch throws so any network use would show.
import assert from 'node:assert/strict';
for (const k of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'VERCEL', 'SPARKSCRIBE_DEV_HARNESS', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_SECRET_KEY']) delete process.env[k];
let fetched = 0;
globalThis.fetch = async () => { fetched++; throw new Error('no network in tests'); };
const load = async (name) => (await import(new URL(`../api/${name}.js`, import.meta.url).href)).default;

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

function call(handler, method, extra = {}) {
  const res = { statusCode: 0, headers: {}, body: '', ended: false, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, write(s) { this.body += s; }, end(s) { if (s) this.body += s; this.ended = true; } };
  const req = { method, headers: {}, url: '/x', ...extra };
  return handler(req, res).then(() => res);
}

const ask = await load('ask'), tools = await load('tools'), across = await load('across'), billing = await load('billing'), insights = await load('insights'), hook = await load('stripe-webhook');

for (const [name, h] of [['tools', tools], ['across', across]]) {
  const r = await call(h, 'GET');
  ok(r.statusCode === 405 && r.headers.allow === 'POST', `${name}: GET is 405 and says POST is allowed`);
  ok(JSON.parse(r.body).error === 'method_not_allowed', `${name}: the body names the error`);
}
{
  const r = await call(ask, 'GET');
  ok(r.statusCode === 405 && JSON.parse(r.body).error === 'method_not_allowed', 'ask: GET is 405 as JSON, not a stream');
  ok(!/event-stream/.test(r.headers['content-type'] || ''), 'ask: a refused request never switches to Server-Sent Events');
}
{
  const r = await call(billing, 'GET');
  ok(r.statusCode === 405 && JSON.parse(r.body).error === 'method_not_allowed', 'billing: GET is 405');
}
{
  const r = await call(hook, 'GET');
  ok(r.statusCode === 405 && JSON.parse(r.body).error === 'method_not_allowed', 'stripe-webhook: GET is 405');
}
{
  const r = await call(insights, 'DELETE');
  ok(r.statusCode === 503 && JSON.parse(r.body).error === 'not_configured', 'insights: signs in first, so with no accounts configured even DELETE is 503 not_configured');
}
ok(fetched === 0, 'no handler contacted the network');
console.log(`\n${pass} checks passed`);
