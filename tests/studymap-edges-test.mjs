// Edge cases of the study map (server/ai/studymap.js): sectionize with no lines, one line, uneven line sizes and a missing end time;
// buildMap with ids that repeat across sections, merge groups naming unknown or repeated keys, clarity and importance when ideas are merged;
// selectConcepts with a count of zero, nothing eligible, an unreliable idea, the coverage numbers and the Essentials focus.
import assert from 'node:assert/strict';
const M = await import(new URL('../server/ai/studymap.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const seg = (id, start, end) => ({ id, start, end, text: 'x' });

// ---- sectionize
ok(M.sectionize([], () => 1).length === 1 && M.sectionize([], () => 1)[0].body.length === 0, 'no lines give one empty section');
const one = M.sectionize([seg(0, 0, 1)], () => 99999);
ok(one.length === 1 && one[0].from === 0 && one[0].to === 0 && one[0].before.length === 0 && one[0].after.length === 0, 'one line is one section with no context');
const flat = Array.from({ length: 10 }, (_, i) => seg(i, i, i + 0.9));
const sizes = M.sectionize(flat, () => 10, 30);
ok(sizes.map((s) => s.to - s.from + 1).join() === '3,3,3,1', `lines are cut when the budget is reached (${sizes.map((s) => s.to - s.from + 1).join()} lines)`);
ok(sizes.every((s) => s.body.length === s.to - s.from + 1), 'the body of a section is exactly its lines');
ok(sizes.slice(0, -1).every((s, i) => s.after[0] === flat[s.to + 1] && sizes[i + 1].before.at(-1) === flat[s.to]), 'the context after one section and before the next are the lines next to the cut');
const big = M.sectionize([seg(0, 0, 1), seg(1, 1, 2), seg(2, 2, 3)], (s) => (s.id === 0 ? 100 : 1), 50);
ok(big.length === 1 && big[0].to === 2, 'a very small last section joins the one before it even when a first line alone filled the budget');
const noEnd = Array.from({ length: 6 }, (_, i) => ({ id: i, start: i * 10, text: 'x' }));
ok(M.sectionize(noEnd, () => 10, 40).length >= 1, 'lines without an end time are still cut');
const gapCut = M.sectionize([seg(0, 0, 1), seg(1, 1, 2), seg(2, 2, 3), seg(3, 3, 4), seg(4, 30, 31), seg(5, 31, 32), seg(6, 32, 33), seg(7, 33, 34)], () => 9, 40);
ok(gapCut.length === 2 && gapCut[0].to === 3, 'a pause of 6 s or more ends a section once three quarters of the budget is used');
const noGap = M.sectionize([seg(0, 0, 1), seg(1, 1, 2), seg(2, 2, 3), seg(3, 3, 4), seg(4, 4.5, 5)], () => 9, 40);
ok(noGap.length === 1, 'the same size with no pause is not cut early');
ok(M.SECTION_TOKENS === 6000 && M.STUDY_ENGINE_3 === 3, 'the default section budget is 6000 tokens');

// ---- buildMap
const con = (id, name, importance, refs, extra = {}) => ({ id, name, kind: 'principle', importance, stance: 'own', held_by: null, summary: name, reasoning: null, clarity: 'clear', exam_words: null, evidence: name, refs, ...extra });
const empty = M.buildMap([], null);
ok(empty.topics.length === 0 && empty.concepts.length === 0, 'no sections give an empty map');
const same = M.buildMap([{ topics: [], concepts: [con('c1', 'Alpha', 'core', [1])] }, { topics: [], concepts: [con('c1', 'Beta', 'core', [9])] }], null);
ok(same.concepts.length === 2 && same.concepts.map((c) => c.name).join() === 'Alpha,Beta', 'the same id in two sections does not collide: each section has its own keys');
const dupe = M.buildMap([{ topics: [], concepts: [con('c1', 'First', 'core', [1]), con('c1', 'Second', 'core', [2])] }], null);
ok(dupe.concepts.length === 1 && dupe.concepts[0].name === 'First', 'a repeated id inside one section keeps the first');
const groups = M.buildMap([{ topics: [], concepts: [con('c1', 'A', 'supporting', [5]), con('c2', 'B', 'core', [6]), con('c3', 'C', 'minor', [7])] }], { topics: [], same: [{ keys: ['s1.c1', 's9.c9'], name: 'X' }, { keys: ['s1.c1', 's1.c2'], name: 'Y' }, { keys: ['nope'], name: 'Z' }] });
ok(groups.concepts.length === 3, 'a group naming only unknown keys is ignored, and a key already grouped is not used twice');
ok(groups.concepts.some((c) => c.name === 'A') && !groups.concepts.some((c) => c.name === 'X'), 'a group left with one known key does not rename it');
const merged = M.buildMap([{ topics: [], concepts: [con('c1', 'Murky', 'core', [3], { clarity: 'unreliable', summary: 'murky text' }), con('c2', 'Clear', 'supporting', [8], { summary: 'clear text', reasoning: 'because', exam_words: 'on the exam' })] }], { topics: [], same: [{ keys: ['s1.c1', 's1.c2'], name: 'Both' }] });
const m = merged.concepts[0];
ok(merged.concepts.length === 1 && m.name === 'Both', 'two entries merge into one concept with the given name');
ok(m.clarity === 'clear' && m.summary === 'clear text', 'if either entry is clear the concept is clear and uses the clear entry');
ok(m.importance === 'core', 'the highest importance of the merged entries is kept');
ok(m.reasoning === 'because' && m.exam_words === 'on the exam', 'reasoning and exam words are taken from whichever entry has them');
ok(m.refs.join() === '3,8', 'the lines of both entries are kept, in order');
const manyRefs = M.buildMap([{ topics: [], concepts: [con('c1', 'R', 'core', [9, 3, 3, 7, 1, 5, 4, 2, 8])] }], null);
ok(manyRefs.concepts[0].refs.length <= 9, 'lines are not lost when a concept is not merged');
const unclear = M.buildMap([{ topics: [], concepts: [con('c1', 'U', 'core', [1], { clarity: 'unreliable' }), con('c2', 'V', 'core', [2], { clarity: 'unreliable' })] }], { topics: [], same: [{ keys: ['s1.c1', 's1.c2'], name: 'UV' }] });
ok(unclear.concepts[0].clarity === 'unreliable', 'merged entries that are all unreliable stay unreliable');
const sixRefs = M.buildMap([{ topics: [], concepts: [con('c1', 'A', 'core', [1, 2, 3, 4]), con('c2', 'B', 'core', [5, 6, 7, 8])] }], { topics: [], same: [{ keys: ['s1.c1', 's1.c2'], name: 'AB' }] });
ok(sixRefs.concepts[0].refs.join() === '1,2,3,4,5,6', 'a merged concept keeps at most six lines');
const attributed = M.buildMap([{ topics: [], concepts: [con('c1', 'A', 'core', [1]), con('c2', 'B', 'supporting', [2], { stance: 'criticized', held_by: '{{S2}}' })] }], { topics: [], same: [{ keys: ['s1.c1', 's1.c2'], name: 'AB' }] });
ok(attributed.concepts[0].stance === 'criticized' && attributed.concepts[0].held_by === '{{S2}}', 'a view held by someone else is not turned into the speaker\'s own when merged');
const ids = M.buildMap([{ topics: [{ title: 'T', start_ref: 50 }], concepts: [con('c1', 'Late', 'core', [50], { topic: 'T' }), con('c2', 'Early', 'core', [2], { topic: 'T' })] }], null);
ok(ids.concepts.map((c) => c.id).join() === 'c1,c2' && ids.concepts[0].name === 'Early', 'concepts are numbered in order of their first line');
ok(ids.topics[0].start_ref === 2, 'a topic starts at its earliest concept even when its section said later');
const noRefs = M.buildMap([{ topics: [], concepts: [con('c1', 'No lines', 'core', [])] }], null);
ok(noRefs.concepts.length === 1 && noRefs.topics.every((t) => t.start_ref === null), 'a concept with no lines keeps a topic whose start is null, not Infinity');

// ---- selectConcepts
const sel = (map, n, o) => M.selectConcepts(map, n, o);
const mk = (id, topic, importance, refs = [1], clarity = 'clear') => ({ id, topic, importance, clarity, refs });
const map = { topics: [{ id: 't1', title: 'One', importance: 'major' }, { id: 't2', title: 'Two', importance: 'minor' }], concepts: [mk('c1', 't1', 'core', [1, 2]), mk('c2', 't1', 'supporting', [3]), mk('c3', 't2', 'supporting', [4]), mk('c4', 't2', 'minor', [5]), mk('c5', 't1', 'core', [6], 'unreliable')] };
let r = sel(map, 0);
ok(r.selected.length === 0 && r.coverage.topics === 1 && r.coverage.topics_covered === 0 && r.coverage.missing_topics.join() === 'One', 'a count of zero selects nothing and reports the major topic as missing');
r = sel({ topics: [], concepts: [] }, 5);
ok(r.selected.length === 0 && r.coverage.core === 0 && r.coverage.supporting_left === 0, 'an empty map selects nothing');
r = sel({}, 5);
ok(r.selected.length === 0, 'a map with no lists selects nothing without failing');
r = sel(map, 10);
ok(r.selected.map((c) => c.id).join() === 'c1,c2,c3', 'unreliable and minor ideas are never selected');
ok(r.coverage.core === 1 && r.coverage.core_covered === 1 && r.coverage.supporting_left === 0, 'coverage counts only clear core ideas');
r = sel(map, 10, { focus: 'essentials' });
ok(r.selected.map((c) => c.id).join() === 'c1' && r.coverage.supporting_left === 0, 'Essentials takes core ideas only');
r = sel(map, 1);
ok(r.selected.length === 1 && r.selected[0].id === 'c1' && r.coverage.topics_covered === 1 && r.coverage.missing_topics.length === 0, 'with room for one, the major topic\'s most important idea comes first');
ok(r.coverage.supporting_left === 2, 'supporting ideas not selected are counted as left');
const tight = sel({ topics: [{ id: 't1', title: 'A', importance: 'major' }, { id: 't2', title: 'B', importance: 'major' }, { id: 't3', title: 'C', importance: 'major' }], concepts: [mk('c1', 't1', 'core', [1]), mk('c2', 't2', 'core', [10]), mk('c3', 't3', 'core', [20])] }, 2);
ok(tight.selected.length === 2 && tight.coverage.topics === 3 && tight.coverage.topics_covered === 2 && tight.coverage.missing_topics.join() === 'C', 'when there are more major topics than items, the earliest are covered and the rest are named as missing');
const ordered = sel({ topics: [{ id: 't1', title: 'A', importance: 'major' }, { id: 't2', title: 'B', importance: 'major' }], concepts: [mk('c1', 't1', 'core', [50]), mk('c2', 't2', 'core', [5])] }, 2);
ok(ordered.selected.map((c) => c.id).join() === 'c2,c1', 'the selection is returned in the order of the recording');
const input = JSON.stringify(map);
sel(map, 3);
ok(JSON.stringify(map) === input, 'selecting does not change the map');

console.log(`\n${pass} checks passed`);
