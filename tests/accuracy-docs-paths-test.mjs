// The accuracy and legal guides in docs/ name scripts and files by path. Every `accuracy/…`, `scripts/…`, `src/…` and
// `docs/…` path written in backticks must exist, and every script file in accuracy/ must be mentioned in the guides,
// so the guides stay in step when scripts are added, renamed or removed.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const GUIDES = ['docs/ACCURACY-SCRIPTS.md', 'docs/ACCURACY-LAB-METRICS.md', 'docs/ACCURACY-TEST-RECORDINGS.md', 'docs/LEGAL-PAGES.md'];
const text = Object.fromEntries(GUIDES.map((g) => [g, readFileSync(new URL(g, root), 'utf8')]));

const missing = [];
let named = 0;
for (const [g, t] of Object.entries(text)) {
  for (const m of t.matchAll(/`((?:accuracy|scripts|src|docs|server|tests)\/[\w./-]+\.(?:mjs|js|json|md|py|ps1|sh|html))`/g)) {
    named++;
    if (!existsSync(new URL(m[1], root))) missing.push(`${g}: ${m[1]}`);
  }
}
ok(named > 10, `the guides name paths (${named})`);
ok(missing.length === 0, `every path named in the guides exists${missing.length ? ` (missing: ${missing.join('; ')})` : ''}`);

const all = Object.values(text).join('\n');
const scripts = readdirSync(new URL('accuracy/', root)).filter((f) => /\.(mjs|sh)$/.test(f));
const undocumented = scripts.filter((f) => !all.includes(f));
ok(scripts.length >= 10, `there are accuracy scripts to check (${scripts.length})`);
ok(undocumented.length === 0, `every script in accuracy/ appears in the guides${undocumented.length ? ` (missing: ${undocumented.join(', ')})` : ''}`);

const lab = readdirSync(new URL('accuracy/lab/', root)).filter((f) => /\.(mjs|py)$/.test(f));
const labMissing = lab.filter((f) => !text['docs/ACCURACY-LAB-METRICS.md'].includes(f));
ok(labMissing.length === 0, `every file in accuracy/lab/ is described in the lab guide${labMissing.length ? ` (missing: ${labMissing.join(', ')})` : ''}`);

ok(/privacy\.html/.test(text['docs/LEGAL-PAGES.md']) && /terms\.html/.test(text['docs/LEGAL-PAGES.md']), 'the legal guide names both generated pages');
for (const f of ['docs/launch/04-privacy-policy-DRAFT.md', 'docs/launch/05-terms-of-service-DRAFT.md']) ok(existsSync(new URL(f, root)), `${f} (a legal page source) exists`);
console.log(`\n${pass} checks passed`);
