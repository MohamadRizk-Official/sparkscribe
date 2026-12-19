// docs/modules/tuned-constants.md (read-only): the values the page lists for the tuned constants are the values the code exports, and every test the page says pins a constant exists. A constant changed in the code without the page (or the other way round) fails here.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const doc = readFileSync(new URL('docs/modules/tuned-constants.md', root), 'utf8');
const rows = doc.split('\n').filter((l) => /^\| `/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
ok(rows.length >= 13, `the page has a row for each tuned constant (${rows.length})`);

const rowOf = (name) => rows.find((r) => r[0].includes(`\`${name}\``));
// [names in the order the row lists them, module that exports them]
const specs = [
  [['SAMPLE_MIN_S', 'SAMPLE_MAX_S', 'SAMPLES_PER_SPEAKER'], 'src/engine/voice-guard.js'],
  [['SAME_VOICE'], 'src/engine/voice-guard.js'],
  [['MAX_PEOPLE'], 'src/engine/voice-guard.js'],
  [['MIN_RUN_S', 'MIN_WORDS', 'SNAP_WORDS'], 'src/engine/speaker-words.js'],
  [['TAKEOVER_S'], 'src/lib/ctc-align.js'],
  [['FULL_CONTEXT_TOKENS', 'CONTEXT_BUDGET_TOKENS'], 'server/ai/retrieve.js'],
  [['MAX_INSTRUCTIONS'], 'src/lib/tool-settings.js'],
  [['COMBINE_MAX_SPEAKERS'], 'src/engine/combine.js'],
];
for (const [names, file] of specs) {
  const row = rowOf(names[0]);
  ok(!!row, `${names[0]} has a row`);
  ok(row[2].includes(file), `${names[0]}: the row points at ${file}`);
  const mod = await import(new URL(file, root).href);
  const listed = [...row[1].matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const actual = names.map((n) => mod[n]);
  ok(listed.length === names.length && listed.every((v, i) => v === actual[i]), `${names.join(' / ')} are ${actual.join(' / ')} in the code and on the page`);
}

// the minimum talk time exists in two places, as the page explains
const talk = await import(new URL('src/engine/voice-guard.js', root).href);
ok(talk.MIN_TALK_S === 5 && /`MIN_TALK_S`[^|]*\| 5 s/.test(doc), 'MIN_TALK_S is 5 s in voice-guard, as the page says');
ok(/const MIN_TALK_S = 5;/.test(readFileSync(new URL('src/engine/combine.js', root), 'utf8')), 'combine.js has its own, separate 5 s constant');

// the largest cached piece
const cache = await import(new URL('src/engine/model-cache.js', root).href);
ok(cache.PART_BYTES === 128 * 1024 * 1024 && /`PART_BYTES`[^|]*\| 128 MiB/.test(doc), 'PART_BYTES is 128 MiB, as the page says');

// every test the page names exists
const named = [...new Set([...doc.matchAll(/`(tests\/[a-z0-9-]+\.mjs)`/g)].map((m) => m[1]))];
ok(named.length >= 10, `the page names tests that pin the constants (${named.length})`);
const missing = named.filter((t) => !existsSync(new URL(t, root)));
ok(missing.length === 0, `every test the page names exists${missing.length ? ' - missing: ' + missing.join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
