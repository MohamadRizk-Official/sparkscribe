// Display formats for recordings (src/lib/segments.js, src/lib/transcripts.js, src/lib/metrics.js): lengths, language names, percentages and the model's numbered lines.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };
const S = await import(new URL('../src/lib/segments.js', import.meta.url).href);
const T = await import(new URL('../src/lib/transcripts.js', import.meta.url).href);
const M = await import(new URL('../src/lib/metrics.js', import.meta.url).href);

eq(T.fmtDuration(null), '—', 'a recording with no length shows a dash');
eq(T.fmtDuration(undefined), '—', 'so does a missing length');
eq(T.fmtDuration(0), '0:00', 'zero is 0:00');
eq(T.fmtDuration(-5), '0:00', 'a negative length is clamped to 0:00');
eq(T.fmtDuration(9), '0:09', 'seconds are padded');
eq(T.fmtDuration(59.6), '1:00', 'fractions round to the nearest second, carrying into the minute');
eq(T.fmtDuration(754), '12:34', 'minutes and seconds');
eq(T.fmtDuration(3600), '1:00:00', 'an hour switches to h:mm:ss');
eq(T.fmtDuration(3725), '1:02:05', 'minutes and seconds are padded inside an hour');

eq(T.langName(''), '', 'no language code gives an empty name');
eq(T.langName(null), '', 'a null language gives an empty name');
eq(T.langName('en'), 'English', 'en is English');
eq(T.langName('fr'), 'French', 'fr is French');
eq(typeof T.langName('zz-not-a-code!'), 'string', 'a malformed code never throws');

eq(M.pct(0), '0.0%', 'zero percent keeps one decimal');
eq(M.pct(0.5), '50.0%', 'a half is 50.0%');
eq(M.pct(0.1234), '12.3%', 'rounds to one decimal');
eq(M.pct(1), '100.0%', 'one is 100.0%');

eq(S.modelLine({ id: 4, start: 75, speaker: 'Maya', text: 'Hello there.' }), '[4] 1:15 Maya: Hello there.', 'a numbered line carries id, clock, speaker and text');
eq(S.NOT_FOUND, "I couldn't find that in this recording.", 'the "not found" answer is the fixed sentence');

console.log(`${pass} checks passed`);
