// Study map reuse (server/ai/studyrun.js storedMap): which stored engine-3 results may be reused as a transcript's study map.
import assert from 'node:assert/strict';
import { storedMap, MAP_WAIT_MS } from '../server/ai/studyrun.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const basis = { n: 10, text: 'abc', parts: 1 };
const art = (over = {}) => ({ status: 'ready', updated_at: '2026-01-01T00:00:00Z', content: { engine: 3, basis: { ...basis }, map: { concepts: [{ id: 'a' }] } }, ...over });

ok(MAP_WAIT_MS === 90_000, 'a map being built ahead of time is waited for at most 90 seconds');
ok(storedMap([], basis) === null, 'no artifacts: no stored map');
ok(storedMap([art()], basis) !== null, 'a ready engine-3 artifact with a map and the same basis is reused');
ok(storedMap([art({ status: 'generating' })], basis) === null, 'an artifact still generating is not reused');
ok(storedMap([art({ status: 'failed' })], basis) === null, 'a failed artifact is not reused');
ok(storedMap([art({ content: { engine: 2, basis, map: { concepts: [] } } })], basis) === null, 'an engine-2 result is not reused');
ok(storedMap([art({ content: { engine: 3, basis } })], basis) === null, 'a result without a map is not reused');
ok(storedMap([art({ content: { engine: 3, basis, map: {} } })], basis) === null, 'a map without concepts is not reused');
ok(storedMap([art({ content: null })], basis) === null, 'an artifact with no content does not throw and is not reused');
ok(storedMap([art()], { ...basis, text: 'changed' }) === null, 'words that changed since the map was built: not reused');
ok(storedMap([art()], { ...basis, parts: 2 }) === null, 'a different speaker split: not reused');
ok(storedMap([art()], null) === null, 'no basis to compare with: not reused');
ok(storedMap([art({ content: { engine: 4, basis, map: { concepts: [{}] } } })], basis) !== null, 'a later engine version still counts (engine >= 3)');

const older = art({ updated_at: '2026-01-01T00:00:00Z', content: { engine: 3, basis, map: { concepts: [{ id: 'old' }] } } });
const newer = art({ updated_at: '2026-02-01T00:00:00Z', content: { engine: 3, basis, map: { concepts: [{ id: 'new' }] } } });
ok(storedMap([older, newer], basis).content.map.concepts[0].id === 'new', 'the most recently updated matching map wins');
ok(storedMap([newer, older], basis).content.map.concepts[0].id === 'new', 'the order of the list does not matter');

console.log(`\n${pass} checks passed`);
