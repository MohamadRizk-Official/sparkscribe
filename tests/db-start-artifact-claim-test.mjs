// startArtifact (server/db.js): how a tool result is claimed before it is generated. A new one is inserted as "generating" and a duplicate claim loses quietly; an existing one is updated only if it has not changed since it was read, so two requests cannot both generate it.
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
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };
const last = () => sent.at(-1);
const args = { transcriptionId: 't1', kind: 'quiz', settings: { count: 5 }, settingsKey: 'count=5', version: 4 };

// a first claim: insert
reply = () => ({ status: 201, body: [{ id: 'a1', status: 'generating' }] });
const first = await db.startArtifact(null, args);
ok(last().method === 'POST' && last().path === '/rest/v1/transcription_artifacts', 'a first claim inserts a row');
ok(last().body.transcription_id === 't1' && last().body.kind === 'quiz' && last().body.status === 'generating' && last().body.source_version === 4 && last().body.error === null, 'the row starts as generating, at the version it was read from, with no error');
ok(first.id === 'a1', 'the new row is returned');

// a second request loses the race on the unique key: quietly null
reply = () => ({ status: 409, body: { code: '23505', message: 'duplicate key' } });
ok((await db.startArtifact(null, args)) === null, 'a duplicate claim (unique key) returns null instead of throwing');
reply = () => ({ status: 500, body: { code: 'XX000', message: 'down' } });
const err = await fail(db.startArtifact(null, args));
ok(err && /save progress/i.test(err.message), 'any other insert error is thrown, saying what was being saved');

// an existing row: compare-and-set on updated_at
const existing = { id: 'a9', updated_at: '2026-12-01T10:00:00Z' };
reply = () => ({ status: 200, body: [{ id: 'a9', status: 'generating' }] });
const again = await db.startArtifact(existing, args);
ok(last().method === 'PATCH' && last().q.get('id') === 'eq.a9' && last().q.get('updated_at') === 'eq.2026-12-01T10:00:00Z', 'an existing row is updated only where it still has the updated_at that was read');
ok(Object.keys(last().body).sort().join() === 'error,source_version,status' && last().body.status === 'generating', 'only its status, error and version change (its content stays visible)');
ok(again.id === 'a9', 'the claimed row is returned');
reply = () => ({ status: 200, body: [] });
ok((await db.startArtifact(existing, args)) === null, 'if someone else changed the row in the meantime nothing matches and the claim is null');
reply = () => ({ status: 500, body: { code: 'XX000', message: 'down' } });
ok((await fail(db.startArtifact(existing, args))) !== null, 'an update error is thrown');
console.log(`\n${pass} checks passed`);
