// The parts of the server database store (server/db.js) that serve Thunder history, the ledger and the plan:
// activeAi, settleAi, entitlements, saveAcross, listAcross, acrossItemsFor, deleteAcross and transcriptionTitles.
// A real Supabase client talks to a made-up address; fetch records every request and answers from a script.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
for (const k of ['AI_DB_SECRET', 'BILLING_DB_SECRET', 'AI_LIMITS_REQUIRED']) delete process.env[k];
const { supabaseStore } = await import(new URL('../server/db.js', import.meta.url).href);

const sent = [];
let reply = () => ({ status: 200, body: [] });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  let body = null;
  try { body = init.body ? JSON.parse(init.body) : null; } catch { body = null; }
  sent.push({ method: init.method || 'GET', path: u.pathname, q: u.searchParams, body });
  const r = reply(u);
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
};
const sb = createClient('http://db.invalid', 'sb_publishable_test', { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const db = supabaseStore(sb);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };
const last = () => sent.at(-1);
const quiet = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };

// ---- activeAi: running requests of one kind
reply = () => ({ status: 200, body: [{ id: 'a' }, { id: 'b' }] });
ok((await db.activeAi('across:', 60_000)) === 2, 'activeAi counts the user\'s reserved rows');
ok(last().path === '/rest/v1/ai_usage' && last().q.get('status') === 'eq.reserved' && last().q.get('feature') === 'like.across:%', 'it asks only for reserved rows whose feature starts with the prefix');
ok(/^gt\.\d{4}-\d\d-\d\dT/.test(last().q.get('created_at')) && last().q.get('limit') === '5', '…created within the window, at most five');
reply = () => ({ status: 500, body: { message: 'nope' } });
ok((await db.activeAi('across:', 1000)) === 0, 'an unreadable ledger counts as nothing running (the reservation still applies the limits)');

// ---- settleAi: needs a secret and an id
reply = () => ({ status: 200, body: null });
sent.length = 0;
await db.settleAi('id1', true, { input: 1, output: 2, costMicrousd: 3 });
ok(sent.length === 0, 'with no secret configured nothing is sent');
process.env.AI_DB_SECRET = 's3cret';
await db.settleAi(null, true, { input: 1, output: 2, costMicrousd: 3 });
ok(sent.length === 0, 'with no reservation id nothing is sent');
await db.settleAi('id1', 1, { input: 10.9, output: 2, costMicrousd: 3.7 });
ok(last().path === '/rest/v1/rpc/ai_settle' && last().body.p_secret === 's3cret' && last().body.p_id === 'id1', 'a settle calls ai_settle with the secret and the id');
ok(last().body.p_ok === true && last().body.p_input_tokens === 10 && last().body.p_cost_microusd === 3, 'the outcome is a boolean and the counts are whole numbers');
delete process.env.AI_DB_SECRET;
process.env.BILLING_DB_SECRET = 'other';
await db.settleAi('id2', false, { input: 0, output: 0, costMicrousd: 0 });
ok(last().body.p_secret === 'other' && last().body.p_ok === false, 'the billing secret is used when there is no AI secret');
delete process.env.BILLING_DB_SECRET;

// ---- entitlements
reply = (u) => (u.pathname.endsWith('/rpc/billing_status')
  ? { status: 200, body: { plan: 'bolt', planName: 'Bolt', tier: 2, features: ['focused_review'] } }
  : { status: 200, body: [{ key: 'free', tier: 0 }, { key: 'bolt', tier: 2 }] });
const ent = await db.entitlements();
ok(ent.plan === 'bolt' && ent.tier === 2 && ent.features.join() === 'focused_review' && ent.plans.length === 2, 'entitlements combine the user\'s plan with the catalogue');
const cat = sent.filter((s) => s.path === '/rest/v1/billing_plans').at(-1);
ok(cat.q.get('tier') === 'not.is.null' && cat.q.get('order') === 'tier.asc', 'the catalogue holds only tiered plans, in tier order');
reply = (u) => (u.pathname.endsWith('/rpc/billing_status') ? { status: 200, body: { plan: 'free' } } : { status: 200, body: [] });
let e = await fail(db.entitlements());
ok(/entitlements unavailable: no features/.test(e?.message), 'a plan without a feature list is an error, never a guess');
reply = (u) => (u.pathname.endsWith('/rpc/billing_status') ? { status: 500, body: { code: 'XX', message: 'x' } } : { status: 200, body: [] });
e = await fail(db.entitlements());
ok(/entitlements unavailable/.test(e?.message), 'a database error is an error too');

// ---- saveAcross
const item = { requestId: 'r1', kind: 'ask', ids: ['t1', 't2'], question: 'What?', content: { a: 1 }, sources: [] };
ok((await db.saveAcross(item)).reason === 'unavailable', 'saving needs a server secret; without one it says unavailable');
process.env.BILLING_DB_SECRET = 'srv';
reply = () => ({ status: 200, body: { saved: true, id: 'x' } });
const saved = await db.saveAcross({ ...item, question: undefined });
ok(saved.saved === true && last().path === '/rest/v1/rpc/across_save', 'a save calls across_save');
ok(last().body.p_secret === 'srv' && last().body.p_request === 'r1' && last().body.p_question === null && last().body.p_ids.join() === 't1,t2', 'with the secret, the request id and a null question when there is none');
reply = () => ({ status: 500, body: { code: 'XX', message: 'x' } });
ok((await quiet(() => db.saveAcross(item))).reason === 'error', 'a database failure is reported as reason "error", not thrown');
delete process.env.BILLING_DB_SECRET;

// ---- listing, finding and deleting saved work
reply = () => ({ status: 200, body: [{ id: 'i1' }] });
ok((await db.listAcross()).length === 1 && last().q.get('limit') === '300' && last().q.get('order') === 'created_at.desc', 'listAcross asks for the newest 300 by default');
await db.listAcross({ limit: 5 });
ok(last().q.get('limit') === '5', '…or as many as asked');
await db.acrossItemsFor(['t1', 't2']);
ok(last().q.get('recording_ids') === 'cs.{t1,t2}' && last().q.get('limit') === '60', 'acrossItemsFor asks for items whose selection contains all the given recordings');
reply = () => ({ status: 200, body: [{ id: 'i1' }] });
ok((await db.deleteAcross('i1')) === true && last().method === 'DELETE' && last().q.get('id') === 'eq.i1', 'deleting an item that exists says true');
reply = () => ({ status: 200, body: [] });
ok((await db.deleteAcross('gone')) === false, 'deleting an item that is already gone (or not yours) says false');
reply = () => ({ status: 500, body: { code: 'XX', message: 'x' } });
e = await fail(db.listAcross());
ok(e?.status === 500 && e.code === 'db_error' && /load your saved work/.test(e.message), 'a database error becomes a friendly db_error');

// ---- titles
sent.length = 0;
ok((await db.transcriptionTitles([])).length === 0 && sent.length === 0, 'no ids: no request');
reply = () => ({ status: 200, body: [{ id: 't1', title: 'Bio', created_at: 'x' }] });
ok((await db.transcriptionTitles(['t1', 't2']))[0].title === 'Bio' && last().q.get('id') === 'in.(t1,t2)', 'titles are loaded for the given ids in one request');
console.log(`\n${pass} checks passed`);
