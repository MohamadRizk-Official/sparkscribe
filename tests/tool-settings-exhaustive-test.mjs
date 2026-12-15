// The settings of Create-tab tools (src/lib/tool-settings.js) checked over every combination and over hostile input: each combination of
// choices has its own key (so one stored result is never mistaken for another), the all-default choice has the shortest key, keys are made of safe
// characters, input with prototype names or the wrong types falls back to the defaults, the instructions are tidied and capped, and the
// key does not depend on the order the choices arrive in. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
import { TOOL_SETTINGS, normalizeToolSettings, quizQuestionCount, isEngine2Key, legacyKeyOf, describeSettings, TAKES_INSTRUCTIONS, MAX_INSTRUCTIONS } from '../src/lib/tool-settings.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 777;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const combos = (spec) => Object.entries(spec).reduce((acc, [name, s]) => acc.flatMap((c) => Object.keys(s.options).map((o) => ({ ...c, [name]: o }))), [{}]);
for (const kind of Object.keys(TOOL_SETTINGS)) {
  const all = combos(TOOL_SETTINGS[kind]);
  const keys = all.map((c) => normalizeToolSettings(kind, c).key);
  ok(new Set(keys).size === all.length, `${kind}: all ${all.length} combinations of choices have different keys`);
  const defaults = Object.fromEntries(Object.entries(TOOL_SETTINGS[kind]).map(([n, s]) => [n, s.def]));
  const dk = normalizeToolSettings(kind, defaults).key;
  ok(dk === (isEngine2Key(dk) ? 'g2' : '') && dk === normalizeToolSettings(kind, {}).key && dk === normalizeToolSettings(kind).key, `${kind}: the default choices, an empty object and no argument all give the key "${dk}"`);
  ok(keys.every((k) => /^[a-z0-9=;_]*$/.test(k)), `${kind}: keys use only lower-case letters, digits, "=", ";" and "_"`);
  ok(keys.every((k) => k.length <= 80), `${kind}: keys are short`);
  ok(all.every((c, i) => { const n = normalizeToolSettings(kind, c); return JSON.stringify(n.settings) === JSON.stringify(c) && normalizeToolSettings(kind, n.settings).key === keys[i]; }), `${kind}: normalizing a set of choices gives them back, and normalizing again gives the same key`);
  const legacy = keys.map(legacyKeyOf);
  ok(legacy.every((k) => !k.startsWith('g2')) && new Set(legacy).size === all.length, `${kind}: removing the engine marker leaves a different key per combination`);
  ok(all.every((c, i) => describeSettings(kind, normalizeToolSettings(kind, c).settings) === describeSettings(kind, c)), `${kind}: the description depends only on the choices`);
  const shuffled = all.map((c) => Object.fromEntries(Object.entries(c).sort(() => rnd() - 0.5)));
  ok(shuffled.every((c, i) => normalizeToolSettings(kind, c).key === keys[i]), `${kind}: the order the choices arrive in does not change the key`);
}

const hostile = [null, undefined, 0, 1, true, 'size=more', [], ['fewer'], () => 1, Symbol.iterator.toString(), '__proto__', 'constructor', 'toString', { size: '__proto__' }, { size: 'constructor' }, { size: 'MORE' }, { size: ' more' }, { focus: 7 }, JSON.parse('{"__proto__":{"size":"more"}}'), { size: null, focus: null }];
// (a choice that is an array or an object whose text equals an option, such as { size: ['more'] }, is accepted as that option and stored as it came: a known gap, docs/FOUND-ISSUES.md #16, so it is not in this list)
for (const kind of [...Object.keys(TOOL_SETTINGS), 'reply_draft', 'followup_email', 'unknown_tool']) {
  const base = normalizeToolSettings(kind, {});
  const same = hostile.every((raw) => { const n = normalizeToolSettings(kind, raw); return n.key === base.key && JSON.stringify(n.settings) === JSON.stringify(base.settings); });
  ok(same, `${kind}: wrong types, odd strings and prototype names all fall back to the defaults`);
}
ok(Object.keys(normalizeToolSettings('unknown_tool', { size: 'more' }).settings).length === 0 && normalizeToolSettings('unknown_tool', { size: 'more' }).key === '', 'a tool with no settings has none and an empty key');
ok(normalizeToolSettings('quiz', { size: 'more' }).key === 'g2;size=more' && normalizeToolSettings('flashcards', {}).key === 'g2', 'the improved engines put g2 first in the key');
ok(normalizeToolSettings('definitions', { size: 'more' }).key === '', 'tools of the older kind have no engine marker');

for (const kind of TAKES_INSTRUCTIONS) {
  const a = normalizeToolSettings(kind, { instructions: '  Say   no\n\tpolitely  ' });
  const b = normalizeToolSettings(kind, { instructions: 'Say no politely' });
  ok(a.settings.instructions === 'Say no politely' && a.key === b.key && /^i=[0-9a-f]{8}$/.test(a.key), `${kind}: white space in the instructions is collapsed and the key is a fingerprint`);
  ok(normalizeToolSettings(kind, { instructions: 'Say yes politely' }).key !== a.key, `${kind}: different instructions have different keys`);
  ok(normalizeToolSettings(kind, { instructions: '   ' }).key === '' && normalizeToolSettings(kind, {}).settings.instructions === '', `${kind}: blank instructions are the same as none`);
  const long = 'x'.repeat(MAX_INSTRUCTIONS + 200);
  ok(normalizeToolSettings(kind, { instructions: long }).settings.instructions.length === MAX_INSTRUCTIONS && normalizeToolSettings(kind, { instructions: long }).key === normalizeToolSettings(kind, { instructions: long.slice(0, MAX_INSTRUCTIONS) }).key, `${kind}: instructions are cut at ${MAX_INSTRUCTIONS} characters before the key is made`);
  let clash = 0; const seen = new Map();
  for (let i = 0; i < 3000; i++) { const t = `instruction ${i} ${pick(['a', 'b', 'c'])}`; const k = normalizeToolSettings(kind, { instructions: t }).key; if (seen.has(k) && seen.get(k) !== t) clash++; seen.set(k, t); }
  ok(clash === 0, `${kind}: 3000 different instructions made no two equal keys`);
  ok(normalizeToolSettings(kind, { instructions: 'ünïcode — 日本語 😀' }).key.length === 10, `${kind}: instructions in any script give a key of the same shape`);
}

ok(quizQuestionCount(30, 'standard') === 10 && quizQuestionCount(30, 'fewer') === 5 && quizQuestionCount(30, 'more') === 15, 'quiz length is 5, 10 or 15 for recordings of five minutes or more');
ok(quizQuestionCount(4.9, 'standard') === 5 && quizQuestionCount(4.9, 'fewer') === 3 && quizQuestionCount(4.9, 'more') === 8, 'and 3, 5 or 8 for shorter ones');
ok(quizQuestionCount(5, 'standard') === 10 && quizQuestionCount(0, 'fewer') === 3, 'five minutes is the boundary, and the shortest quiz still has three questions');
let monotone = true;
for (const m of [0, 1, 4.99, 5, 20, 120]) if (!(quizQuestionCount(m, 'fewer') < quizQuestionCount(m, 'standard') && quizQuestionCount(m, 'standard') < quizQuestionCount(m, 'more'))) monotone = false;
ok(monotone, 'Short < Standard < Long for every recording length');

console.log(`\n${pass} checks passed`);
