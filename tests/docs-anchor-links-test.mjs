// Markdown links with a #fragment (docs/, README.md) point at a heading that exists in the file they name, using GitHub's rule for
// turning a heading into an anchor. The link checker (docs-links-test.mjs) only checks that the file exists; this checks the part after the #.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = fileURLToPath(new URL('../', import.meta.url));

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') ? [p] : []; });
const files = [join(root, 'README.md'), ...walk(join(root, 'docs'))].filter(existsSync);

// GitHub: lower-case, drop everything but letters, digits, spaces, hyphens and underscores, spaces become hyphens
const slug = (h) => h.trim().toLowerCase().replace(/`/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const anchorsOf = (file) => {
  const out = new Set(), seen = new Map();
  let fenced = false;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (/^\s*```/.test(line)) { fenced = !fenced; continue; }
    const m = !fenced && line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const base = slug(m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'));
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    out.add(n ? `${base}-${n}` : base);
  }
  return out;
};

let checked = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  for (const m of text.matchAll(/\]\(([^)\s]*#[^)\s]+)\)/g)) {
    const [target, frag] = [m[1].split('#')[0], decodeURIComponent(m[1].split('#')[1])];
    if (/^(https?:|mailto:)/.test(m[1])) continue;
    const dest = target ? resolve(dirname(file), decodeURIComponent(target)) : file;
    if (!dest.endsWith('.md') || !existsSync(dest)) continue;
    checked++;
    ok(anchorsOf(dest).has(frag.toLowerCase()), `${file.slice(root.length)} -> ${m[1]} lands on a heading`);
  }
}
ok(checked >= 1, `fragment links were found and checked (${checked})`);
ok([...anchorsOf(join(root, 'docs/FOUND-ISSUES.md'))].includes('at-a-glance'), 'the anchor rule turns "At a glance" into at-a-glance');
console.log(`\n${pass} checks passed`);
