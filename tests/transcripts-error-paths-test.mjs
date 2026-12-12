// What the saved-transcript calls do when the database says no (src/lib/transcripts.js): every call throws the database's
// own error so the page can show it, an empty answer from an update or delete means "not yours or already gone" and says so,
// and a delete the database refuses throws instead of reporting success.
// Supabase is "configured" with a made-up address through a Node module hook; fetch is the database stand-in.
import assert from 'node:assert/strict';
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    const env = '({NEXT_PUBLIC_SUPABASE_URL:"http://db.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"})';
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, env) };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));
globalThis.indexedDB = undefined;
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

let reply = { status: 200, body: [] };
const sent = [];
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  sent.push({ method: init.method || 'GET', path: u.pathname, query: u.searchParams });
  return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'content-type': 'application/json' } });
};
const T = await import(new URL('../src/lib/transcripts.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };

const denied = { status: 403, body: { message: 'permission denied for table transcriptions', code: '42501' } };

// ---- the database refuses
reply = denied;
let e = await fail(T.updateTranscriptText('a', 'new text', null));
ok(e?.code === '42501' && /permission denied/.test(e.message), 'updateTranscriptText throws the database error');
e = await fail(T.updateRecordingType('a', 'meeting'));
ok(e?.code === '42501', 'updateRecordingType throws the database error');
e = await fail(T.listTranscripts());
ok(e?.code === '42501', 'listTranscripts throws the database error instead of returning an empty list');
e = await fail(T.getTranscript('a'));
ok(e?.code === '42501', 'getTranscript throws the database error instead of returning null');
e = await fail(T.deleteTranscript('a'));
ok(e?.code === '42501' && /permission denied/.test(e.message), 'deleteTranscript throws the database error, not the "already gone" message');

// ---- the request succeeds but touched nothing
reply = { status: 200, body: [] };
e = await fail(T.updateTranscriptText('gone', 'text', [{ s: 0, e: 1, sp: 'S1', t: 'hi' }]));
ok(e?.message === 'This transcript no longer exists in your library.', 'an update that matched no row says the transcript no longer exists');
e = await fail(T.deleteTranscript('gone'));
ok(e?.message === "This transcript couldn't be deleted (it may already be gone).", 'a delete that matched no row says it may already be gone');

// ---- what is asked for
sent.length = 0;
reply = { status: 200, body: [{ id: 'a' }] };
await T.updateTranscriptText('a', 'new text', null);
ok(sent[0].method === 'PATCH' && sent[0].query.get('id') === 'eq.a', 'an update is a PATCH for just that transcript');
await T.deleteTranscript('a');
ok(sent[1].method === 'DELETE' && sent[1].query.get('id') === 'eq.a', 'a delete is a DELETE for just that transcript');
reply = { status: 200, body: [] };
const rows = await T.listTranscripts();
ok(Array.isArray(rows) && rows.length === 0, 'an empty library lists as an empty array');
const cols = sent.at(-1).query.get('select');
ok(!/transcript_text|segments/.test(cols) && /duration_seconds/.test(cols), 'the library list asks for summary columns only, never the full text');
console.log(`${pass} checks passed`);
process.exit(0);
