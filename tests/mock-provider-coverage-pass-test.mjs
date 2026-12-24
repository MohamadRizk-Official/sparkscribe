// The mock AI provider (server/ai/mock.js) for the study coverage pass: the "<task>:fill" call returns items for exactly the
// concepts it is asked about, and AI_MOCK_UNCOVERED=1 makes the first flashcards / quiz call leave concept c1 out so that pass runs.
import assert from 'node:assert/strict';
const { mockProvider } = await import(new URL('../server/ai/mock.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const transcript = [
  '[1] 0:05 Alice: Photosynthesis converts light into chemical energy inside the chloroplast.',
  '[2] 0:20 Bob: The light reactions happen in the thylakoid membranes.',
  '[3] 1:10 Alice: The second stage builds sugar from carbon dioxide.',
].join('\n');
const p = mockProvider();
const call = async (task, extra = '') => (await p.complete({ task, messages: [{ role: 'user', content: transcript + extra }] })).json;
const asking = (ids) => `\n<concepts>\n${JSON.stringify(ids.map((id) => ({ id })), null, 1)}\n</concepts>`;

delete process.env.AI_MOCK_UNCOVERED;
const full = await call('flashcards');
ok(full.cards.some((c) => c.concept === 'c1'), 'a normal flashcards call includes concept c1');

const fillC1 = await call('flashcards:fill', asking(['c1']));
ok(fillC1.cards.length > 0 && fillC1.cards.every((c) => c.concept === 'c1'), 'a flashcards fill call for c1 returns only c1 cards');
ok(fillC1.cards.length === full.cards.filter((c) => c.concept === 'c1').length, 'it returns every c1 card the full call wrote');

const fillNone = await call('flashcards:fill', asking(['c99']));
ok(Array.isArray(fillNone.cards) && fillNone.cards.length === 0, 'a concept the mock has no card for gives an empty list');

const fillQuiz = await call('quiz:fill', asking(['c2']));
ok(Array.isArray(fillQuiz.questions) && fillQuiz.questions.length > 0 && fillQuiz.questions.every((q) => q.concept === 'c2'), 'a quiz fill call returns "questions", only for c2');
ok(!('cards' in fillQuiz), 'a quiz fill call has no "cards" key');

process.env.AI_MOCK_UNCOVERED = '1';
const gap = await call('flashcards');
ok(gap.cards.length > 0 && gap.cards.every((c) => c.concept !== 'c1'), 'with AI_MOCK_UNCOVERED=1 the first flashcards call leaves c1 out');
const gapQ = await call('quiz');
ok(gapQ.questions.length > 0 && gapQ.questions.every((q) => q.concept !== 'c1'), 'with AI_MOCK_UNCOVERED=1 the first quiz call leaves c1 out');
const stillFill = await call('flashcards:fill', asking(['c1']));
ok(stillFill.cards.length > 0, 'the fill call still returns c1 cards, so the coverage pass can repair the gap');
delete process.env.AI_MOCK_UNCOVERED;
console.log(`${pass} checks passed`);
