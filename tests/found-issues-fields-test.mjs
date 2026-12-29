// Every numbered write-up in docs/FOUND-ISSUES.md names where the behaviour is, what happens, its impact and its test status,
// and a section that gives a reproduction puts it in a code block. The structure test checks the table and numbering; this checks the entries.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const md = readFileSync(new URL('../docs/FOUND-ISSUES.md', import.meta.url), 'utf8');
const sections = md.split(/^## (?=\d+\. )/m).slice(1).map((s) => ({ n: Number(s.match(/^(\d+)\./)[1]), body: s }));

ok(sections.length >= 20, `the file has numbered write-ups (${sections.length})`);
for (const s of sections) {
  ok(/^- \*\*Where:\*\*/m.test(s.body), `issue ${s.n} says where the behaviour is`);
  ok(/^- \*\*Impact:\*\*/m.test(s.body), `issue ${s.n} says what the impact is`);
  ok(/^- \*\*Test status:\*\*/m.test(s.body), `issue ${s.n} says whether a test covers it`);
  ok(/^- \*\*What (happens|the code says it does):\*\*/m.test(s.body), `issue ${s.n} says what happens`);
  const fences = (s.body.match(/^\s*```/gm) || []).length;
  ok(fences % 2 === 0, `issue ${s.n} closes every code block`);
}
console.log(`\n${pass} checks passed`);
