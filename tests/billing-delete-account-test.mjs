// deleteAccount() (server/billing/service.js) for an account with no Stripe customer: the database confirms a recent
// sign-in first, and a failure at any step says whether anything was removed. Stripe is never reached (billing is not
// configured here); the database is a small stand-in.
import assert from 'node:assert/strict';
for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_)/.test(k)) delete process.env[k];
const S = await import(new URL('../server/billing/service.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };
const quiet = console.log;
const silent = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[billing]')) quiet(...a); }; try { return await fn(); } finally { console.log = quiet; } };
const user = { id: '11111111-1111-1111-1111-111111111111', email: 'a@example.com' };
// rpcs: name -> { data, error }; calls are recorded in order
const db = (rpcs, row = null) => {
  const calls = [];
  return { calls, rpc: async (name, args) => { calls.push([name, args]); return rpcs[name] || { data: null, error: { message: 'no such function' } }; },
    from: (t) => { calls.push(['from', t]); const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: row }) }; return q; } };
};

// ---- the sign-in check comes first
let sb = db({ account_deletion_check: { data: { reason: 'reauth' }, error: null } });
let r = await S.deleteAccount(sb, user);
ok(r.deleted === false && r.reason === 'reauth', 'an account that has not signed in recently is asked to sign in again');
ok(sb.calls.length === 1 && sb.calls[0][0] === 'account_deletion_check', 'nothing else is touched before that check passes');

sb = db({ account_deletion_check: { data: null, error: { code: 'PGRST202', message: 'x' } } });
let e = await fail(S.deleteAccount(sb, user));
ok(e?.status === 503 && e.code === 'deletion_unavailable' && /Nothing was deleted/.test(e.message), 'a database without the deletion functions says deletion is not switched on yet');
sb = db({ account_deletion_check: { data: null, error: { code: '42883', message: 'x' } } });
e = await fail(S.deleteAccount(sb, user));
ok(e?.code === 'deletion_unavailable', 'the "function does not exist" code 42883 is treated the same way');
sb = db({ account_deletion_check: { data: null, error: { code: 'XX000', message: 'secret internal detail' } } });
e = await fail(S.deleteAccount(sb, user));
ok(e?.status === 503 && e.code === 'deletion_failed' && /nothing was removed/.test(e.message), 'any other check error is deletion_failed, and says nothing was removed');
ok(!/secret internal detail/.test(e.message), 'the database message is not shown to the user');

// ---- no Stripe customer: straight to the deletion
sb = db({ account_deletion_check: { data: { reason: null }, error: null }, delete_my_account: { data: { deleted: true }, error: null } });
r = await silent(() => S.deleteAccount(sb, user));
ok(r.deleted === true, 'the database result is returned when the account is deleted');
const del = sb.calls.find((c) => c[0] === 'delete_my_account');
ok(del && del[1].p_confirm === 'DELETE', 'the deletion is called with the explicit DELETE confirmation');
ok(sb.calls.map((c) => c[0]).join() === 'account_deletion_check,from,delete_my_account', 'order: check, look up the subscription row, delete');

// ---- the deletion itself fails
sb = db({ account_deletion_check: { data: {}, error: null }, delete_my_account: { data: null, error: { message: 'boom' } } });
e = await silent(() => fail(S.deleteAccount(sb, user)));
ok(e?.status === 503 && e.code === 'deletion_failed' && /nothing was removed/.test(e.message), 'a failed deletion with nothing canceled says nothing was removed');
sb = db({ account_deletion_check: { data: {}, error: null }, delete_my_account: { data: null, error: null } });
e = await silent(() => fail(S.deleteAccount(sb, user)));
ok(e?.code === 'deletion_failed', 'an empty answer from the database also counts as a failed deletion');

// ---- the database may refuse (for example a recent sign-in is needed): passed through as it is
sb = db({ account_deletion_check: { data: {}, error: null }, delete_my_account: { data: { deleted: false, reason: 'reauth' }, error: null } });
r = await silent(() => S.deleteAccount(sb, user));
ok(r.deleted === false && r.reason === 'reauth', 'a refusal from delete_my_account is returned as it is');
console.log(`\n${pass} checks passed`);
