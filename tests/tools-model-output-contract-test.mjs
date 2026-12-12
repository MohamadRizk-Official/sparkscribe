// What every Create tool in server/ai/tools.js promises the rest of the server, for all tools at once: each has a name for the
// model call, a schema, instructions that read as finished text, and a validator (and optional tidy-up step) that survives a
// model answer with nothing in it, with fields set to null, and reports a count of dropped items.
import assert from 'node:assert/strict';
const { TOOLS, ARTIFACT_KINDS, normalizeSettings } = await import(new URL('../server/ai/tools.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const segments = [
  { id: 0, start: 0, end: 5, speaker: 'Speaker 1', text: 'Hello there everyone.' },
  { id: 1, start: 6, end: 9, speaker: 'Speaker 1', text: 'We begin now.' },
];
const ctxFor = (kind) => ({ settings: normalizeSettings(kind, {}).settings, transcriptText: 'Hello there everyone. We begin now.', minutes: 30, count: 10, dominant: null, recordingType: 'lecture' });

ok(ARTIFACT_KINDS.length >= 11 && ARTIFACT_KINDS.join() === Object.keys(TOOLS).join(), 'the list of kinds is exactly the tools, in order');

for (const kind of ARTIFACT_KINDS) {
  const tool = TOOLS[kind];
  ok(typeof tool.task === 'string' && tool.task.length > 0 && !/\s/.test(tool.task), `${kind}: has a model-call name without spaces`);
  ok(tool.schema && typeof tool.schema === 'object' && tool.schema.type === 'object', `${kind}: has an object schema for the model's answer`);
  const text = tool.instructions(ctxFor(kind));
  ok(typeof text === 'string' && text.trim().length > 200, `${kind}: instructions are a real block of text`);
  ok(!/undefined|\[object|\$\{|NaN/.test(text), `${kind}: instructions have no leftover template holes`);
  ok(typeof tool.validate === 'function', `${kind}: has a validator`);
  for (const [label, content] of [['an empty answer', {}], ['null fields', { topics: null, definitions: null, tasks: null, outline: null, sections: null, cards: null, questions: null, points: null }]]) {
    let dropped, threw = null;
    try {
      dropped = tool.validate(structuredClone(content), segments, ctxFor(kind));
      tool.after?.(structuredClone(content), segments, ctxFor(kind));
    } catch (e) { threw = e; }
    ok(!threw && Number.isInteger(dropped) && dropped === 0, `${kind}: ${label} is accepted and drops nothing${threw ? ` (threw: ${threw.message})` : ''}`);
  }
}
console.log(`${pass} checks passed`);
