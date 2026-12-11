// saveQuestion (server/db.js): keeps an Ask answer in transcription_questions with its usage, returns the new id, and
// returns null instead of throwing when the database refuses (the answer was already shown). A real Supabase client
// talks to a made-up address; fetch is the database stand-in, so nothing leaves this machine.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
const { supabaseStore } = await import(new URL('../server/db.js', import.meta.url).href);

const sent = [];
let reply = () => ({ status: 201, body: { id: 'q1' } });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  let body = null;
  try { body = init.body ? JSON.parse(init.body) : null; } catch { body = null; }
  sent.push({ method: init.method || 'GET', path: u.pathname, q: u.searchParams, body, headers: new Headers(init.headers) });
  const r = reply();
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
};
const sb = createClient('http://db.invalid', 'sb_publishable_test', { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const db = supabaseStore(sb);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const input = { transcriptionId: 't-1', question: 'What is ATP?', answer: 'Energy currency.', refs: [3, 7], found: true, version: 4, model: 'm-1', usage: { input: 120, output: 45 } };
const out = await db.saveQuestion(input);
const req = sent.at(-1);
ok(req.method === 'POST' && req.path === '/rest/v1/transcription_questions', 'the question is inserted into transcription_questions');
ok(JSON.stringify(req.body) === JSON.stringify({ transcription_id: 't-1', question: 'What is ATP?', answer: 'Energy currency.', refs: [3, 7], found: true, source_version: 4, model: 'm-1', input_tokens: 120, output_tokens: 45 }), 'the row carries the answer, its lines, the transcript version, model and token counts');
ok(req.q.get('select') === 'id', 'only the new id is read back');
ok(out && out.id === 'q1', 'the new row id is returned');

await db.saveQuestion({ ...input, found: false, refs: [], answer: '' });
ok(sent.at(-1).body.found === false && sent.at(-1).body.refs.length === 0, 'a not-found answer with no lines is stored as it is');

reply = () => ({ status: 400, body: { message: 'violates row-level security policy', code: '42501' } });
let threw = false, res;
try { res = await db.saveQuestion(input); } catch { threw = true; }
ok(!threw && res === null, 'a refused insert returns null and does not throw');
reply = () => ({ status: 500, body: { message: 'boom' } });
threw = false;
try { res = await db.saveQuestion(input); } catch { threw = true; }
ok(!threw && res === null, 'a server error is swallowed the same way');
console.log(`\n${pass} checks passed`);
