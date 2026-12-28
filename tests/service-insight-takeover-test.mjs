// generate (server/ai/service.js): a result another request is still writing is returned as it is; a stale one is taken over.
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
const seg = [
  { s: 0, e: 20, sp: 'Speaker 1', t: 'Today we settle the subscription price and the launch date.' },
  { s: 21, e: 40, sp: 'Speaker 2', t: 'After the survey we agreed the price will be seven ninety nine per month.' },
  { s: 41, e: 60, sp: 'Speaker 1', t: 'The launch is planned for next Monday.' },
];
const fresh = () => { const db = memoryStore(); db.seed({ id: T, title: 'Pricing', duration_seconds: 60, transcript_text: 'x', segments: seg }); return db; };
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const plant = (db, status, ms) => { db._i.push({ id: 'ins-1', transcription_id: T, kind: 'overview', recording_type: 'general', status, content: null, error: null, source_version: null, updated_at: ago(ms) }); };

// 1. another request started it ten seconds ago
let db = fresh(); plant(db, 'generating', 10_000);
let r = await quiet(() => svc.generate(db, { transcriptionId: T, kind: 'overview' }));
ok(r.cached === true && r.insight.status === 'generating', 'a result started ten seconds ago is returned as "generating", marked as from storage');
ok(calls === 0, 'and no model call is made for it');

// 2. the other request died two minutes ago (limit is 75 seconds)
db = fresh(); plant(db, 'generating', 120_000);
r = await quiet(() => svc.generate(db, { transcriptionId: T, kind: 'overview' }));
ok(r.cached === false && r.insight.status === 'ready', 'a result "generating" for two minutes is taken over and written');
ok(calls > 0, 'taking over makes the model call');
ok(db._i.length === 1, 'the stale row is reused, not duplicated');

// 3. a failed row is simply tried again
calls = 0; db = fresh(); plant(db, 'failed', 5_000);
r = await quiet(() => svc.generate(db, { transcriptionId: T, kind: 'overview' }));
ok(r.insight.status === 'ready' && calls > 0, 'a failed result is generated again straight away');

// 4. a ready result is kept, unless a new one is forced
calls = 0;
r = await quiet(() => svc.generate(db, { transcriptionId: T, kind: 'overview' }));
ok(r.cached === true && calls === 0, 'a ready result is served from storage');
r = await quiet(() => svc.generate(db, { transcriptionId: T, kind: 'overview', force: true }));
ok(r.cached === false && calls > 0, 'force writes a new one even though the old one is current');

console.log(`\n${pass} checks passed`);
