// Across-recordings passage choice (across.js selectAcross, loadCollection): keywords and key-point lines rank passages, and R1 is the oldest.
// Expanded keywords find passages when the question's own words match nothing; an overlong collection is refused as too_long.
import assert from 'node:assert/strict';
const X = await import(new URL('../server/ai/across.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const filler = 'filler words go here and there '.repeat(6);
const mk = (label, topic, n) => ({
  label,
  segments: Array.from({ length: n }, (_, id) => ({ id, start: id * 5, end: id * 5 + 5, speaker: 'S1', text: (id % 20 === 7 ? topic + ' ' : '') + filler })),
});
const recs = [mk('R1', 'osmosis', 200), mk('R2', 'photosynthesis', 200), mk('R3', 'nothing', 200)];
const count = (sel, label) => sel.ids.get(label).length;

// ---- keywords
let sel = X.selectAcross(recs, { question: 'zzzzz', budget: 2000 });
ok(sel.mode === 'retrieval' && [...sel.ids.values()].every((ids) => ids.length === 0), 'a question that matches nothing selects no lines');
sel = X.selectAcross(recs, { question: 'zzzzz', keywords: ['osmosis'], budget: 2000 });
ok(count(sel, 'R1') > 0 && count(sel, 'R2') === 0 && count(sel, 'R3') === 0, 'a keyword the model added finds the passage even when the question\'s own words match nothing');
ok(sel.ids.get('R1').some((id) => id % 20 === 7), 'and the lines chosen include the one that contains the keyword');
sel = X.selectAcross(recs, { question: 'zzzzz', keywords: ['osmosis photosynthesis'], budget: 2000 });
ok(count(sel, 'R1') > 0 && count(sel, 'R2') > 0, 'every word of a multi-word keyword counts: both recordings are found');
sel = X.selectAcross(recs, { question: 'osmosis', keywords: ['photosynthesis'], budget: 2000 });
ok(count(sel, 'R1') > 0 && count(sel, 'R2') > 0, 'keywords add to the question\'s words rather than replacing them');

// ---- priority: lines behind matching key points
const far = 150; // a line that contains none of the question's words
const one = (label, topic) => ({ label, segments: Array.from({ length: 200 }, (_, id) => ({ id, start: id * 5, end: id * 5 + 5, speaker: 'S1', text: (id === 7 ? topic + ' ' : '') + filler })) });
const pair = [one('R1', 'osmosis'), one('R2', 'photosynthesis'), one('R3', 'nothing')]; // the topic is said once in each, so the budget has room for more
const without = X.selectAcross(pair, { question: 'osmosis', budget: 2000 });
const withPriority = X.selectAcross(pair, { question: 'osmosis', budget: 2000, priority: new Map([['R1', new Set([far])]]) });
ok(!without.ids.get('R1').includes(far), 'without a priority, a passage with no matching word is not chosen');
ok(withPriority.ids.get('R1').includes(far), 'a line behind a matching key point is chosen even though its own words do not match');
ok(withPriority.ids.get('R1').includes(7), 'the passage that matches the question is still chosen');
ok(count(withPriority, 'R2') === 0 && count(withPriority, 'R3') === 0, 'a priority on one recording does not pull in the others');
ok(JSON.stringify([...X.selectAcross(pair, { question: 'osmosis', budget: 2000, priority: new Map() }).ids]) === JSON.stringify([...without.ids]), 'an empty priority map changes nothing');

// ---- the whole collection fits: nothing is ranked
sel = X.selectAcross([mk('R1', 'osmosis', 3), mk('R2', 'x', 2)], { question: 'zzzzz' });
ok(sel.mode === 'full' && sel.ids.get('R1').join() === '0,1,2' && sel.ids.get('R2').join() === '0,1', 'a collection within the budget is sent whole whatever the question');

// ---- loadCollection: labels follow the recordings' dates
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const row = (n, title, created_at) => ({ id: id(n), title, created_at, content_version: 1, duration_seconds: 60, segments: [{ s: 0, e: 5, sp: 'Speaker 1', t: `words of recording ${n}` }] });
const dbOf = (rows) => ({ async getTranscription(i) { return rows.find((r) => r.id === i) || null; } });
let rows = [row(1, 'Zebra', '2026-03-01T00:00:00Z'), row(2, 'Apple', '2026-01-01T00:00:00Z'), row(3, 'Mango', '2026-02-01T00:00:00Z')];
let got = await X.loadCollection(dbOf(rows), [id(1), id(2), id(3)], { max: 12 });
ok(got.map((r) => `${r.label}=${r.title}`).join() === 'R1=Apple,R2=Mango,R3=Zebra', 'R1 is the oldest recording, whatever order the ids were chosen in');
rows = [row(1, 'Beta', '2026-01-01T00:00:00Z'), row(2, 'Alpha', '2026-01-01T00:00:00Z')];
got = await X.loadCollection(dbOf(rows), [id(1), id(2)], { max: 12 });
ok(got.map((r) => r.title).join() === 'Alpha,Beta', 'recordings made at the same moment are ordered by title');
rows = [row(1, 'Undated', null), row(2, 'Dated', '2026-01-01T00:00:00Z')];
got = await X.loadCollection(dbOf(rows), [id(1), id(2)], { max: 12 });
ok(got[0].title === 'Undated' && got[0].createdAt === null, 'a recording with no date sorts first (an empty date is the smallest)');
rows = [{ ...row(1, '', '2026-01-01T00:00:00Z') }, row(2, 'Named', '2026-01-02T00:00:00Z')];
got = await X.loadCollection(dbOf(rows), [id(1), id(2)], { max: 12 });
ok(got[0].title === 'Untitled recording' && got[0].version === 1 && got[0].duration === 60, 'a recording without a title is called "Untitled recording"; its version and duration come from the row');

// ---- loadCollection: a collection that is too long to rank
const huge = 'word '.repeat(1_000_000); // about 5 MB, about 1.56 million tokens at 3.2 characters each
const big = (n) => ({ ...row(n, `Long ${n}`, '2026-01-01T00:00:00Z'), segments: [{ s: 0, e: 5, sp: 'Speaker 1', t: huge }] });
let e = null;
try { await X.loadCollection(dbOf([big(1), row(2, 'Short', '2026-01-02T00:00:00Z')]), [id(1), id(2)], { max: 12 }); } catch (err) { e = err; }
ok(e?.status === 422 && e.code === 'too_long' && /too long to search together/.test(e.message), 'over 1.5 million tokens in all is a 422 too_long, asking for fewer recordings');
e = null;
try { got = await X.loadCollection(dbOf([{ ...big(1), segments: [{ s: 0, e: 5, sp: 'Speaker 1', t: 'word '.repeat(400_000) }] }, row(2, 'Short', '2026-01-02T00:00:00Z')]), [id(1), id(2)], { max: 12 }); } catch (err) { e = err; }
ok(e === null && got.length === 2, 'a long collection under the limit (about 625,000 tokens) is accepted');
console.log(`\n${pass} checks passed`);
