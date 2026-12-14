// WhisperControl in timestamp mode (src/engine/decoding.js, timestampRules): Whisper's timestamp grammar driven by hand-made logits.
// A clip starts with a timestamp, a segment is "start, text…, end", timestamps never go backwards or past the clip's real end,
// a segment that closes at the end of the audio finishes the clip, and a timestamp wins over text when its total probability is higher.
// A small stand-in vocabulary: text 0–27, <|notimestamps|> 28, <|endoftext|> 29, timestamps 30…130 (one per 20 ms, 2 s clip).
import assert from 'node:assert/strict';
const { WhisperControl } = await import(new URL('../src/engine/decoding.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const NOTS = 28, EOS = 29, BEGIN = 30, LAST = 100, V = BEGIN + LAST + 5, EN = 25, TRANSCRIBE = 26;
const TS = (i) => BEGIN + i;
const logits = (fill = 0) => ({ data: new Float32Array(V).fill(fill) });
const allowed = (data) => [...data].map((x, i) => (x > -Infinity ? i : -1)).filter((i) => i >= 0);
const make = (over = {}) => new WhisperControl({ promptLen: 2, forced: [EN, TRANSCRIBE], noSpeechId: null, suppress: [], eosId: EOS, budgets: [50],
  timestamps: { begin: BEGIN, noTimestampsId: NOTS, maxIndex: [LAST], maxInitialIndex: 50 }, ...over });
const step = (gen, data = logits().data, over = {}) => { const l = { data }; make(over)._call([[20, 21, EN, TRANSCRIBE, ...gen]], [l]); return l.data; };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---- the first token
let d = step([]);
ok(allowed(d).join() === range(TS(0), TS(50)).join(), 'a clip must start with a timestamp, no later than the first second (index 50)');
ok(d[NOTS] === -Infinity && d[EOS] === -Infinity, '<|notimestamps|> and an immediate end are impossible');
d = step([], logits().data, { timestamps: { begin: BEGIN, noTimestampsId: NOTS, maxIndex: [10], maxInitialIndex: 50 } });
ok(allowed(d).join() === range(TS(0), TS(10)).join(), 'a clip shorter than that limit starts no later than its own end');

// ---- after the start timestamp: text, not a second timestamp
d = step([TS(5)]);
ok(allowed(d).every((t) => t < BEGIN) && d[NOTS] === -Infinity && allowed(d).includes(EOS) && allowed(d).includes(3), 'after the start of a segment only text (or the end) can follow');

// ---- text then a timestamp
const wantTs = (data) => allowed(data).every((t) => t >= BEGIN);
d = step([TS(5), 3, 4]);
ok(allowed(d).every((t) => t >= TS(5) + 1), 'after some text, a timestamp must come later than the segment\'s start');
ok(!allowed(d).includes(TS(5)) && !allowed(d).includes(TS(4)) && allowed(d).includes(TS(6)), 'timestamps never go backwards (the start itself is not allowed again)');
ok(wantTs(d), 'with every token equally likely, the many timestamps together outweigh any single text token, so a timestamp is chosen');
const favoured = logits().data; favoured[7] = 30;
d = step([TS(5), 3, 4], favoured);
ok(d[7] === 30 && allowed(d).some((t) => t < BEGIN), 'a text token the model clearly prefers keeps the text possible');
ok(Math.max(...allowed(d)) === TS(LAST), 'no timestamp is possible past the end of this clip\'s audio (index 100)');

// ---- a closed segment: another timestamp or the end
const endLikely = logits().data; endLikely[EOS] = 30;
d = step([TS(10), 3, 4, TS(20)], endLikely);
ok(allowed(d).join() === [EOS, ...range(TS(20), TS(LAST))].join(), 'after "start, text, end" the next token is the end, or the start of the next segment at or after that end');
d = step([TS(10), 3, 4, TS(20)]);
ok(allowed(d).join() === range(TS(20), TS(LAST)).join(), 'with nothing preferred, the timestamps outweigh the end token and another segment starts');
d = step([TS(10), 3, 4, TS(74)], endLikely);
ok(allowed(d).includes(TS(80)) && allowed(d).length > 2, 'a segment that closes more than half a second before the end of the audio lets the clip go on');
d = step([TS(10), 3, 4, TS(75)]);
ok(allowed(d).join() === String(EOS), 'a segment that closes within 0.5 s of the end of the audio ends the clip');
d = step([TS(10), 3, 4, TS(100)]);
ok(allowed(d).join() === String(EOS), 'a segment that closes exactly at the end of the audio ends the clip');

// ---- budget counts text only
const budget2 = { budgets: [2] };
d = step([TS(5), 3], logits().data, budget2);
ok(allowed(d).length > 1, 'with a budget of 2 text tokens, a timestamp and one word are still within it');
d = step([TS(5), 3, 4], logits().data, budget2);
ok(allowed(d).join() === String(EOS), '…and two words use it up, whatever timestamps there are');
d = step([TS(5), 3, TS(6), 4, TS(7)], logits().data, budget2);
ok(allowed(d).join() === String(EOS), 'timestamps in between do not count toward the budget');

console.log(`\n${pass} checks passed`);
