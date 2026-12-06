// Small text helpers in src/lib/segments.js: parseClock and fmtClock round trips and bad input, citedIds, estimateTokens, normalizeRecordingType, and the question/answer classifiers (isFollowUp, refersToPlayback, isNegativeAnswer).
import assert from 'node:assert/strict';
const G = await import(new URL('../src/lib/segments.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(G.parseClock('0:14') === 14 && G.parseClock('1:02:03') === 3723 && G.parseClock('90') === 90, 'parseClock reads m:ss, h:mm:ss and plain seconds');
ok(G.parseClock('abc') === 0 && G.parseClock('1:xx') === 0 && G.parseClock('') === 0, 'parseClock gives 0 for text that is not a time');
ok(G.fmtClock(0) === '0:00' && G.fmtClock(59) === '0:59' && G.fmtClock(60) === '1:00', 'fmtClock shows minutes and zero-padded seconds');
ok(G.fmtClock(3599) === '59:59' && G.fmtClock(3600) === '1:00:00' && G.fmtClock(3661) === '1:01:01', 'fmtClock adds hours from one hour on');
ok(G.fmtClock(-5) === '0:00' && G.fmtClock(NaN) === '0:00' && G.fmtClock(undefined) === '0:00', 'fmtClock shows 0:00 for negative or missing times');
ok(G.fmtClock(12.9) === '0:12', 'fmtClock drops fractions of a second instead of rounding up');
ok([0, 14, 3723, 600].every((s) => G.parseClock(G.fmtClock(s)) === s), 'fmtClock then parseClock gives back whole seconds');

ok(JSON.stringify(G.citedIds('a [3] b [3, 4][5] [x] [] [6 ,7]')) === '[3,4,5,6,7]', 'citedIds lists each cited line once, in order, across [1, 2] and [1][2] forms');
ok(G.citedIds('').length === 0 && G.citedIds(null).length === 0, 'no text, no citations');

ok(G.estimateTokens('') === 0 && G.estimateTokens('abcd') === 2 && G.estimateTokens('a'.repeat(32)) === 10, 'estimateTokens counts about 3.2 characters per token, rounded up');
ok(G.normalizeRecordingType('lecture') === 'lecture' && G.normalizeRecordingType('meeting') === 'meeting', 'known recording types are kept');
ok(G.normalizeRecordingType('nope') === 'general' && G.normalizeRecordingType(undefined) === 'general', 'unknown or missing recording types become general');

ok(G.isFollowUp('Why?') && G.isFollowUp('  ok  ') && G.isFollowUp('what about shipping costs'), 'a very short question or "what about…" is a follow-up');
ok(G.isFollowUp('and the deadline') && G.isFollowUp('Is that right') && G.isFollowUp('So what is the deadline'), 'questions starting with and / is that / so are follow-ups');
ok(!G.isFollowUp('Tell me about the budget in detail please'), 'a long, self-contained question is not a follow-up');

ok(['explain this part', 'what did he just say?', 'right now', 'the part at 3:00', 'that moment'].every(G.refersToPlayback), 'questions about "this part", "just said" or "right now" refer to what is playing');
ok(!G.refersToPlayback('explain the theory'), 'a question that names no moment does not refer to playback');

ok(['No deadline was mentioned.', "It isn't specified.", 'Nothing was said about cost'].every(G.isNegativeAnswer), 'answers that say something was not mentioned are negative answers');
ok(G.isNegativeAnswer('I couldn’t find that in this recording.') && G.isNotFound("I couldn't find that in this recording."), 'the not-found sentence is recognised with a straight or curly apostrophe');
ok(!G.isNegativeAnswer('The deadline is Friday.'), 'a plain factual answer is not negative');

console.log(`\n${pass} checks passed`);
