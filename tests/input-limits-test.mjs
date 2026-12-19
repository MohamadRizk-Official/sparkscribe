// Text boxes in the pages stop typing at the limit the server and the database apply (read-only): course names (80), recording titles (300), exam topics (1000), questions to Ask (500), Library search (200). A box that allows more would let people type text that is then silently cut or refused. Static text check of the page sources.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const all = (text, re) => [...text.matchAll(re)].map((m) => Number(m[1]));

// ---- course names: database 1-80
const migrations = readdirSync(new URL('../supabase/migrations/', import.meta.url)).map((f) => read(`supabase/migrations/${f}`)).join('\n');
const nameMax = Number(migrations.match(/char_length\(btrim\(name\)\) between 1 and (\d+)/)[1]);
const courseBoxes = [
  ...all(read('src/library/dialogs.js'), /maxlength="(\d+)" placeholder="New course name"/g),
  ...all(read('src/home/dashboard.js'), /id="dashCourseName" name="name" maxlength="(\d+)"/g),
  ...all(read('src/pages/library.js'), /label: 'Course name'[^\n]*?maxLength: (\d+)/g),
];
ok(courseBoxes.length === 4, `four places type a course name (${courseBoxes.length} found: new in the picker, new on the dashboard, new and rename in the Library)`);
ok(courseBoxes.every((n) => n === nameMax), `every course name box stops at ${nameMax}, the database limit`);

// ---- exam topics: database 1000, and the code cuts at 1000
const topicsMax = Number(migrations.match(/char_length\(exam_topics\) <= (\d+)/)[1]);
ok(all(read('src/home/exam.js'), /name="topics" rows="4" maxlength="(\d+)"/g).join() === String(topicsMax), `the exam topics box stops at ${topicsMax}`);

// ---- recording titles: database 1-300
const titleMax = Number(migrations.match(/char_length\(title\) between 1 and (\d+)/)[1]);
ok(/input\.maxLength = 300;/.test(read('src/pages/transcript.js')) && titleMax === 300, `renaming a recording on its page stops at ${titleMax}`);
ok(/input\.maxLength = 300;/.test(read('src/pages/library.js')), 'renaming a recording in the Library stops at 300 too');
ok(Number(read('src/library/dialogs.js').match(/maxLength = (\d+), placeholder/)[1]) === titleMax, 'the shared prompt dialog defaults to the title limit');

// ---- questions: the server keeps 500 characters
const askLimit = Number(read('server/ai/service.js').match(/question = String\(question \|\| ''\)\.trim\(\)\.slice\(0, (\d+)\)/)[1]);
const acrossLimit = Number(read('server/ai/across.js').match(/question = String\(question \|\| ''\)[^;]*?\.slice\(0, (\d+)\)/)[1]);
ok(all(read('src/insights/insights.js'), /class="ask-input" rows="1" maxlength="(\d+)"/g).join() === String(askLimit), `the Ask box on a recording stops at ${askLimit}, what the server keeps`);
ok(all(read('src/pages/across.js'), /id="askQ" maxlength="(\d+)"/g).join() === String(acrossLimit), `the Ask-across box stops at ${acrossLimit}, what the server keeps`);

// ---- Library search: the database cuts the query at 200
const searchBoxes = [...all(read('library.html'), /id="q" maxlength="(\d+)"/g), ...all(read('across.html'), /id="addQ" maxlength="(\d+)"/g)];
ok(searchBoxes.length === 2 && searchBoxes.every((n) => n === 200), 'both library search boxes stop at 200, where search_library cuts the query');

console.log(`\n${pass} checks passed`);
