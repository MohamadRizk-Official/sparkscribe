# Saved results: `transcription_artifacts`

Read from `supabase/migrations/20261010010000_phase5_artifacts.sql` and the later kind change in
`20261027110000_study_map_kind.sql`. The Create tools that produce these rows are described in
[../modules/create-tools-catalog.md](../modules/create-tools-catalog.md); `tests/artifact-kinds-db-test.mjs` keeps the
kind list in step with the server.

## One table for every generated output
Study guide, flashcards, quiz, definitions, exam points, meeting recap, action plan, follow-up email, reply draft,
interview Q&A and episode notes share one table, shaped like `transcription_insights`. The twelfth kind, `study_map`,
was added later: one per recording, `settings_key` `g2`, built in the background when the Create tab opens so a quiz or
flashcards started a moment later only write and check their items. It is never shown as a result.

| column | meaning |
|---|---|
| `kind` | one of the twelve kinds above (a check constraint) |
| `settings`, `settings_key` | the options chosen (for example "fewer" flashcards) and a key of at most 100 characters made from them. **`unique (transcription_id, kind, settings_key)`**: the same recording, kind and settings is generated once and then read; different settings are separate rows |
| `status` | `generating`, `ready` or `failed`. Because of the unique key, concurrent requests share one generation. A failed regeneration keeps the previous content |
| `content`, `error` | the result (JSON) and, at most 500 characters, why it failed |
| `source_version` | the transcript version it was made from. When `transcriptions.content_version` moves on, the result shows as out of date until the person asks to update it |
| `model`, `input_tokens`, `output_tokens` | what made it |
| `progress` | small state the **person** owns, such as the latest quiz score: a JSON object of at most 4,000 bytes. The only column a user changes that the AI never writes |

## Who can do what
Row-level security is on, with one policy per operation and signed-in users only:

- **read** and **delete** own rows (`user_id = auth.uid()`);
- **insert** only when `user_id` is the caller **and** the recording belongs to the caller;
- **update** with the same two conditions on the new row.

Column grants narrow this further: insert may set the recording, kind, settings, settings key, status, content, error,
source version, model and token counts; update may change status, content, error, source version, model, token counts
and `progress`. `user_id` defaults to `auth.uid()` and is never writable. `updated_at` is kept by a trigger.

## Lifetime and search
Deleting a recording deletes its results (`on delete cascade`); deleting a result never touches the recording. Generated
results are **not** part of Library search: the transcript stays the source of truth.

## The `study_map` migration
Only the kind check changed: the same list plus `study_map`. No rows were rewritten and no policy or grant changed.
Its rollback (`supabase/proposed/rollback/20261027110000_study_map_kind.down.sql`) deletes the `study_map` rows, which
only cache what can be rebuilt, and restores the old list.
