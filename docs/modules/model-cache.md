# Model-file cache (`src/engine/model-cache.js`)

The Cache Storage backend handed to transformers.js (`env.customCache`). Covered indirectly by `tests/model-cache-test.mjs`.

## Why it exists
Chromium (Chrome, Edge) refuses a single cache entry larger than 256 MiB, so the 353 MiB Whisper large-v3-turbo encoder
was never stored and was downloaded on every visit. Large files are therefore split.

## How it stores a file
- Files up to `PART_BYTES` (128 MiB) are stored as one ordinary entry, exactly as before. Entries written by older
  versions keep working.
- Larger files are stored as `ceil(size / PART_BYTES)` parts. Each part's key is the file URL plus a
  `sparkscribe-part=<i>` query parameter (`&` if the URL already has a query), because Cache Storage ignores fragments.
- A small **index entry** under the plain URL is written **last**. It has an empty body and carries two headers:
  `x-sparkscribe-parts` (number of parts) and `x-sparkscribe-size` (total bytes).
- Before writing parts, any old entry for the key is deleted so an old index never points at new parts.

## How it reads a file
`match` returns the plain entry if it has no parts header. Otherwise it reads every part and joins them. It returns
`undefined` (the file is downloaded again) if any part is missing or the joined size differs from the index. The
internal headers are removed from the returned `Response`, which gets a correct `content-length`.

## Failure behaviour
`chunkedCache()` wraps the real cache so a broken Cache Storage (damaged profile, full disk) never fails a
transcription: a failed `match` counts as "not cached", a failed `put` is skipped, a failed `has` returns `false`.
`has` looks only at the entry or its small index; nothing is read into memory.

## Damage and boundaries, as tested
`tests/model-cache-parts-damage-test.mjs` uses a part size of four bytes so every case is small:
- **Every kind of damage is a miss, never wrong bytes.** A part that is missing, a part of the wrong length (the joined size
  no longer equals the recorded size), an index whose parts have all gone, and a file that was never stored all return
  "not cached", so the file is simply downloaded again.
- **Size boundaries.** A file that declares a length within one part, and a file of exactly one part with no declared
  length, are stored as a single entry. One byte more needs two parts plus the index.
- **Order of writes.** The parts are written first and the index last, so a half-written set is never matched. Storing a
  file again deletes the old index first, then writes the new set.
- **The joined file** is a normal 200 response with its real `content-length`, the other stored headers (such as
  `content-type`), and no bookkeeping headers.
- A request object with a `url` is accepted as well as a URL string, and a URL that already has a query keeps it
  (`…?v=2&sparkscribe-part=0`).
