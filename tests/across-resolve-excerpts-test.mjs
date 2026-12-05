// Saved Across results (server/ai/across.js resolveItem) and study-map excerpts (server/ai/studymap.js excerptIds).
import assert from 'node:assert/strict';
const A = await import(new URL('../server/ai/across.js', import.meta.url).href);
const M = await import(new URL('../server/ai/studymap.js', import.meta.url).href);

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

// excerptIds: cited lines plus `pad` lines each side, only lines that exist, in order
const segs = Array.from({ length: 10 }, (_, id) => ({ id }));
eq(M.excerptIds([{ refs: [0] }], segs), [0, 1, 2, 3], 'the default padding is 3 lines, cut off at the first line');
eq(M.excerptIds([{ refs: [9] }], segs, 1), [8, 9], 'padding is cut off at the last line');
eq(M.excerptIds([{ refs: [2] }, { refs: [3] }], segs, 0), [2, 3], 'padding 0 gives exactly the cited lines');
eq(M.excerptIds([{ refs: [3] }, { refs: [4] }], segs, 1), [2, 3, 4, 5], 'overlapping excerpts are merged without repeats');
eq(M.excerptIds([{}, { refs: [99] }], segs), [], 'concepts with no lines, or lines that do not exist, add nothing');
eq(M.excerptIds([], segs), [], 'no concepts give no lines');
eq(M.excerptIds([{ refs: [5] }], []), [], 'no transcript lines give no lines');

// across limits
eq([A.MIN_RECORDINGS, A.ASK_MAX_RECORDINGS, A.GUIDE_MAX_RECORDINGS, A.EXCERPT_BUDGET], [2, 12, 10, 9000], 'Across needs 2 recordings; Ask takes up to 12, the guide up to 10; 9000 excerpt tokens');

// resolveItem
// the basis is { n, text, parts }: how many lines, a hash of the words and a hash of who said what
const B1 = { n: 3, text: 'a', parts: 'x' };
const B2 = { n: 3, text: 'a', parts: 'y' };
const row = { id: 'r1', kind: 'ask', question: 'Q?', created_at: 't', content: { answer: 'x', refs: [{ label: 'A', title: 'Old' }] }, sources: [{ label: 'A', id: 'u1', version: 1, basis: B1, title: 'Old title', speakers: { 'A.S1': 'Ann' } }] };
const live = (over) => new Map([['u1', { title: 'New title', version: 1, segments: [], basis: B1, ...over }]]);

let r = A.resolveItem(row, live());
eq(r.recordings, [{ label: 'A', id: 'u1', title: 'New title', createdAt: null, status: 'current' }], 'an unchanged recording is "current" and shows its current title');
eq(r.content.refs, [{ label: 'A', title: 'New title', available: true }], 'source links take the current title and stay available');
eq([r.id, r.kind, r.question, r.createdAt], ['r1', 'ask', 'Q?', 't'], 'the row id, kind, question and time are carried over');

r = A.resolveItem(row, live({ version: 2, basis: B2 }));
eq(r.recordings[0].status, 'edited', 'a recording whose version and speaker basis both changed is "edited"');
r = A.resolveItem(row, live({ version: 2 }));
eq(r.recordings[0].status, 'current', 'a new version with the same who-said-what basis is still "current"');

r = A.resolveItem(row, new Map());
eq([r.recordings[0].status, r.recordings[0].title, r.content.refs[0].available], ['deleted', 'Old title', false], 'a deleted recording keeps its saved title and its link is unavailable');

r = A.resolveItem({ id: 'r2', sources: [], content: null }, new Map());
eq([r.question, r.content, r.recordings], [null, {}, []], 'a row with no sources and no content resolves to empty parts');
console.log(`\n${pass} checks passed`);
