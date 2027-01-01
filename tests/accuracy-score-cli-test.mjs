// accuracy/score.mjs: scoring one transcript against a reference from the command line. An exported transcript (file name line,
// "Length:" line, "[0:14] Speaker 1:" headers) is scored on its words only; --terms reports important words; --diff marks
// substitutions, deletions and insertions; too few arguments print the usage and exit 1.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const cwd = new URL('../', import.meta.url);
const score = (...args) => spawnSync(process.execPath, ['accuracy/score.mjs', ...args], { encoding: 'utf8', cwd });

const dir = mkdtempSync(join(tmpdir(), 'score-'));
try {
  const ref = join(dir, 'ref.txt'), hyp = join(dir, 'hyp.txt'), exp = join(dir, 'export.txt');
  writeFileSync(ref, 'the cat sat on the mat');
  writeFileSync(hyp, 'the cat sat on a mat today');
  const r = score(ref, hyp);
  ok(r.status === 0 && /^WER .*\(S 1, D 0, I 1, N 6\)$/m.test(r.stdout), 'one substitution and one insertion against six reference words');
  ok(/^CER .*\(S \d+, D \d+, I \d+, N 17\)$/m.test(r.stdout), 'the character count is the reference letters without spaces (17)');

  writeFileSync(exp, 'lecture.wav\nLength: 0:10 · Speakers: 1\n[0:00] Speaker 1:\nthe cat sat on a mat today\n');
  ok(score(ref, exp).stdout === r.stdout, 'an exported transcript is scored as its words only (header and speaker lines stripped)');
  const d = score(ref, hyp, '--diff');
  ok(d.stdout.trim().split('\n').at(-1) === 'the cat sat on [the→a] mat [+today]', '--diff shows the substitution and the insertion in place');
  const t = score(ref, hyp, '--terms', 'cat, dog');
  ok(/Important words found 1\/2\s+missing: dog/.test(t.stdout), '--terms lists the important words that are missing');
  const none = score(ref);
  ok(none.status === 1 && /usage: node accuracy\/score\.mjs/.test(none.stderr), 'with one file only it prints the usage and exits 1');
} finally { rmSync(dir, { recursive: true, force: true }); }

console.log(`\n${pass} checks passed`);
