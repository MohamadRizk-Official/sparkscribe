// How much AI budget an action reserves before it runs (server/ai/service.js estimateMicrousd): the expected output
// size per feature, the extra for study tools, and what odd input (negative tokens, unknown or non-string feature) does.
import assert from 'node:assert/strict';
const { estimateMicrousd } = await import(new URL('../server/ai/service.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// With no prompt, only the expected output is reserved: output tokens x 0.5 µ$.
ok(estimateMicrousd('overview', 0) === 450, 'an overview with no prompt reserves 900 expected output tokens (450 µ$)');
ok(estimateMicrousd('detailed_summary', 0) === 900, 'a detailed summary reserves 1,800 expected output tokens');
ok(estimateMicrousd('notes', 0) === 1100, 'notes reserve 2,200 expected output tokens');
ok(estimateMicrousd('insights', 0) === 900, 'insights reserve 1,800 expected output tokens');
ok(estimateMicrousd('ask', 0) === 200, 'a question reserves 400 expected output tokens');

// Input is charged at 0.1 µ$ per token and rounded.
ok(estimateMicrousd('ask', 1000) === 300, '1,000 prompt tokens add 100 µ$');
ok(estimateMicrousd('ask', 5) === 201, 'half a µ$ of input rounds up (200.5 becomes 201)');
ok(Number.isInteger(estimateMicrousd('notes', 12345)), 'the estimate is always a whole number');

// Study tools write a knowledge map first, so flashcards and quizzes reserve 9,000 output tokens.
ok(estimateMicrousd('tool:flashcards', 0) === 4500, 'flashcards reserve 9,000 expected output tokens');
ok(estimateMicrousd('tool:quiz', 0) === 4500, 'a quiz reserves 9,000 expected output tokens');
ok(estimateMicrousd('tool:quiz:g2', 0) === 4500, 'the engine suffix on a quiz does not change the reservation');
ok(estimateMicrousd('tool:study_guide', 0) === 1500, 'other tools fall back to the 3,000-token default');

// A feature that ends in a known action name is estimated as that action.
ok(estimateMicrousd('quiz:grade', 0) === 75, 'grading a quiz answer reserves only 150 output tokens');
ok(estimateMicrousd('flashcards:grade', 0) === 75, 'the last part of the feature name decides, so any ":grade" is small');

// Odd input.
ok(estimateMicrousd('something-new', 0) === 1500, 'an unknown feature reserves the 3,000-token default');
ok(estimateMicrousd('ask', -500) === estimateMicrousd('ask', 0), 'negative prompt tokens are treated as zero');
ok(estimateMicrousd(undefined, 0) === 1500, 'a missing feature name reserves the default instead of throwing');
ok(estimateMicrousd(42, 0) === 1500, 'a non-string feature name is read as text');
console.log(`${pass} checks passed`);
