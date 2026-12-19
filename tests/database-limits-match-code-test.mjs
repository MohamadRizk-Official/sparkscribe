// Limits the database enforces against the limits the code applies before saving (read-only): the number of recordings an Across item may hold, the length of a question, a title, a course name and exam topics, and the exam date range. A code limit above the database one would make a save fail with a check error. Static text check of supabase/migrations plus the exported constants.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
process.env.AI_PROVIDER = 'mock';
const { MIN_RECORDINGS, ASK_MAX_RECORDINGS, GUIDE_MAX_RECORDINGS } = await import(new URL('../server/ai/across.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(new URL(f, dir), 'utf8').replace(/--.*$/gm, '')).join('\n');
const code = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// ---- Across items: how many recordings
const card = sql.match(/cardinality\(recording_ids\) between (\d+) and (\d+)/);
ok(!!card, 'an Across item holds a bounded list of recordings');
ok(MIN_RECORDINGS === Number(card[1]), `the smallest selection in code (${MIN_RECORDINGS}) is the database minimum (${card[1]})`);
ok(Math.max(ASK_MAX_RECORDINGS, GUIDE_MAX_RECORDINGS) === Number(card[2]), `the largest selection in code (${ASK_MAX_RECORDINGS} for Ask) is the database maximum (${card[2]})`);
ok(GUIDE_MAX_RECORDINGS <= Number(card[2]) && ASK_MAX_RECORDINGS <= Number(card[2]), 'neither tool can build a selection the table would refuse');

// ---- Across items: question length
const qMax = Number(sql.match(/question\s+text check \(length\(question\) <= (\d+)\)/)[1]);
const asked = Number(code('server/ai/across.js').match(/question = String\(question \|\| ''\)[^;]*?\.slice\(0, (\d+)\)/)[1]);
ok(asked <= qMax, `a question is cut to ${asked} characters before saving; the table allows ${qMax}`);

// ---- recording title
const titleMax = Number(sql.match(/title\s+text not null default 'Untitled transcript' check \(char_length\(title\) between 1 and (\d+)\)/)[1]);
const titleCut = Number(code('src/lib/transcripts.js').match(/'Untitled transcript'\)\.slice\(0, (\d+)\)/)[1]);
ok(titleCut === titleMax, `a title is cut to ${titleCut} characters in the browser; the table allows ${titleMax}`);

// ---- course (folder) name and exam
const nameMax = Number(sql.match(/char_length\(btrim\(name\)\) between 1 and (\d+)/)[1]);
ok(/Course names need 1–80 characters/.test(code('src/lib/library.js')) && nameMax === 80, `the message for a refused course name says 1–80 and the table allows 1–${nameMax}`);
const topicsMax = Number(sql.match(/char_length\(exam_topics\) <= (\d+)/)[1]);
const topicsCut = Number(code('src/lib/library.js').match(/String\(topics \|\| ''\)\.trim\(\)\.slice\(0, (\d+)\)/)[1]);
ok(topicsCut === topicsMax, `exam topics are cut to ${topicsCut} characters; the table allows ${topicsMax}`);
const range = sql.match(/exam_date between date '(\d{4})-\d\d-\d\d' and date '(\d{4})-\d\d-\d\d'/);
ok(!!range && /between 2020 and 2100/.test(code('src/lib/library.js')) && range[1] === '2020' && range[2] === '2100', 'the exam date range in the message (2020 to 2100) is the one the table checks');

console.log(`\n${pass} checks passed`);
