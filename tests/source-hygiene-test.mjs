// App source stays free of risky leftovers (read-only): no debugger statement, eval(), new Function() or document.write() in src/, api/ or server/, and console.log appears only in the three places that log on purpose (the speech worker's timing line, the AI usage line and the billing log line). Static text check, comment lines skipped.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : e.name.endsWith('.js') ? [new URL(e.name, dir)] : []));
const files = ['src/', 'api/', 'server/'].flatMap((d) => walk(new URL(d, root))).map((u) => ({ name: u.pathname.slice(root.pathname.length), lines: readFileSync(u, 'utf8').split('\n') }));
ok(files.length > 80, `there are many source files (${files.length})`);

const hits = (re) => files.flatMap((f) => f.lines.map((l, i) => [f.name, i + 1, l]).filter(([, , l]) => !/^\s*(\/\/|\*|\/\*)/.test(l) && re.test(l)).map(([n, i]) => `${n}:${i}`));
ok(hits(/\bdebugger\b/).length === 0, 'no debugger statement');
ok(hits(/\beval\s*\(/).length === 0, 'no eval()');
ok(hits(/new Function\s*\(/).length === 0, 'no new Function()');
ok(hits(/document\.write\s*\(/).length === 0, 'no document.write()');

const logging = [...new Set(hits(/\bconsole\.log\s*\(/).map((h) => h.split(':')[0]))].sort();
ok(logging.join() === ['server/ai/usage.js', 'server/billing/config.js', 'src/worker.js'].join(), `console.log is used only where it is meant to be (${logging.join(', ')})`);

console.log(`\n${pass} checks passed`);
