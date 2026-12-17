// The synthetic recordings for Across-recordings tests (qa/fixtures/across.mjs): the rows look like saved recordings, ids and titles are unique, and the planted ground truth (a claim later corrected, a topic in three lectures, a launch date that moves) is really in the text.
import assert from 'node:assert/strict';
const F = await import(new URL('../qa/fixtures/across.mjs', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const text = (r) => r.segments.map((s) => s.t).join(' ').toLowerCase();

ok(F.ALL.length === 6 && F.LECTURES.length === 3 && F.MEETINGS.length === 2, 'six recordings: three lectures, two meetings and one review session');
ok(F.ALL.includes(F.LECTURE_5_REVIEW) && !F.LECTURES.includes(F.LECTURE_5_REVIEW), 'the review session is in ALL but is not one of the three lectures');
ok(new Set(F.ALL.map((r) => r.id)).size === 6 && new Set(F.ALL.map((r) => r.title)).size === 6, 'ids and titles are unique');
ok(F.ALL.every((r) => /^bbbbbbbb-0000-4000-8000-\d{12}$/.test(r.id)), 'ids are UUID-shaped with a recognisable synthetic prefix');
ok(F.ALL.every((r) => r.user_id === '11111111-1111-4111-8111-111111111111'), 'every recording belongs to the harness user');
ok(F.ALL.every((r) => r.status === 'completed' && r.language === 'en' && r.original_file_path === null), 'they are completed English recordings with no stored audio');
ok(F.ALL.every((r) => r.created_at === r.updated_at && !Number.isNaN(Date.parse(r.created_at))), 'dates are valid and created equals updated');
ok(F.LECTURES.every((r) => r.recording_type === 'lecture') && F.MEETINGS.every((r) => r.recording_type === 'meeting'), 'recording types match the groups');

// segments
for (const r of F.ALL) {
  ok(r.segments.length > 0 && r.segments.every((s) => /^Speaker \d$/.test(s.sp) && s.t.trim()), `${r.title}: every segment has a speaker and text`);
  ok(r.segments.every((s, i) => s.e > s.s && (i === 0 || s.s >= r.segments[i - 1].e)), `${r.title}: segments run forward without overlapping`);
  ok(r.duration_seconds === r.segments.length * 24, `${r.title}: the duration is 24 s per line`);
}
ok(F.LECTURE_2.segments[1].s === 24 && F.LECTURE_2.segments[1].e === 46, 'a segment lasts 22 s inside its 24 s slot');

// order in time
const by = [...F.ALL].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((r) => r.title);
ok(by[0] === 'Biology Lecture 2' && by.at(-1) === 'Biology Lecture 7', 'by date the lectures run 2, then 5, then 7 (the review session between 5 and 7)');
ok(F.SYNC_1.created_at < F.SYNC_2.created_at, 'the first team sync is earlier than the second');

// planted ground truth
ok(/osmosis uses energy from atp/.test(text(F.LECTURE_2)), 'Lecture 2 wrongly says osmosis uses ATP');
ok(/i said osmosis uses atp\. that was wrong/.test(text(F.LECTURE_5)), 'Lecture 5 corrects it explicitly');
ok(F.LECTURES.every((r) => text(r).includes('osmosis')), 'osmosis comes up in all three lectures');
ok(F.ALL.filter((r) => text(r).includes('aquaporin')).map((r) => r.id).join() === F.LECTURE_7.id, 'aquaporins appear only in Lecture 7');
ok(!F.ALL.some((r) => text(r).includes('photosynthesis')), 'photosynthesis appears nowhere');
ok(F.LECTURE_5_REVIEW.title.startsWith(F.LECTURE_5.title) && F.LECTURE_5_REVIEW.id !== F.LECTURE_5.id, 'the review session has a title close to Lecture 5 but is a different recording');
ok(/monday/.test(text(F.SYNC_1)) && /moving the launch from monday to wednesday/.test(text(F.SYNC_2)), 'the launch moves from Monday to Wednesday between the two meetings');
ok(/pricing table/.test(text(F.SYNC_1)) && /pricing table still has not gone out/.test(text(F.SYNC_2)), 'the pricing table is an action item in both meetings and still open in the second');
ok(/discount/.test(text(F.SYNC_1)) && /twenty percent/.test(text(F.SYNC_2)) && !/twenty percent/.test(text(F.SYNC_1)), 'the student discount is open in the first meeting and decided in the second');

// speaker names
ok(F.NAMES.SYNC['Speaker 3'] === 'Maya', 'the meetings give Speaker 3 the name Maya');
ok(F.MEETINGS.every((r) => r.segments.some((s) => s.sp === 'Speaker 3')), 'Speaker 3 speaks in both meetings, so the name applies');

console.log(`\n${pass} checks passed`);
