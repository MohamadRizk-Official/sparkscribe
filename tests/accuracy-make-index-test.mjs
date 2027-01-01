// accuracy/make-index.mjs: index.json for a test-set folder. Audio files with a <name>.ref.txt become items (sorted by name, with
// their meta and turns files when present); audio without a reference, and files that are not audio, are left out.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const dir = mkdtempSync(join(tmpdir(), 'make-index-'));
try {
  for (const f of ['b-talk.WAV', 'b-talk.ref.txt', 'b-talk.meta.json', 'a-call.mp3', 'a-call.ref.txt', 'a-call.turns.json', 'c-noref.m4a', 'notes.txt', 'd-video.mp4', 'd-video.ref.txt']) writeFileSync(join(dir, f), '');
  const run = spawnSync(process.execPath, ['accuracy/make-index.mjs', dir], { encoding: 'utf8', cwd: new URL('../', import.meta.url) });
  ok(run.status === 0, 'the script exits cleanly');
  ok(run.stdout.trim() === `index.json: 3 items with references in ${dir}`, 'it reports how many items have references');
  const { items } = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
  ok(items.map((i) => i.name).join() === 'a-call,b-talk,d-video', 'items are sorted by name; the recording without a reference and the notes file are left out');
  ok(items[0].audio === 'a-call.mp3' && items[0].ref === 'a-call.ref.txt' && items[0].meta === null && items[0].turns === 'a-call.turns.json', 'an item lists its audio, reference, turns file, and null for a meta file it lacks');
  ok(items[1].audio === 'b-talk.WAV' && items[1].meta === 'b-talk.meta.json' && items[1].turns === null, 'an upper-case extension counts as audio, and the meta file is listed');
  ok(items[2].audio === 'd-video.mp4', 'a video container is accepted as audio');
} finally { rmSync(dir, { recursive: true, force: true }); }

console.log(`\n${pass} checks passed`);
