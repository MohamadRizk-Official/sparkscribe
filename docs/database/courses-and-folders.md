# Courses (folders) and exam dates

In the app a **course** is a Library **folder**. Read from `supabase/migrations/20261009000000_phase4_library.sql` and
`20261017200000_course_exams.sql`. The browser code is `src/lib/library.js` (folders and course exams) and
`src/home/exam.js` (see [../modules/exam.md](../modules/exam.md)).

## `folders`
| column | rules |
|---|---|
| `name` | 1 to 80 characters after trimming |
| `exam_date` | optional date between 2020-01-01 and 2100-12-31 (`folders_exam_date_range`) |
| `exam_topics` | optional text of at most 1000 characters (`folders_exam_topics_len`) |
| `user_id` | defaults to `auth.uid()`, never writable by the browser |

A unique index on `(user_id, lower(btrim(name)))` stops two folders with the same name for one person, ignoring case and
surrounding spaces. It also serves as the `user_id` index. The browser turns the two constraint errors into friendly
messages: code `23505` becomes "You already have a course with that name.", `23514` on a name becomes "Course names
need 1–80 characters.", and `23514` on an exam becomes "Pick a date between 2020 and 2100, and keep the topics under
1000 characters."

## `folder_items`
The membership of a recording in a folder: primary key `(folder_id, transcription_id)`, so a recording can be in
several folders but only once in each. Both foreign keys cascade: **deleting a folder deletes only its memberships,
never the recordings**, and deleting a recording removes it from every folder.

Inserting a membership needs all three of: `user_id` is the caller, the folder belongs to the caller, and the recording
belongs to the caller (the `folder_items: insert own` policy). Nobody can file a recording into someone else's folder.

## Privileges
| table | select | insert | update | delete |
|---|---|---|---|---|
| `folders` | own | `name` | `name`, `exam_date`, `exam_topics` | own |
| `folder_items` | own | `folder_id`, `transcription_id` | not allowed | own |

Row-level security on both, with one policy per operation matching `auth.uid()`. The exam columns are limited to the
caller's own rows by the existing "folders: update own" policy, so the exam migration added no function, no
`security definer` and nothing readable by `anon`.

## The exam migration is additive
Two nullable columns with no default: a catalogue-only change, no table rewrite and no long lock. Every folders query in
the app names its columns, so production code was unaffected. The columns live on the folder row, so deleting the course
or the account removes them. Until the database has the columns, `listCourseExams()` reads the missing-column error
(`42703` or `PGRST204`) as "exams are not offered" and returns `null`.
Rollback: `supabase/proposed/rollback/20261017200000_course_exams.down.sql`.
