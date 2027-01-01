// accuracy/copy-testset.mjs: puts accuracy/testset into a built eval bundle. It works on paths relative to where it runs, so it
// is run here inside a scratch folder: the folder tree is copied to <out>/accuracy/testset (default out: dist-eval), and when
// there is no test set nothing is created (the script still prints its line).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const script = fileURLToPath(new URL('../accuracy/copy-testset.mjs', import.meta.url));
const run = (cwd, ...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd });

const root = mkdtempSync(join(tmpdir(), 'copy-testset-'));
try {
  const withSet = join(root, 'with'), without = join(root, 'without');
  mkdirSync(join(withSet, 'accuracy/testset/synthetic'), { recursive: true });
  mkdirSync(without, { recursive: true });
  writeFileSync(join(withSet, 'accuracy/testset/README.md'), 'top');
  writeFileSync(join(withSet, 'accuracy/testset/synthetic/a.ref.txt'), 'hello');

  const a = run(withSet, 'bundle');
  ok(a.status === 0 && a.stdout.trim() === 'test sets copied into bundle/accuracy/testset', 'it names the folder it copied into');
  ok(readFileSync(join(withSet, 'bundle/accuracy/testset/synthetic/a.ref.txt'), 'utf8') === 'hello' && existsSync(join(withSet, 'bundle/accuracy/testset/README.md')), 'files in nested folders are copied');
  ok(!existsSync(join(withSet, 'dist-eval')), 'the default folder is not created when another is named');

  const b = run(withSet);
  ok(existsSync(join(withSet, 'dist-eval/accuracy/testset/README.md')) && b.stdout.includes('dist-eval/accuracy/testset'), 'with no argument the bundle is dist-eval');

  const c = run(without, 'bundle');
  ok(c.status === 0 && !existsSync(join(without, 'bundle')), 'with no test set folder nothing is created and it does not fail');
} finally { rmSync(root, { recursive: true, force: true }); }

console.log(`\n${pass} checks passed`);
