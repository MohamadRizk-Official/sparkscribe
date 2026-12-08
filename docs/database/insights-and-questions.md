# Summaries, Notes and Ask answers: `transcription_insights` and `transcription_questions`

Read from `supabase/migrations/20261008000000_phase3_insights.sql` and `20261008120000_phase3_notes.sql`. The server
side is [../api/insights.md](../api/insights.md) and [../api/ask.md](../api/ask.md); `tests/insight-kinds-db-test.mjs`
keeps the kind list in step with `server/ai/service.js`.

## Line-level text and the content version
Two columns were added to `transcriptions`:

- **`segments`**: the transcript as a JSON array of lines `{ s, e, sp, t }` (start second, end second, speaker name, text),
  so summaries and answers can point at real timestamps. `transcript_text` stays the readable copy; older rows without
  `segments` fall back to paragraphs.
- **`content_version`**: an integer starting at 1, raised by 1 by a trigger (`bump_content_version`) whenever
  `transcript_text` or `segments` change, and left alone otherwise. The browser cannot write it. Every AI result records
  the version it was made from, so an outdated result is **detected** and shown as out of date instead of passing as current.

## `transcription_insights`
One cached result per `(transcription_id, kind, recording_type)`. A single model call produces several sections at once
(for example summary, key points and chapters), so caching the call result avoids paying twice for the same transcript.

| column | rules |
|---|---|
| `kind` | `overview`, `detailed_summary`, `notes` or `insights` (`notes` was added by the second migration: same table, policies and grants, only the allowed list changed) |
| `recording_type` | `general` (default), `lecture`, `meeting`, `interview`, `podcast` or `voice_message` |
| `status` | `generating` (default), `ready` or `failed` |
| `content`, `error` | the result as JSON; the error text is at most 500 characters |
| `source_version` | the `content_version` it was made from |
| `model`, `input_tokens`, `output_tokens` | what made it |

## `transcription_questions`
Ask answers, kept so reopening a recording shows them without new requests: `question` (1 – 1000 characters), `answer`,
`refs` (a JSON array of cited lines), `found` (whether the transcript had the answer), `source_version`, model and tokens.
Indexed by recording and time. Rows are append-only for the browser: it may read, insert and delete, never update.

## Who can do what
Row-level security on both tables. A row is visible or writable only when `user_id = auth.uid()` **and**, for inserts
and (insights) updates, the parent recording belongs to the same user. `user_id` is never granted to the browser; it
defaults to `auth.uid()`.

| table | read | insert (columns) | update (columns) | delete |
|---|---|---|---|---|
| insights | own | recording, kind, recording type, status, content, error, source version, model, tokens | status, content, error, source version, model, tokens | own |
| questions | own | recording, question, answer, refs, found, source version, model, tokens | not allowed | own |

The AI server functions act with the signed-in user's own token, so they are bound by the same policies: no service-role
key is used. Deleting a recording deletes both kinds of rows (`on delete cascade`).
