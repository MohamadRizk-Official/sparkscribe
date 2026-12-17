// The QA harness seed (qa/harness/seed.json) is exactly what qa/harness/make-seed.mjs writes (run from a temporary copy, nothing in the repository changes), and the four recordings have the shape the browser suites rely on.
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const here = (p) => fileURLToPath(new URL(p, import.meta.url));

const dir = mkdtempSync(join(tmpdir(), 'seed-'));
let out;
try {
  copyFileSync(here('../qa/harness/make-seed.mjs'), join(dir, 'make-seed.mjs'));
  const log = execFileSync(process.execPath, [join(dir, 'make-seed.mjs')], { encoding: 'utf8' });
  ok(/seed written 4/.test(log), 'make-seed.mjs writes four recordings');
  out = readFileSync(join(dir, 'seed.json'), 'utf8');
} finally { rmSync(dir, { recursive: true, force: true }); }
const committed = readFileSync(here('../qa/harness/seed.json'), 'utf8');
ok(out === committed, 'seed.json is byte for byte what make-seed.mjs produces (re-run it after changing the script)');
const rows = JSON.parse(committed);
const by = Object.fromEntries(rows.map((r) => [r.title, r]));

ok(rows.length === 4 && new Set(rows.map((r) => r.id)).size === 4, 'four recordings with distinct ids');
ok(rows.every((r) => /^([a-d])\1{7}-\1{4}-4\1{3}-8\1{3}-\1{12}$/.test(r.id)), 'ids are UUID-shaped with one repeated letter, the way the browser suites address them');
ok(rows.every((r) => r.user_id === '11111111-1111-4111-8111-111111111111' && r.status === 'completed' && r.language === 'en' && r.original_file_path === null && r.content_version === 1), 'they belong to the harness user and are completed English recordings with no stored audio');
ok(rows.every((r) => r.updated_at === r.created_at && !Number.isNaN(Date.parse(r.created_at))), 'dates are valid and updated equals created');
ok(rows[0].id.startsWith('aaaaaaaa') && by['Pricing meeting'].id === rows[0].id, 'the pricing meeting is the "aaaaaaaa" recording used by most suites');
ok(by['Pricing meeting'].recording_type === 'meeting' && by['Voice note from Sam'].recording_type === 'voice_message' && by['Biology lecture 7'].recording_type === null && by['Older save (no segments)'].recording_type === 'upload', 'recording types: meeting, voice message, none for the lecture, upload for the old save');

const meeting = by['Pricing meeting'];
ok(meeting.segments.length === 14 && new Set(meeting.segments.map((s) => s.sp)).size === 3, 'the meeting has 14 lines from three speakers');
ok(meeting.segments.every((s, i) => s.e > s.s && (i === 0 || s.s >= meeting.segments[i - 1].e)), 'meeting lines run forward without overlapping');
ok(meeting.duration_seconds === 14 * 52 && meeting.segments[1].s === 52 && meeting.segments[1].e === 92, 'one line every 52 s, each lasting 40 s');
ok(/seven ninety nine/.test(meeting.transcript_text) && /subscription price/.test(meeting.transcript_text), 'the transcript text carries the meeting content the Summary and Ask suites look for');

const lecture = by['Biology lecture 7'];
ok(lecture.segments.length === 420 && lecture.duration_seconds === 2940 && lecture.segments.at(-1).e === 419 * 7 + 6, 'the lecture is 420 lines, 7 s apart, 49 minutes');
ok(lecture.segments.filter((s) => /exam/.test(s.t)).length === 2, 'two lecture lines mention the exam (used by exam-point and review checks)');
ok(/defined as the breakdown of glucose/.test(lecture.segments[300].t) && /Calvin cycle fixes carbon dioxide/.test(lecture.segments[95].t), 'the definition and the Calvin cycle line are at known positions');
ok(lecture.transcript_text.startsWith('bio7.mp3\nLength: 49:00 · Speakers: Speaker 1'), 'the transcript text header gives the file name, length and speakers');

const note = by['Voice note from Sam'];
ok(note.segments.length === 3 && note.duration_seconds === 38 && note.segments.every((s) => s.sp === 'Speaker 1'), 'the voice note is three lines from one speaker');

const old = by['Older save (no segments)'];
ok(!old.segments && old.transcript_text.includes('Length: 1:15'), 'the older save has text but no timed segments (the page must fall back to the text)');
ok(rows.filter((r) => r.segments).every((r) => r.transcript_text.includes(`Length: ${Math.floor(r.duration_seconds / 60)}:${String(r.duration_seconds % 60).padStart(2, '0')}`)), 'every transcript text states the recording length in minutes and seconds');

console.log(`\n${pass} checks passed`);
