// Focused Review follow-up requests (service.js generateFollowups): what is refused before any AI call is reserved, and the 30-per-quiz ceiling.
// In-memory store and the mock provider; one quiz is written once and reused, then its follow-ups are set to one short of full and to full.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const quiet = console.log;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; quiet('ok -', msg); };
console.log = (...a) => { if (!String(a[0]).startsWith('[ai-usage]')) quiet(...a); };
const fails = async (p) => { try { await p; return null; } catch (e) { return e; } };

const lines = [
  'Today we cover the cell membrane, which is a phospholipid bilayer.',
  'A phospholipid has a head that likes water and tails that avoid water.',
  'The bilayer forms because the tails hide from water inside the membrane.',
  'Proteins in the membrane let some molecules through and keep others out.',
].map((t, i) => ({ s: i * 30, e: i * 30 + 25, sp: 'Speaker 1', t }));
const U = '11111111-1111-4111-8111-111111111111';
const T = '22222222-2222-4222-8222-222222222222';
const db = memoryStore({ userId: U });
db.seed({ id: T, user_id: U, title: 'Cell membrane', duration_seconds: 120, transcript_text: 'x', segments: lines, recording_type: 'lecture' });
db.plan = 'bolt';
const quiz = (await svc.generateArtifact(db, { transcriptionId: T, kind: 'quiz' })).artifact;
const stored = () => db._a.find((a) => a.id === quiz.id);
const concepts = quiz.content.map.concepts;
const own = concepts[0].id;
const args = (over = {}) => ({ transcriptionId: T, artifactId: quiz.id, conceptIds: [own], userId: U, ...over });
const reserved = () => db._ai.length;

// ---- refused before anything is reserved
let n = reserved();
let e = await fails(svc.generateFollowups(db, args({ conceptIds: 'all of them' })));
ok(e?.status === 400 && e.code === 'bad_request' && /Choose what to practise/.test(e.message) && reserved() === n, 'concept ids that are not a list: "Choose what to practise first."');
e = await fails(svc.generateFollowups(db, args({ conceptIds: [] })));
ok(e?.code === 'bad_request' && reserved() === n, 'an empty list is refused the same way');
e = await fails(svc.generateFollowups(db, args({ conceptIds: ['no-such-concept', 'another'] })));
ok(e?.status === 400 && /aren't in this quiz/.test(e.message) && reserved() === n, 'ids that name no concept of the quiz: "Those concepts aren\'t in this quiz."');
e = await fails(svc.generateFollowups(db, args({ conceptIds: ['x'.repeat(5000)] })));
ok(e?.code === 'bad_request' && reserved() === n, 'an enormous id is cut to 20 characters and then matches nothing');

const quizRow = stored();
const saved = quizRow.content.map;
quizRow.content.map = { ...saved, concepts: saved.concepts.map((c) => (c.id === own ? { ...c, clarity: 'unreliable' } : c)) };
e = await fails(svc.generateFollowups(db, args()));
ok(e?.code === 'bad_request' && reserved() === n, 'a concept the map marks unreliable cannot be practised');
quizRow.content.map = saved;
const noMap = db.seedArtifact({ transcription_id: T, kind: 'quiz', settings_key: 'older', content: { questions: [] }, source_version: 1 });
e = await fails(svc.generateFollowups(db, args({ artifactId: noMap.id })));
ok(e?.status === 404 && e.code === 'not_found' && /can't be reviewed by concept/.test(e.message), 'a quiz written without a concept map cannot be reviewed by concept (404)');
quizRow.status = 'generating';
e = await fails(svc.generateFollowups(db, args()));
ok(e?.status === 404 && reserved() === n, 'a quiz that is not ready is treated as missing');
quizRow.status = 'ready';

// the plan comes first: a free account gets the plan message even for a request that is wrong in other ways
db.plan = 'free';
e = await fails(svc.generateFollowups(db, args({ conceptIds: [] })));
ok(e?.status === 403 && e.code === 'plan_required' && reserved() === n, 'a request that needs a higher plan is refused for the plan, before its other mistakes are looked at');
db.plan = 'bolt';

// ---- the ceiling: one short of full still has room, for exactly one more
const sa = { concept: own, type: 'short_answer', question: 'Placeholder follow-up question number?', answer: 'x', accept: [], refs: [0], followup: true };
quizRow.content.followups = Array.from({ length: svc.MAX_FOLLOWUPS - 1 }, (_, i) => ({ ...sa, question: `Placeholder follow-up question number ${i}?` }));
const r = await svc.generateFollowups(db, args());
const total = stored().content.followups.length;
ok(r.added === 1 && total === svc.MAX_FOLLOWUPS - 1 + r.added && total <= svc.MAX_FOLLOWUPS, `with 29 follow-ups already, exactly one more is added, however many the model wrote; the quiz never holds more than ${svc.MAX_FOLLOWUPS}`);
ok(r.artifact.content.followups.length === total, 'the quiz returned to the page holds the same follow-ups as the stored one');
quizRow.content.followups = Array.from({ length: svc.MAX_FOLLOWUPS }, (_, i) => ({ ...sa, question: `Placeholder follow-up question number ${i}?` }));
n = reserved();
e = await fails(svc.generateFollowups(db, args()));
ok(e?.status === 409 && e.code === 'limit' && reserved() === n && stored().content.followups.length === svc.MAX_FOLLOWUPS, 'at exactly 30 the request is a 409 limit with nothing reserved and nothing added');
ok(svc.MAX_FOLLOWUPS === 30, 'the ceiling is 30 follow-ups per quiz');
console.log = quiet;
console.log(`\n${pass} checks passed`);
