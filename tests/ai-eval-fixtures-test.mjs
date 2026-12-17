// The fixed evaluation recordings (qa/ai-eval/fixtures.mjs): every case is well formed, its planted concepts and traps are shaped as metrics.mjs expects, and segmentsOf lays the lines out in time without overlaps.
import assert from 'node:assert/strict';
const { CASES, segmentsOf } = await import(new URL('../qa/ai-eval/fixtures.mjs', import.meta.url).href);
const { measure } = await import(new URL('../qa/ai-eval/metrics.mjs', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

ok(CASES.length >= 6, `there are several evaluation cases (${CASES.length})`);
ok(new Set(CASES.map((c) => c.id)).size === CASES.length, 'case ids are unique');
ok(CASES.every((c) => /^[a-z]+(-[a-z]+)*$/.test(c.id)), 'case ids are lower-case words joined by hyphens (they become file names)');
ok(CASES.every((c) => c.title && c.type && c.minutes > 0 && Array.isArray(c.lines) && c.lines.length > 0), 'every case has a title, a recording type, a length and lines');
ok(['lecture', 'meeting', 'interview', 'voice_message'].every((t) => CASES.some((c) => c.type === t)), 'lectures, meetings, interviews and voice notes are all represented');
ok(CASES.every((c) => c.lines.every((l) => Array.isArray(l) && l.length === 2 && /^Speaker \d+$/.test(l[0]) && typeof l[1] === 'string' && l[1].trim())), 'every line is [ "Speaker N", text ] with text');

// planted truth is shaped the way measure() reads it
for (const c of CASES) {
  ok(c.traps.every((g) => Array.isArray(g) && g.length > 0 && g.every((w) => typeof w === 'string' && w)), `${c.id}: traps are non-empty groups of words`);
  ok(c.concepts.every(([name, groups]) => typeof name === 'string' && groups.length > 0 && groups.every((g) => Array.isArray(g) && g.length > 0)), `${c.id}: every concept has a name and at least one keyword group`);
  ok(c.positions.every((p) => p.about.every((re) => re instanceof RegExp) && p.holder instanceof RegExp), `${c.id}: positions use regular expressions for "about" and "holder"`);
}
ok(CASES.find((c) => c.id === 'short-note').concepts.length === 0 && CASES.find((c) => c.id === 'short-note').little === true, 'the short note plants no concepts and is marked "little"');
ok(CASES.find((c) => c.id === 'transcription-errors').noisy === true, 'the recognition-errors case is marked noisy');

// the lecture with recognition errors differs from the clean one, and has the same number of lines
const clean = CASES.find((c) => c.id === 'academic-lecture');
const noisy = CASES.find((c) => c.id === 'transcription-errors');
ok(clean.lines.length === noisy.lines.length, 'the noisy lecture has the same number of lines as the clean one');
ok(noisy.lines.some(([, t], i) => t !== clean.lines[i][1]), 'some of its lines carry recognition errors');
ok(noisy.lines.every(([sp], i) => sp === clean.lines[i][0]), 'the speakers are unchanged by the errors');
ok(noisy.lines.some(([, t]) => t.includes('[inaudible]')), 'at least one line is garbled with [inaudible]');

// segmentsOf
for (const c of CASES) {
  const segs = segmentsOf(c);
  ok(segs.length === c.lines.length, `${c.id}: one segment per line`);
  ok(segs.every((s, i) => s.sp === c.lines[i][0] && s.t === c.lines[i][1]), `${c.id}: speaker and text are copied unchanged`);
  ok(segs.every((s) => s.e > s.s) && segs.every((s, i) => i === 0 || s.s >= segs[i - 1].e), `${c.id}: segments run forward without overlapping`);
  ok(segs[0].s === 0 && segs.at(-1).e <= c.minutes * 60, `${c.id}: they start at 0 and end inside the recording`);
}
const tiny = segmentsOf({ minutes: 1, lines: [['Speaker 1', 'a'], ['Speaker 2', 'b']] });
ok(tiny[0].s === 0 && tiny[0].e === 29.5 && tiny[1].s === 30 && tiny[1].e === 59.5, 'each line gets an equal share of the minutes, ending half a second before the next');

// a planted concept is reachable: the clean lecture's own words satisfy its concepts
const m = measure('flashcards', { cards: clean.lines.map(([, t]) => ({ front: t, back: t })) }, clean);
ok(m.coverage.split('/')[0] === m.coverage.split('/')[1], `the clean lecture's own text covers every planted concept (${m.coverage})`);
ok(m.trapHits > 0, 'and a card made from its logistics lines is caught as a trap');

console.log(`\n${pass} checks passed`);
