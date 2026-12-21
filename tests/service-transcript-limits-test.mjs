// Which recordings the AI service (server/ai/service.js) will work on at all, with the in-memory store: one far too long to analyse is
// refused with 422 too_long before any model is called or any usage reserved, and getState on a recording that is not there is 404
// not_found while one with nothing generated yet says so.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const refused = async (p) => { try { await p; } catch (e) { return e; } return null; };

const db = memoryStore();
const SHORT = '11111111-2222-4333-8444-555555555555';
const HUGE = '22222222-2222-4333-8444-555555555555';
const NONE = '99999999-2222-4333-8444-555555555555';
db.seed({ id: SHORT, title: 'Short', duration_seconds: 60, transcript_text: 'x', segments: [{ s: 0, e: 5, sp: 'Speaker 1', t: 'Just one short line.' }] });
// about 2.3 million characters, which the service counts as more than 600,000 tokens
const chunk = 'word '.repeat(150_000);
db.seed({ id: HUGE, title: 'Huge', duration_seconds: 90_000, transcript_text: 'x', segments: [0, 1, 2].map((i) => ({ s: i * 100, e: i * 100 + 90, sp: 'Speaker 1', t: chunk })) });

for (const [what, call] of [
  ['a detailed summary', () => svc.generate(db, { transcriptionId: HUGE, kind: 'detailed_summary' })],
  ['an answer in Ask', () => svc.askTranscript(db, { transcriptionId: HUGE, question: 'What is this about?' }, () => {})],
  ['a study map', () => svc.prepareStudyMap(db, { transcriptionId: HUGE })],
]) {
  const err = await refused(call());
  ok(err && err.status === 422 && err.code === 'too_long', `${what} on a recording of more than 600,000 tokens is refused with 422 too_long`);
}

const missing = await refused(svc.getState(db, NONE));
ok(missing && missing.status === 404 && missing.code === 'not_found', 'getState for a recording that does not exist (or is not yours) is 404 not_found');

const state = await svc.getState(db, SHORT);
ok(state && Array.isArray(state.insights) && Array.isArray(state.questions) && Array.isArray(state.artifacts), 'getState lists insights, saved questions and artifacts');
ok(state.insights.length === 0 && state.questions.length === 0 && state.artifacts.length === 0, 'a recording with nothing generated yet has all three lists empty');

// the study map built ahead of time is internal: it is stored, but never shown as a result
db.seedArtifact({ transcription_id: SHORT, kind: 'study_map', settings_key: 'g2', content: { concepts: [] } });
db.seedArtifact({ transcription_id: SHORT, kind: 'flashcards', settings_key: 'k1', content: { cards: [] }, settings: { count: 5 } });
const withArtifacts = await svc.getState(db, SHORT);
ok(withArtifacts.artifacts.length === 1 && withArtifacts.artifacts[0].kind === 'flashcards', 'getState hides the study map and lists the flashcards');
ok(withArtifacts.artifacts[0].settingsKey === 'k1' && withArtifacts.artifacts[0].settings.count === 5 && withArtifacts.artifacts[0].status === 'ready', 'a listed result carries its settings, settings key and status');

console.log(`${pass} checks passed`);
