// The detailed-summary and keyword-expansion schemas and hints in server/ai/prompts.js.
// DETAILED_SCHEMA is sections of headed points with refs, EXPAND_SCHEMA is one list of keywords, and detailedInstructions() names a hint that fits the recording type.
import assert from 'node:assert/strict';
const P = await import(new URL('../server/ai/prompts.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const sec = P.DETAILED_SCHEMA.properties.sections;
ok(sec.type === 'array' && sec.items.type === 'object', 'the detailed summary is a list of sections');
ok(Object.keys(sec.items.properties).join() === 'heading,points', 'each section has a heading and points');
const pt = sec.items.properties.points.items;
ok(Object.keys(pt.properties).join() === 'text,refs' && pt.properties.refs.items.type === 'integer', 'each point is text plus integer line refs');
ok(P.EXPAND_SCHEMA.required.join() === 'keywords' && P.EXPAND_SCHEMA.properties.keywords.items.type === 'string', 'keyword expansion returns one list of strings');
ok(P.EXPAND_SCHEMA.additionalProperties === false, 'keyword expansion allows nothing else');

ok(/Overview, Main Discussion/.test(P.detailedInstructions('general')), 'a general recording gets the general headings');
ok(/Context, Discussion, Decisions, Next Steps/.test(P.detailedInstructions('meeting')), 'a meeting gets meeting headings');
ok(/one section per topic taught/.test(P.detailedInstructions('lecture')), 'a lecture is sectioned by topic taught');
ok(P.detailedInstructions('no-such-type') === P.detailedInstructions('general'), 'an unknown type falls back to the general hint');
ok(/3–6 sections/.test(P.detailedInstructions('podcast')) && /2–6 points/.test(P.detailedInstructions('podcast')), 'the size of the summary is always stated');
console.log(`\n${pass} checks passed`);
