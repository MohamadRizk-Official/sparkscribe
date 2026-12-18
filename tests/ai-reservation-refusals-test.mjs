// Why the AI usage check says no (reserveAi in server/ai/service.js): the paused and unavailable breakers, the hourly limit's wait time in whole minutes (singular at one, 10 minutes when the database gives none), and the monthly allowance's renewal date (or "next month" when there is none). The database's answer is a stand-in; each refusal is logged to the ledger meter and nothing is generated.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const T = '33333333-4444-4555-8666-777777777777';
const lines = Array.from({ length: 6 }, (_, i) => ({ s: i * 10, e: i * 10 + 8, sp: `Speaker ${(i % 2) + 1}`, t: `Line ${i}: we agreed the launch is on Monday and Sam will send the slides.` }));

// one fresh recording and a store whose usage check answers with `slot`; returns what the request ended with
const refusedWith = async (slot) => {
  const db = memoryStore();
  db.seed({ id: T, title: 'Refusals', duration_seconds: 60, transcript_text: 'x', segments: lines });
  let asked = null;
  db.reserveAi = async (feature, estimate) => { asked = { feature, estimate }; return slot; };
  const log = console.log; const logged = [];
  console.log = (...a) => { if (String(a[0]).startsWith('[ai-usage]')) logged.push(String(a[0])); else log(...a); };
  let err = null, result = null;
  try { result = await svc.generate(db, { transcriptionId: T, kind: 'overview' }); } catch (e) { err = e; } finally { console.log = log; }
  return { err, result, asked, logged, db };
};

// ---- the breakers
let r = await refusedWith({ allowed: false, reason: 'paused' });
ok(r.err?.status === 503 && r.err.code === 'ai_paused', 'the service-wide breaker is a 503 ai_paused');
ok(/paused for a few hours/.test(r.err.message) && /Transcription still works/.test(r.err.message), 'it tells people transcription still works');
ok(r.asked?.feature === 'overview' && r.asked.estimate > 0, 'the check was asked about this feature with a cost estimate');
ok(r.result === null && !(await r.db.listArtifacts(T)).length, 'nothing is generated or saved after a refusal');
ok(r.logged.length === 1 && /paused/.test(r.logged[0]) && /"refused"/.test(r.logged[0]), 'the refusal is written to the usage log with its reason');

r = await refusedWith({ allowed: false, reason: 'unavailable' });
ok(r.err?.status === 503 && r.err.code === 'ai_unavailable' && /Nothing was used/.test(r.err.message), 'an unavailable usage check is a 503 ai_unavailable that says nothing was used');

// ---- the hourly limit counts whole minutes
const wait = async (s) => (await refusedWith({ allowed: false, reason: 'hourly', ...(s !== undefined && { retry_after_s: s }) })).err;
let e = await wait(1200);
ok(e.status === 429 && e.code === 'rate_limited' && /in about 20 minutes\./.test(e.message), '1200 seconds is "20 minutes"');
ok(/in about 2 minutes\./.test((await wait(61)).message), '61 seconds rounds up to 2 minutes');
ok(/in about 1 minute\./.test((await wait(60)).message), 'exactly 60 seconds is "1 minute" (singular)');
ok(/in about 1 minute\./.test((await wait(5)).message), 'a few seconds still says 1 minute, never 0');
ok(/in about 10 minutes\./.test((await wait(0)).message), 'a zero wait falls back to 10 minutes');
ok(/in about 10 minutes\./.test((await wait()).message), 'no wait given: 10 minutes');

// ---- the monthly allowance
e = (await refusedWith({ allowed: false, reason: 'quota', period_end: '2026-12-01T00:00:00Z' })).err;
ok(e.status === 429 && e.code === 'quota_exceeded' && /It renews on December 1\.$/.test(e.message), 'the monthly allowance names the renewal date');
e = (await refusedWith({ allowed: false, reason: 'quota', period_end: '2027-01-01T03:30:00Z' })).err;
ok(/renews on January 1\./.test(e.message), 'the date is shown in UTC, not the server\'s time zone');
e = (await refusedWith({ allowed: false, reason: 'quota' })).err;
ok(e.code === 'quota_exceeded' && /renews on next month\./.test(e.message), 'no period end: the message says "next month"');
e = (await refusedWith({ allowed: false, reason: 'something-new' })).err;
ok(e.code === 'quota_exceeded', 'any other refusal reason is treated as the monthly allowance');

// ---- an allowed slot goes through
r = await refusedWith({ allowed: true, id: 7 });
ok(r.err === null && r.result?.insight?.status === 'ready', 'an allowed slot lets the request run');
r = await refusedWith(null);
ok(r.err === null && r.result?.insight?.status === 'ready', 'no slot at all (nothing to enforce) lets the request run');

console.log(`\n${pass} checks passed`);
