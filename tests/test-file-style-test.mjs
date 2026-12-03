// Style of the test files themselves (tests/*-test.mjs): each starts with a comment that says what it covers (the
// test index is built from it), can fail (assert, throw or a non-zero exit), and ends by reporting how many checks passed.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('./', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('-test.mjs') && f !== 'test-file-style-test.mjs'); // (this file quotes the patterns it looks for)
const read = (f) => readFileSync(new URL(f, dir), 'utf8');

ok(files.length > 150, `there are many test files (${files.length})`);
const noComment = files.filter((f) => !read(f).trimStart().startsWith('//'));
ok(noComment.length === 0, `every test starts with a comment saying what it covers${noComment.length ? ' - not: ' + noComment.join(', ') : ''}`);
const longName = files.filter((f) => !/^[a-z0-9]+(-[a-z0-9]+)*-test\.mjs$/.test(f));
ok(longName.length === 0, `test file names are lower-case words joined by hyphens${longName.length ? ' - odd: ' + longName.join(', ') : ''}`);
const cannotFail = files.filter((f) => !/node:assert|\bthrow\b|process\.exit|process\.exitCode/.test(read(f)));
ok(cannotFail.length === 0, `every test can actually fail${cannotFail.length ? ' - cannot: ' + cannotFail.join(', ') : ''}`);
const noSummary = files.filter((f) => !/checks? passed|passed/.test(read(f)));
ok(noSummary.length === 0, `every test reports a pass count${noSummary.length ? ' - not: ' + noSummary.join(', ') : ''}`);
const focused = files.filter((f) => /\b(it|test|describe)\.only\s*\(|debugger;/.test(read(f)));
ok(focused.length === 0, 'no leftover .only() or debugger statements');
const net = files.filter((f) => /fetch\(\s*['"`]https?:\/\/(?!127\.0\.0\.1|localhost)/.test(read(f)));
ok(net.length === 0, `no test fetches a real remote URL${net.length ? ' - does: ' + net.join(', ') : ''}`);
const sleeps = files.filter((f) => /setTimeout\([^)]*\b(\d{5,})\b/.test(read(f)));
ok(sleeps.length === 0, 'no test waits ten seconds or more on a timer');

console.log(`\n${pass} checks passed`);
