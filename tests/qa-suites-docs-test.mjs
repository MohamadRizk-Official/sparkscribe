// The guides to the QA suites (docs/testing/browser-e2e-suite.md, sql-test-suites.md, ai-evaluation-scripts.md) name every suite file in qa/e2e, qa/sql and qa/ai-eval, and every /__harness/ endpoint and knob the harness really has, so a new suite or a renamed endpoint cannot go unmentioned.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const ls = (d) => readdirSync(new URL(d, root));

const e2eDoc = read('docs/testing/browser-e2e-suite.md');
const sqlDoc = read('docs/testing/sql-test-suites.md');
const aiDoc = read('docs/testing/ai-evaluation-scripts.md');

// ---- browser suites: every *.e2e.js and the audit scripts are named in the guide
const e2e = ls('qa/e2e/').filter((f) => /\.e2e\.js$|^(decor-audit|edge-audit|edge-sweep)\.js$|^cpu-only-drive\.mjs$/.test(f));
ok(e2e.length > 30, `there are browser suites to check (${e2e.length})`);
const unnamed = e2e.filter((f) => !e2eDoc.includes(f));
ok(unnamed.length === 0, `the e2e guide names every suite file${unnamed.length ? ' - missing: ' + unnamed.join(', ') : ''}`);
const gone = [...e2eDoc.matchAll(/`([\w-]+\.(?:e2e\.js|js|mjs))`/g)].map((m) => m[1]).filter((f) => !ls('qa/e2e/').includes(f) && !ls('qa/harness/').includes(f) && f !== 'lib.js');
ok(gone.length === 0, `every suite file the e2e guide names exists${gone.length ? ' - not found: ' + gone.join(', ') : ''}`);

// ---- harness endpoints
const mock = read('qa/harness/dev-mock.mjs');
const endpoints = [...new Set([...mock.matchAll(/'\/__harness\/([a-z-]+)'/g)].map((m) => m[1]))];
ok(endpoints.length >= 8, `the harness has test-only endpoints (${endpoints.length})`);
const undocumented = endpoints.filter((e) => !e2eDoc.includes('`' + e + '`'));
ok(undocumented.length === 0, `the e2e guide lists every /__harness/ endpoint${undocumented.length ? ' - missing: ' + undocumented.join(', ') : ''}`);
const claimed = (e2eDoc.match(/test-only endpoints under `\/__harness\/`: ([^\n]+)/) || [])[1] || '';
const listed = [...claimed.matchAll(/`([a-z-]+)`/g)].map((m) => m[1]);
ok(listed.every((e) => endpoints.includes(e)), `every endpoint the guide lists exists in dev-mock.mjs${listed.filter((e) => !endpoints.includes(e)).length ? ' - not found: ' + listed.filter((e) => !endpoints.includes(e)).join(', ') : ''}`);

// ---- knobs the guide names appear in the browser mock
const browserMock = read('qa/harness/browser-mock.js');
const knobLine = (e2eDoc.match(/reloaded\)\. Some of them: ([\s\S]*?)\. The complete list/) || [])[1] || '';
const knobs = [...knobLine.matchAll(/`([A-Za-z]+)`/g)].map((m) => m[1]).filter((k) => !['fake', 'real', 'meeting', 'unicode', 'empty', 'one', 'free', 'flash', 'bolt', 'thunder', 'pass', 'fail', 'slow', 'expire', 'interactive', 'unavailable'].includes(k));
ok(knobs.length >= 8, `the guide names several knobs (${knobs.length})`);
const unknownKnobs = knobs.filter((k) => !new RegExp(`\\b${k}\\b`).test(browserMock));
ok(unknownKnobs.length === 0, `every knob the guide names exists in browser-mock.js${unknownKnobs.length ? ' - not found: ' + unknownKnobs.join(', ') : ''}`);

// ---- SQL suites
const sql = ls('qa/sql/').filter((f) => f.endsWith('.test.mjs'));
const sqlUnnamed = sql.filter((f) => !sqlDoc.includes(f));
ok(sqlUnnamed.length === 0, `the SQL guide names every qa/sql/*.test.mjs script${sqlUnnamed.length ? ' - missing: ' + sqlUnnamed.join(', ') : ''}`);
const chain = JSON.parse(read('package.json')).scripts['test:sql'];
const inChain = [...chain.matchAll(/node qa\/sql\/([\w.-]+\.test\.mjs)/g)].map((m) => m[1]);
ok(new Set(inChain).size === inChain.length, 'no SQL script is listed twice in test:sql');
ok(inChain.every((f) => sql.includes(f)), 'every script in test:sql exists');
const notInChain = sql.filter((f) => !inChain.includes(f));
ok(notInChain.join() === 'stripe-real.test.mjs', `the only SQL script outside test:sql is stripe-real.test.mjs, the one that uses the network (found: ${notInChain.join(', ') || 'none'})`);
ok(/`npm run test:sql` runs all of them except `stripe-real\.test\.mjs`/.test(sqlDoc), 'the SQL guide says so');
ok(/sk_test_/.test(read('qa/sql/stripe-real.test.mjs')) && /sk_test_/.test(sqlDoc), 'the guide and the script both say the Stripe script accepts only sk_test_ keys');

// ---- AI evaluation scripts
for (const f of ['run.mjs', 'remeasure.mjs', 'metrics.mjs', 'fixtures.mjs']) ok(ls('qa/ai-eval/').includes(f) && aiDoc.includes(f), `the AI guide covers qa/ai-eval/${f}`);
for (const f of ['run.mjs', 'across.mjs']) ok(ls('qa/ai-real/').includes(f) && aiDoc.includes(f), `the AI guide covers qa/ai-real/${f}`);
const metricNames = [...read('qa/ai-eval/metrics.mjs').matchAll(/\bm\.([A-Za-z]+) =/g)].map((m) => m[1]);
const noDoc = [...new Set(metricNames)].filter((n) => !aiDoc.includes('`' + n + '`'));
ok(metricNames.length >= 12 && noDoc.length === 0, `the AI guide explains every measure metrics.mjs computes (${new Set(metricNames).size})${noDoc.length ? ' - missing: ' + noDoc.join(', ') : ''}`);

console.log(`\n${pass} checks passed`);
