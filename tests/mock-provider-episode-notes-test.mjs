// The mock AI provider (server/ai/mock.js): the episode_notes answer (summary, outline, one takeaway, no quotes), built from
// the transcript's own lines and line numbers.
import assert from 'node:assert/strict';
const { mockProvider } = await import(new URL('../server/ai/mock.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const text = [
  '[1] 0:05 Alice: Welcome to the show. Today we talk about bees.',
  '[2] 0:20 Bob: Bees keep the hive warm in winter by huddling together.',
  '[3] 1:10 Alice: Thanks for listening.',
].join('\n');
const p = mockProvider();
const run = async (task) => (await p.complete({ task, messages: [{ role: 'user', content: text }] }));

const { json: notes, model } = await run('episode_notes');
ok(model === 'mock', 'the answer says it came from the mock model');
ok(notes.summary.startsWith('[Mock] '), 'the summary is marked as a mock one');
ok(notes.outline.length === 1 && notes.outline[0].title === 'Start' && notes.outline[0].start_ref === 1, 'the outline is one entry starting at line 1');
ok(notes.takeaways.length === 1 && notes.takeaways[0].refs.join() === '2', 'the takeaway cites line 2');
ok(Array.isArray(notes.quotes) && notes.quotes.length === 0, 'no quotes are offered');
ok(text.includes(notes.takeaways[0].text), 'the takeaway text is words really said in the transcript');

console.log(`\n${pass} checks passed`);
