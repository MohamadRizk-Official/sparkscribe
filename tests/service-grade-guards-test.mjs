// Short-answer grading guards (server/ai/service.js gradeShortAnswer): refused before any AI is called or any usage is reserved.
import assert from 'node:assert/strict';
const svc = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

// a database stand-in that records every call: the guards must reject before anything but listArtifacts is used
const calls = [];
const dbWith = (artifacts) => new Proxy({}, {
  get: (_, name) => async (...args) => { calls.push(name); if (name === 'listArtifacts') return artifacts; throw new Error(`unexpected db call: ${String(name)}`); },
});
const rejects = async (promise) => { try { await promise; return null; } catch (e) { return e; } };

let e = await rejects(svc.gradeShortAnswer(dbWith([]), { transcriptionId: 't', artifactId: 'a', index: 0, answer: '   ' }));
ok(e?.status === 400 && e.code === 'bad_request' && /Type an answer/.test(e.message), 'a blank answer is refused with 400 "Type an answer first."');
ok(calls.length === 0, 'a blank answer is refused before the database is read');

e = await rejects(svc.gradeShortAnswer(dbWith([]), { transcriptionId: 't', artifactId: 'a', index: 0, answer: 'photosynthesis' }));
ok(e?.status === 404 && e.code === 'not_found', 'a quiz that does not exist is refused with 404');

const quiz = (over) => ({ id: 'a', kind: 'quiz', status: 'ready', content: { questions: [{ type: 'multiple_choice', question: 'Q1' }, { type: 'short_answer', question: 'Q2', answer: 'x' }], followups: [{ type: 'multiple_choice' }] }, ...over });
e = await rejects(svc.gradeShortAnswer(dbWith([quiz()]), { transcriptionId: 't', artifactId: 'a', index: 0, answer: 'x' }));
ok(e?.status === 404, 'a question that is not a short answer cannot be graded');
e = await rejects(svc.gradeShortAnswer(dbWith([quiz()]), { transcriptionId: 't', artifactId: 'a', index: 2, answer: 'x' }));
ok(e?.status === 404, 'follow-up questions are counted after the quiz\'s own (index 2 is the first follow-up)');
e = await rejects(svc.gradeShortAnswer(dbWith([quiz()]), { transcriptionId: 't', artifactId: 'a', index: 99, answer: 'x' }));
ok(e?.status === 404, 'an index past the end is refused');
e = await rejects(svc.gradeShortAnswer(dbWith([quiz({ status: 'failed' })]), { transcriptionId: 't', artifactId: 'a', index: 1, answer: 'x' }));
ok(e?.status === 404, 'a quiz that is not ready is treated as missing');
e = await rejects(svc.gradeShortAnswer(dbWith([quiz({ kind: 'flashcards' })]), { transcriptionId: 't', artifactId: 'a', index: 1, answer: 'x' }));
ok(e?.status === 404, 'only quiz artifacts can be graded against');
e = await rejects(svc.gradeShortAnswer(dbWith([quiz()]), { transcriptionId: 't', artifactId: 'other', index: 1, answer: 'x' }));
ok(e?.status === 404, 'the artifact id must match');
ok(calls.every((c) => c === 'listArtifacts'), 'only the quiz list was read; no usage was reserved and no model was called');
console.log(`\n${pass} checks passed`);
