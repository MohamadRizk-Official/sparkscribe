// .gitignore and .vercelignore: both keep private material out. `vercel deploy` does not read .gitignore, so the
// lines that protect secrets and private recordings must appear in .vercelignore as well.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const lines = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const git = lines('.gitignore'), vercel = lines('.vercelignore');

for (const rule of ['.env', '.env.*', '!.env.example', 'whsec*.txt', '.claude', 'cloudflare/.dev.vars', 'cloudflare/.wrangler', 'cloudflare/node_modules', 'public/__*', 'public/ns_*', 'dist-eval', 'dist-eval-*']) {
  ok(git.includes(rule), `.gitignore has "${rule}"`);
  ok(vercel.includes(rule), `.vercelignore has "${rule}"`);
}
ok(git.includes('node_modules') && git.includes('dist'), '.gitignore ignores node_modules and dist');
ok(vercel.includes('dist'), '.vercelignore ignores a local dist build');
ok(git.some((l) => l.startsWith('accuracy/testset/')) && git.includes('!accuracy/testset/README.md'), 'test recordings are ignored except their README (.gitignore)');
ok(vercel.some((l) => l.startsWith('accuracy/testset/')) && vercel.includes('!accuracy/testset/README.md'), 'test recordings are ignored except their README (.vercelignore)');
ok(vercel.includes('accuracy/results'), 'accuracy results never upload');
ok(git.indexOf('!.env.example') > git.indexOf('.env.*'), 'the .env.example exception comes after the .env.* rule (order matters)');
ok(vercel.indexOf('!.env.example') > vercel.indexOf('.env.*'), 'the same order holds in .vercelignore');
ok(git.includes('qa/out/'), 'QA run output is ignored');

console.log(`\n${pass} checks passed`);
