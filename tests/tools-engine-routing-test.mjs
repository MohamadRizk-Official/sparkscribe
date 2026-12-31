// Which generation path each Create tool takes in server/ai/service.js generateArtifact: tools with an `engine` of 3 go
// through studyrun.js (the study map, then items); every other tool takes the single-call path. A tool that lists an
// `itemsKey` (cards / questions) must be engine 3: the single-call path's "coverage pass" for items (fillCoverage) only runs
// for a tool that has an itemsKey, so it is reachable only if such a tool ever lacks engine 3.
import assert from 'node:assert/strict';
const { TOOLS } = await import(new URL('../server/ai/tools.js', import.meta.url).href);
const { STUDY_ENGINE_3 } = await import(new URL('../server/ai/studymap.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

ok(STUDY_ENGINE_3 === 3, 'the study engine constant is 3');
for (const name of ['study_guide', 'flashcards', 'quiz']) ok(TOOLS[name].engine === STUDY_ENGINE_3, `${name} runs on study engine 3`);

const withItems = Object.entries(TOOLS).filter(([, t]) => t.itemsKey);
ok(withItems.map(([k, t]) => `${k}:${t.itemsKey}`).sort().join() === 'flashcards:cards,quiz:questions', 'only flashcards (cards) and quiz (questions) list an itemsKey');
ok(withItems.every(([, t]) => t.engine === 3), 'every tool with an itemsKey runs on engine 3');

const engine3 = Object.entries(TOOLS).filter(([, t]) => t.engine === 3).map(([k]) => k).sort();
ok(engine3.join() === 'flashcards,quiz,study_guide', 'exactly three tools use engine 3');

const single = Object.entries(TOOLS).filter(([, t]) => !t.engine);
ok(single.length === Object.keys(TOOLS).length - 3, 'every other tool takes the single-call path');
ok(single.every(([, t]) => typeof t.validate === 'function' && t.schema && typeof t.instructions === 'function' && t.task), 'each single-call tool has a task, schema, instructions and validate');
console.log(`\n${pass} checks passed`);
