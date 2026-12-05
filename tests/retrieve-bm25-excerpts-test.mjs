// Ask retrieval scoring and prompt lines (server/ai/retrieve.js): bm25, formatExcerpts, needsRetrieval, selectContext with no match.
import assert from 'node:assert/strict';
const R = await import(new URL('../server/ai/retrieve.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

const chunks = [{ text: 'inflation prices rise' }, { text: 'cats purr loudly' }, { text: 'inflation inflation inflation everywhere and more' }];
const terms = new Map([['inflation', 1]]);
const scores = R.bm25(chunks, terms);
ok(scores.length === 3, 'bm25 gives one score per chunk');
ok(scores[1] === 0, 'a chunk with none of the terms scores 0');
ok(scores[0] > 0 && scores[2] > 0, 'chunks that contain the term score above 0');
ok(scores[2] > scores[0], 'a chunk that repeats the term scores higher than one that says it once');
eq(R.bm25(chunks, new Map([['zzz', 1]])), [0, 0, 0], 'terms found nowhere score every chunk 0');
eq(R.bm25([], terms), [], 'no chunks give no scores');
const half = R.bm25(chunks, new Map([['inflation', 0.5]]));
ok(Math.abs(half[0] / scores[0] - 0.5) < 1e-9 && Math.abs(half[2] / scores[2] - 0.5) < 1e-9, 'a term weight scales the score linearly');

const segs = [0, 1, 2, 3, 4].map((i) => ({ id: i, start: i * 5, end: i * 5 + 5, speaker: 'S1', text: 'line ' + i }));
eq(R.formatExcerpts(segs, [0, 1, 3, 4]), '[0] 0:00 S1: line 0\n[1] 0:05 S1: line 1\n…\n[3] 0:15 S1: line 3\n[4] 0:20 S1: line 4', 'excerpts show "…" where lines were skipped');
eq(R.formatExcerpts(segs, []), '', 'no ids give an empty string');
eq(R.formatExcerpts(segs, [2], (s) => s.text.toUpperCase()), 'LINE 2', 'a custom line formatter can be passed');
eq(R.formatExcerpts(segs, [0, 1, 2]).includes('…'), false, 'consecutive lines have no gap marker');

ok(R.FULL_CONTEXT_TOKENS === 7000 && R.CONTEXT_BUDGET_TOKENS === 6000, 'the full-context limit is 7000 tokens and the retrieval budget 6000');
ok(R.needsRetrieval(segs) === false, 'a short transcript is sent whole');
eq(R.selectContext(segs, { question: 'what?' }), { mode: 'full', ids: [0, 1, 2, 3, 4] }, 'a short transcript is selected in full, in order');
const big = Array.from({ length: 600 }, (_, i) => ({ id: i, start: i * 5, end: i * 5 + 5, speaker: 'S1', text: 'word '.repeat(30) + i }));
ok(R.needsRetrieval(big) === true, 'a long transcript needs retrieval');
const none = R.selectContext(big, { question: 'zzzz' });
ok(none.mode === 'retrieval' && none.ids.length === 0, 'a question that matches nothing selects no lines');
console.log(`\n${pass} checks passed`);
