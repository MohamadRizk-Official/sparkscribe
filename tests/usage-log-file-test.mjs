// The optional usage log file (server/ai/usage.js, AI_USAGE_LOG): each metered call is appended as one JSON line, nothing is
// written on Vercel, and a log file that cannot be written never breaks the request.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const dir = mkdtempSync(join(tmpdir(), 'usage-log-'));
const file = join(dir, 'usage.jsonl');
delete process.env.VERCEL;
process.env.AI_USAGE_LOG = file;
const { createMeter } = await import(new URL('../server/ai/usage.js', import.meta.url).href);

// the same line also goes to the console; keep this test's output tidy
const real = console.log;
let printed = 0;
console.log = (...a) => { if (String(a[0]).startsWith('[ai-usage] ')) printed++; else real(...a); };
const usage = { input: 1000, uncached: 1000, output: 200 };
try {
  const m = createMeter({ feature: 'notes', transcriptionId: 't1', userId: 'u1' });
  await m.call('write', async () => ({ model: 'claude-haiku-5-5', usage }));
  await m.call('merge', async () => ({ model: 'claude-haiku-5-5', usage }));
  await m.finish({ groundingPassed: true });

  const rows = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  ok(rows.length === 2, 'each metered call is appended as its own line');
  ok(rows[0].task === 'write' && rows[1].task === 'merge', 'lines are written in the order the calls were made');
  ok(rows.every((r) => r.feature === 'notes' && r.transcriptionId === 't1' && r.userId === 'u1' && r.cached === false), 'every line carries the feature, recording and user');
  ok(readFileSync(file, 'utf8').endsWith('\n'), 'the file ends with a newline so the next line starts cleanly');
  ok(printed === 2, 'the same lines are still printed to the console');

  // a second action appends to the same file instead of replacing it
  const m2 = createMeter({ feature: 'ask', transcriptionId: 't2', userId: 'u2' });
  m2.refused('monthly');
  const after = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  ok(after.length === 3 && after[2].refused === 'monthly' && after[2].feature === 'ask', 'a refused action is appended after the earlier lines');

  // on Vercel nothing is written to disk
  process.env.VERCEL = '1';
  const before = readFileSync(file, 'utf8');
  createMeter({ feature: 'ask', transcriptionId: 't3', userId: 'u3' }).refused('daily');
  ok(readFileSync(file, 'utf8') === before, 'with VERCEL set, the log file is left alone');
  delete process.env.VERCEL;

  // an unwritable path (a folder that does not exist) must not throw
  process.env.AI_USAGE_LOG = join(dir, 'missing-folder', 'usage.jsonl');
  let threw = false;
  try { createMeter({ feature: 'ask', transcriptionId: 't4', userId: 'u4' }).refused('daily'); } catch { threw = true; }
  ok(!threw && !existsSync(process.env.AI_USAGE_LOG), 'an unwritable log path is ignored: no error, no file');
} finally {
  console.log = real;
  delete process.env.AI_USAGE_LOG;
  rmSync(dir, { recursive: true, force: true });
}
console.log(`${pass} checks passed`);
