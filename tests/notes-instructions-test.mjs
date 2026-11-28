// notesInstructions and NOTE_TYPES (server/ai/prompts.js): the notes prompt for each kind of recording. Text only.
//   node tests/notes-instructions-test.mjs
import assert from 'node:assert/strict';
import { notesInstructions, NOTE_TYPES, NOTES_SCHEMA } from '../server/ai/prompts.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const KINDS = ['general', 'lecture', 'meeting', 'interview', 'podcast', 'voice_message'];
const texts = Object.fromEntries(KINDS.map((k) => [k, notesInstructions(k)]));

for (const k of KINDS) ok(/^Write NOTES for the transcript above/.test(texts[k]) && /key = true for at most about one item in three/.test(texts[k]), `${k}: the shared opening and the key-item rule are there`);
ok(new Set(Object.values(texts)).size === KINDS.length, 'every kind of recording gets its own wording');
ok(notesInstructions('nonsense') === texts.general && notesInstructions(undefined) === texts.general && notesInstructions(null) === texts.general, 'an unknown or missing type falls back to the general notes');

// every "Item types: a, b, c." list names only real note types, and each real type is offered by some kind
const offered = new Set();
for (const k of KINDS) {
  const m = texts[k].match(/Item types: ([a-z_, ]+)\./);
  ok(!!m, `${k}: lists its item types`);
  for (const t of m[1].split(',').map((s) => s.trim())) { ok(NOTE_TYPES.includes(t), `${k}: "${t}" is a known note type`); offered.add(t); }
}
const unused = NOTE_TYPES.filter((t) => !offered.has(t));
ok(unused.length === 0, `every note type is offered to some kind of recording (unused: ${unused.join(', ') || 'none'})`);

ok(/Use type "exam" only where the lecturer explicitly mentions/.test(texts.lecture), 'lecture: "exam" is reserved for explicit mentions');
ok(/Type "decision" only when the transcript shows it was explicitly agreed/.test(texts.meeting), 'meeting: "decision" needs explicit agreement');
ok(/at most 5 items/.test(texts.voice_message), 'voice message: kept to five items');
ok(/never add explanations, facts or examples that were not said/.test(texts.general), 'notes never add what was not said');

// the schema takes exactly the same types
const typeEnum = NOTES_SCHEMA.properties.sections.items.properties.items.items.properties.type.enum;
ok(typeEnum === NOTE_TYPES || JSON.stringify(typeEnum) === JSON.stringify(NOTE_TYPES), 'the notes schema accepts exactly NOTE_TYPES');

console.log(`\n${pass} checks passed`);
