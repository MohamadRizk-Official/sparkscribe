// generate() in server/ai/service.js for a detailed summary, with the in-memory store and the mock provider: sections are grounded and kept in order, the speaker table is added, a second request is served from storage, and bad requests are refused with their codes.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const refused = async (p) => { try { await p; } catch (e) { return e; } return null; };
const quiet = async (fn) => { const log = console.log; console.log = (...a) => { if (!String(a[0]).startsWith('[ai-usage]')) log(...a); }; try { return await fn(); } finally { console.log = log; } };

const lines = [
  ['Speaker 1', 'Okay, let us start. Today we need to settle the subscription price and the launch date.'],
  ['Speaker 2', 'I think we could charge nine ninety nine, but that might be too high for students.'],
  ['Speaker 1', 'After the survey results, we agreed the price will be seven ninety nine per month.'],
];
const db = memoryStore();
const T = '11111111-2222-4333-8444-555555555555';
db.seed({ id: T, title: 'Pricing', duration_seconds: 200, transcript_text: 'x', segments: lines.map(([sp, t], i) => ({ s: i * 50, e: i * 50 + 45, sp, t })) });

const a = await quiet(() => svc.generate(db, { transcriptionId: T, kind: 'detailed_summary' }));
ok(a.insight.kind === 'detailed_summary' && a.insight.status === 'ready' && a.cached === false, 'a detailed summary is generated and ready');
const { sections, speakers } = a.insight.content;
ok(sections.length >= 1 && sections.every((s) => s.heading && s.points.length > 0), 'every section has a heading and at least one point');
ok(sections.every((s) => s.points.every((p) => p.refs.length > 0 && p.refs.every((r) => Number.isInteger(r) && r >= 0 && r < lines.length))), 'every point cites real lines of the recording');
ok(Object.keys(speakers).length === 2 && Object.values(speakers).map((s) => s.name).sort().join() === 'Speaker 1,Speaker 2', 'the speaker table lists both speakers by name');
ok(a.insight.content.basis.n === lines.length, 'the basis records how many lines it was written from');
ok(a.dropped === 0, 'nothing had to be dropped from a well-grounded answer');

const again = await quiet(() => svc.generate(db, { transcriptionId: T, kind: 'detailed_summary' }));
ok(again.cached === true, 'a second request is served from storage');
ok(JSON.stringify(again.insight.content) === JSON.stringify(a.insight.content), '…with the same content');

const bad = await refused(svc.generate(db, { transcriptionId: T, kind: 'bogus' }));
ok(bad && bad.status === 400 && bad.code === 'bad_request', 'an unknown kind is refused with 400 bad_request');
const missing = await refused(svc.generate(db, { transcriptionId: '99999999-2222-4333-8444-555555555555', kind: 'overview' }));
ok(missing && missing.status === 404 && missing.code === 'not_found', 'a recording that does not exist (or is not yours) gives 404 not_found');
db.seed({ id: 'aaaaaaaa-2222-4333-8444-555555555555', title: 'Empty', duration_seconds: 0, transcript_text: '', segments: [] });
const empty = await refused(svc.generate(db, { transcriptionId: 'aaaaaaaa-2222-4333-8444-555555555555', kind: 'overview' }));
ok(empty && empty.status === 422 && empty.code === 'empty', 'a recording with no text gives 422 empty');
console.log(`\n${pass} checks passed`);
