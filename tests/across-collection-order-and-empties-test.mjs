// loadCollection (server/ai/across.js): duplicates, recordings without text, and how R1, R2… are handed out.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const X = await import(new URL('../server/ai/across.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const err = async (p) => { try { await p; return null; } catch (e) { return e; } };

const U = '11111111-1111-4111-8111-111111111111';
const id = (n) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const one = (t) => [{ s: 0, e: 5, sp: 'Speaker 1', t }];
const db = memoryStore({ userId: U });
const row = (n, created_at, title, segments) => db.seed({ id: id(n), user_id: U, created_at, title, duration_seconds: 60, transcript_text: 'x', segments });
row(1, '2026-10-01T10:00:00Z', 'Beta', one('Hello from beta today.'));
row(2, '2026-10-01T10:00:00Z', 'Alpha', one('Hello from alpha today.'));
row(3, '2026-09-01T10:00:00Z', 'Oldest', one('Hello from the oldest one.'));
row(4, '2026-10-05T10:00:00Z', 'Blank', []);
row(5, '2026-10-06T10:00:00Z', 'Blank too', []);

let e = await err(X.loadCollection(db, [id(1), id(1)], { max: 12 }));
ok(e?.code === 'bad_request', 'the same recording twice counts once, so it is not a collection');

e = await err(X.loadCollection(db, [id(1), id(4)], { max: 12 }));
ok(e?.status === 422 && e.code === 'empty', 'one recording with text and one without leaves fewer than two, so it is refused');

e = await err(X.loadCollection(db, [id(1), id(4), id(5)], { max: 12 }));
ok(e?.status === 422 && e.code === 'empty', 'one with text among several blank ones is refused the same way');

const recs = await X.loadCollection(db, [id(1), id(4), id(2), id(3)], { max: 12 });
ok(recs.length === 3, 'a blank recording is dropped when two or more others have text');
ok(recs.map((r) => r.title).join() === 'Oldest,Alpha,Beta', 'recordings are ordered oldest first, and the same day is ordered by title');
ok(recs.map((r) => r.label).join() === 'R1,R2,R3', 'labels are handed out after the blank one is dropped, so there is no gap');
ok(recs.every((r) => r.segments.length > 0), 'every recording that is kept has text');

console.log(`\n${pass} checks passed`);
