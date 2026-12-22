// Recording types (src/lib/segments.js) against the database: every type the app offers is allowed by the recording_type check in the
// migration, every type has a label, and an unknown or missing type is stored as "general".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const S = await import(new URL('../src/lib/segments.js', import.meta.url).href);

const sql = readFileSync(new URL('../supabase/migrations/20261008000000_phase3_insights.sql', import.meta.url), 'utf8');
const m = sql.match(/check \(recording_type in \(([^)]*)\)\)/);
ok(!!m, 'the phase 3 migration has a recording_type check');
const allowed = [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
ok(allowed.length === S.RECORDING_TYPES.length && S.RECORDING_TYPES.every((t) => allowed.includes(t)), 'the database allows exactly the types the app offers');
ok(S.RECORDING_TYPES[0] === 'general', 'general is the first type, so it is the default choice');
ok(Object.keys(S.RECORDING_TYPE_LABEL).sort().join() === [...S.RECORDING_TYPES].sort().join(), 'every type has a label and every label is for a real type');
ok(Object.values(S.RECORDING_TYPE_LABEL).every((l) => /^[A-Z][A-Za-z ]+$/.test(l)), 'labels are capitalised plain words');
ok(S.RECORDING_TYPE_LABEL.voice_message === 'Voice Message', 'the underscore in voice_message never reaches the screen');
ok(S.RECORDING_TYPES.every((t) => S.normalizeRecordingType(t) === t), 'a known type is kept as it is');
ok(['', null, undefined, 'Lecture', 'podcasts', 7].every((t) => S.normalizeRecordingType(t) === 'general'), 'anything else, including a differently-cased name, becomes general');

console.log(`${pass} checks passed`);
