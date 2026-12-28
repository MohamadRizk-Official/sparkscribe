// prepareStudyMap (server/ai/service.js): which recordings get a map ahead of time, and what happens when one is already being built.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const root = new URL('../', import.meta.url).href;
const svc = await import(root + 'server/ai/service.js');
const { getProvider } = await import(root + 'server/ai/provider.js');

const provider = getProvider();
const real = provider.complete.bind(provider);
let calls = 0;
provider.complete = async (args) => { calls++; return real(args); };

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const log = console.log;
const quiet = async (fn) => { console.log = (...a) => { if (!String(a[0]).startsWith('[ai-usage]')) log(...a); }; try { return await fn(); } finally { console.log = log; } };

const T = '11111111-2222-4333-8444-555555555555';
const seg = Array.from({ length: 8 }, (_, i) => ({ s: i * 20, e: i * 20 + 18, sp: 'Speaker 1', t: `Point number ${i + 1} explains how osmosis moves water across a membrane without energy.` }));
const fresh = (type) => { const db = memoryStore(); db.seed({ id: T, title: 'Biology', duration_seconds: 160, transcript_text: 'x', recording_type: type, segments: seg }); return db; };
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const plant = (db, ms) => db._a.push({ id: 'art-1', transcription_id: T, kind: 'study_map', settings_key: svc.STUDY_MAP_KEY, status: 'generating', content: null, error: null, source_version: null, updated_at: ago(ms) });

for (const type of ['meeting', 'interview', 'podcast', 'voice_message']) {
  const r = await quiet(() => svc.prepareStudyMap(fresh(type), { transcriptionId: T }));
  ok(r.skipped === true && r.ready === false, `${type === 'interview' ? 'an' : 'a'} ${type.replace('_', ' ')} gets no study map ahead of time`);
}
ok(calls === 0, 'skipping makes no model call');

let db = fresh('lecture'); plant(db, 20_000);
let r = await quiet(() => svc.prepareStudyMap(db, { transcriptionId: T }));
ok(r.building === true && r.ready === false && calls === 0, 'a map another request started 20 seconds ago is reported as building, with no second model call');

db = fresh('lecture'); plant(db, 400_000);
r = await quiet(() => svc.prepareStudyMap(db, { transcriptionId: T }));
ok(r.ready === true && r.cached === false && calls > 0, 'a map "generating" for over 310 seconds is taken over and built');
const row = db._a.find((a) => a.kind === 'study_map');
ok(row.status === 'ready' && row.content.engine === 3 && Array.isArray(row.content.map.concepts), 'the stored row is ready and holds an engine-3 map');
calls = 0;
r = await quiet(() => svc.prepareStudyMap(db, { transcriptionId: T }));
ok(r.ready === true && r.cached === true && calls === 0, 'asking again finds the map and costs nothing');

console.log(`\n${pass} checks passed`);
