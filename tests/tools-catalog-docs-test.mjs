// The Create tools catalog guide (docs/modules/create-tools-catalog.md) against the code (server/ai/tools.js):
// every tool has a section and appears in the list, the list names no tool that does not exist, every plan status is
// described, and each tool's task name is its own key. Read-only; fails when a tool is added or renamed without the guide.
//   node tests/tools-catalog-docs-test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARTIFACT_KINDS, TOOLS, PLAN_STATUSES } from '../server/ai/tools.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const doc = readFileSync(new URL('../docs/modules/create-tools-catalog.md', import.meta.url), 'utf8');

// the sentence "The tools are: `a`, `b` … (`ARTIFACT_KINDS`)."
const list = /The tools are: ([^\n]*?) \(`ARTIFACT_KINDS`\)/.exec(doc);
ok(!!list, 'the guide has a "The tools are: …" list that names ARTIFACT_KINDS');
const listed = [...list[1].matchAll(/`([a-z_]+)`/g)].map((m) => m[1]);
ok(new Set(listed).size === listed.length, 'no tool is listed twice');
ok(listed.join() === ARTIFACT_KINDS.join(), 'the list matches ARTIFACT_KINDS, in the same order');

// a heading may cover two tools: "## `flashcards` and `quiz`"
const headings = new Set([...doc.matchAll(/^##+ .*$/gm)].flatMap((h) => [...h[0].matchAll(/`([a-z_]+)`/g)].map((m) => m[1])));
for (const k of ARTIFACT_KINDS) ok(headings.has(k), `${k}: has its own section`);
const stray = [...headings].filter((h) => !ARTIFACT_KINDS.includes(h));
ok(stray.length === 0, `no section is named after a tool that does not exist${stray.length ? ' (' + stray.join(', ') + ')' : ''}`);

for (const s of PLAN_STATUSES) ok(doc.includes(s), `plan status "${s}" is described`);

// the code side of the same contract
ok(ARTIFACT_KINDS.length === 11 && new Set(ARTIFACT_KINDS).size === 11, 'there are eleven tools, each once');
for (const k of ARTIFACT_KINDS) {
  const t = TOOLS[k];
  ok(t.task === k, `${k}: its task name is its own key`);
  ok(typeof t.instructions === 'function' && typeof t.validate === 'function' && t.schema && typeof t.schema === 'object', `${k}: has instructions, a validator and a schema`);
}
ok(['flashcards', 'quiz'].every((k) => typeof TOOLS[k].itemsKey === 'string'), 'flashcards and quiz name the list their items live in');
ok(ARTIFACT_KINDS.filter((k) => TOOLS[k].engine != null).join() === 'study_guide,flashcards,quiz', 'only the three study tools use a study engine');

console.log(`\n${pass} checks passed`);
