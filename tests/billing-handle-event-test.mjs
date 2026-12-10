// handleEvent() (server/billing/service.js), the paths that never reach Stripe: events from the other mode or another
// deployment are ignored, a repeated event is a duplicate, an unknown type is recorded as ignored, and a checkout
// without a user is a final refusal (200, no retry). The database is a fetch stand-in that records every rpc call.
import assert from 'node:assert/strict';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_)/.test(k)) delete process.env[k];
process.env.SUPABASE_URL = 'http://db.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
process.env.BILLING_DB_SECRET = 'test-secret';
process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'a'.repeat(24); // test mode; never used to call Stripe here
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const quiet = console.log;
const silent = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await fn(); } finally { console.log = quiet; } };
let calls = [];
let beginAnswer = 'new';
globalThis.fetch = async (url, init) => {
  const fn = String(url).split('/rpc/')[1];
  const body = init?.body ? JSON.parse(init.body) : {};
  calls.push([fn, body]);
  const data = fn === 'billing_event_begin' ? beginAnswer : null;
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
};
const handle = (ev) => { calls = []; return silent(() => S.handleEvent(ev)); };
const names = () => calls.map((c) => c[0]);

// ---- ignored before the database is touched
let r = await handle({ id: 'evt_1', type: 'customer.subscription.updated', livemode: true, data: { object: { id: 'sub_1' } } });
ok(r.status === 200 && r.body.ignored === 'other_mode' && calls.length === 0, 'a live event on a test-mode server is ignored without any database call');
r = await handle({ id: 'evt_2', type: 'customer.subscription.updated', livemode: false, data: { object: { id: 'sub_1', metadata: { sparkscribe_scope: 'someone-else' } } } });
ok(r.body.ignored === 'other_scope' && calls.length === 0, 'an object tagged by another deployment is ignored without any database call');
r = await handle({ id: 'evt_3', type: 'invoice.paid', livemode: false, data: { object: { parent: { subscription_details: { metadata: { sparkscribe_scope: 'other' } } } } } });
ok(r.body.ignored === 'other_scope', 'the scope tag is also found on an invoice\'s subscription details');

// ---- duplicates
beginAnswer = 'duplicate';
r = await handle({ id: 'evt_4', type: 'ping', livemode: false, data: { object: {} } });
ok(r.status === 200 && r.body.duplicate === true, 'an event the database has seen before is a duplicate');
ok(names().join() === 'billing_event_begin', 'a duplicate is not processed or finished again');
ok(calls[0][1].p_secret === 'test-secret' && calls[0][1].p_event_id === 'evt_4' && calls[0][1].p_livemode === false, 'every database call carries the server secret, the event id and the mode');

// ---- a new event of a type that needs no action
beginAnswer = 'new';
r = await handle({ id: 'evt_5', type: 'charge.refunded', livemode: false, data: { object: { customer: 'cus_1' } } });
ok(r.status === 200 && r.body.received === true, 'an unknown event type is acknowledged');
ok(names().join() === 'billing_event_begin,billing_event_finish', 'it is recorded as begun and finished');
const fin = calls[1][1];
ok(fin.p_result === 'ignored' && fin.p_customer === 'cus_1' && fin.p_user === null, 'finished as "ignored", keeping the customer id for the audit trail');

// ---- an invoice with no subscription needs nothing either
r = await handle({ id: 'evt_6', type: 'invoice.paid', livemode: false, data: { object: { customer: { id: 'cus_2' } } } });
ok(calls[1][1].p_result === 'ignored' && calls[1][1].p_customer === 'cus_2', 'an invoice without a subscription is ignored; an expanded customer object gives its id');

// ---- a refusal is final
r = await handle({ id: 'evt_7', type: 'checkout.session.completed', livemode: false, data: { object: { mode: 'subscription', subscription: 'sub_9', customer: 'cus_3' } } });
ok(r.status === 200 && r.body.refused === 'user_mismatch', 'a subscription checkout without a user is refused with 200, so Stripe does not retry');
ok(calls[1][1].p_result === 'refused:user_mismatch', 'the refusal is recorded');
r = await handle({ id: 'evt_8', type: 'checkout.session.completed', livemode: false, data: { object: { mode: 'payment', customer: 'cus_3' } } });
ok(calls[1][1].p_result === 'ignored', 'a one-time payment checkout is not a subscription and is ignored');
console.log(`\n${pass} checks passed`);
