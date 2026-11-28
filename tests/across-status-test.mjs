// collectionStatus (server/ai/across.js): what the "across recordings" page learns before anything is asked: the
// recordings in order with labels, and whether each has a current overview or study map. No AI is called; the
// database is a small stand-in.
//   node tests/across-status-test.mjs
import assert from 'node:assert/strict';
import { collectionStatus, ASK_MAX_RECORDINGS, GUIDE_MAX_RECORDINGS, EXCERPT_BUDGET } from '../server/ai/across.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const row = (n, over = {}) => ({ id: id(n), title: `Talk ${n}`, created_at: `2026-0${n}-01T10:00:00Z`, duration_seconds: 600, content_version: 3, segments: [{ s: 0, e: 5, sp: 'Speaker 1', t: `Words from talk ${n}.` }], ...over });
const db = (rows, { insights = {}, arts = {} } = {}) => ({
  getTranscription: async (i) => rows.find((r) => r.id === i) || null,
  listInsights: async (i) => insights[i] || [],
  listArtifacts: async (i) => arts[i] || [],
});
const overview = (version) => ({ kind: 'overview', status: 'ready', source_version: version, content: { short_summary: 'Short.', key_points: [{ text: 'A point', refs: [0] }] } });
const studyMap = (version) => ({ status: 'ready', source_version: version, updated_at: '2026-01-01', content: { engine: 3, map: { concepts: [{ id: 'c1', name: 'x' }] }, speakers: {} } });

ok(ASK_MAX_RECORDINGS === 12 && GUIDE_MAX_RECORDINGS === 10 && EXCERPT_BUDGET === 9000, 'limits: 12 recordings to ask, 10 for a guide, 9000 tokens of passages');

// ---- ordering and labels
let s = await collectionStatus(db([row(1), row(2), row(3)]), [id(3), id(1), id(2)]);
ok(s.recordings.map((r) => r.label).join() === 'R1,R2,R3', 'labels run R1, R2, R3');
ok(s.recordings.map((r) => r.id).join() === [id(1), id(2), id(3)].join(), 'recordings are ordered by date, not by the order they were chosen in');
ok(s.limits.ask === 12 && s.limits.guide === 10, 'the limits are reported to the page');
const r1 = s.recordings[0];
ok(r1.title === 'Talk 1' && r1.createdAt === '2026-01-01T10:00:00Z' && r1.duration === 600 && r1.version === 3, 'each recording carries title, date, duration and version');
ok(Object.keys(r1).sort().join() === 'createdAt,duration,hasMap,hasSummary,id,label,title,version', 'and nothing else (no transcript text is sent)');
ok(!JSON.stringify(s).includes('Words from talk'), 'the transcript text is not in the status');

// same date: ordered by title
s = await collectionStatus(db([row(1, { title: 'Beta', created_at: '2026-01-01T10:00:00Z' }), row(2, { title: 'Alpha', created_at: '2026-01-01T10:00:00Z' })]), [id(1), id(2)]);
ok(s.recordings.map((r) => r.title).join() === 'Alpha,Beta', 'recordings from the same moment are ordered by title');

// ---- hasSummary / hasMap
s = await collectionStatus(db([row(1), row(2)]), [id(1), id(2)]);
ok(s.recordings.every((r) => r.hasSummary === false && r.hasMap === false), 'with nothing stored, neither flag is set');
s = await collectionStatus(db([row(1), row(2)], { insights: { [id(1)]: [overview(3)] }, arts: { [id(2)]: [studyMap(3)] } }), [id(1), id(2)]);
ok(s.recordings[0].hasSummary === true && s.recordings[0].hasMap === false, 'a current overview sets hasSummary only');
ok(s.recordings[1].hasSummary === false && s.recordings[1].hasMap === true, 'a current study map sets hasMap only');
s = await collectionStatus(db([row(1), row(2)], { insights: { [id(1)]: [overview(2)] }, arts: { [id(1)]: [studyMap(2)] } }), [id(1), id(2)]);
ok(s.recordings[0].hasSummary === false && s.recordings[0].hasMap === false, 'results made for an older version of the transcript do not count');
const pending = { ...overview(3), status: 'pending' };
s = await collectionStatus(db([row(1), row(2)], { insights: { [id(1)]: [pending] } }), [id(1), id(2)]);
ok(s.recordings[0].hasSummary === false, 'an overview that is not ready does not count');
const oldEngine = studyMap(3); oldEngine.content.engine = 2;
s = await collectionStatus(db([row(1), row(2)], { arts: { [id(1)]: [oldEngine] } }), [id(1), id(2)]);
ok(s.recordings[0].hasMap === false, 'a study map from an older engine does not count');

// ---- a failing lookup is "none", not an error
const flaky = db([row(1), row(2)]);
flaky.listInsights = async () => { throw new Error('boom'); };
flaky.listArtifacts = async () => { throw new Error('boom'); };
s = await collectionStatus(flaky, [id(1), id(2)]);
ok(s.recordings.length === 2 && s.recordings.every((r) => !r.hasSummary && !r.hasMap), 'when stored results cannot be read, the flags are false and the call still succeeds');

// ---- the same guards as asking
const err = async (p) => { try { await p; } catch (e) { return e; } return null; };
let e = await err(collectionStatus(db([row(1)]), [id(1)]));
ok(e?.status === 400 && /at least/.test(e.message), 'a single recording is refused');
e = await err(collectionStatus(db([row(1), row(2)]), [id(1), id(9)]));
ok(e?.status === 404 && e.code === 'not_found', 'a recording that is not in the library is refused');
const many = Array.from({ length: 13 }, (_, i) => row(i + 1, { created_at: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z` }));
e = await err(collectionStatus(db(many), many.map((r) => r.id)));
ok(e?.status === 400 && e.code === 'too_many', 'more than 12 recordings are refused');

console.log(`\n${pass} checks passed`);
