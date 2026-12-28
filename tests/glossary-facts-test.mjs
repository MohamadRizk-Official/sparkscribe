// docs/GLOSSARY.md quotes numbers and names from the code (the full-context limit, chunk size, review steps, states, stances, Across size); they must still match.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

process.env.AI_PROVIDER = 'mock';
const root = new URL('../', import.meta.url);
const { FULL_CONTEXT_TOKENS, buildChunks, needsRetrieval } = await import(new URL('server/ai/retrieve.js', root).href);
const { INTERVALS } = await import(new URL('src/insights/srs.js', root).href);
const { STATE } = await import(new URL('src/insights/focus-review.js', root).href);
const { STANCES } = await import(new URL('server/ai/study.js', root).href);
const { MIN_RECORDINGS, ASK_MAX_RECORDINGS } = await import(new URL('server/ai/across.js', root).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const doc = readFileSync(new URL('docs/GLOSSARY.md', root), 'utf8');
const row = (term) => doc.split('\n').find((l) => l.startsWith(`| **${term}**`)) || '';

// full vs retrieval
ok(FULL_CONTEXT_TOKENS === 7000 && /about 7000 tokens or less/.test(row('full vs retrieval mode')), 'the glossary says 7000 tokens, the limit in retrieve.js');
const shortLines = [{ id: 0, start: 0, end: 5, speaker: 'A', text: 'hello there' }];
ok(needsRetrieval(shortLines) === false, 'a short transcript is sent whole');
const longLines = Array.from({ length: 400 }, (_, i) => ({ id: i, start: i * 5, end: i * 5 + 4, speaker: 'A', text: 'this is a reasonably long sentence about osmosis and membranes and water moving around' }));
ok(needsRetrieval(longLines) === true, 'a long transcript is searched, not sent whole');

// chunks: 75 seconds or 170 words
ok(/at most 75 seconds or 170 words/.test(row('chunk')), 'the glossary gives the chunk size as 75 seconds or 170 words');
const chunks = buildChunks(Array.from({ length: 300 }, (_, i) => ({ id: i, start: i, end: i + 1, speaker: 'A', text: 'one two three four five six seven eight nine ten' })));
ok(chunks.every((c) => c.end - c.start <= 75 && c.words <= 170), 'no chunk spans more than 75 seconds or holds more than 170 words');
ok(chunks.length > 1 && chunks.some((c) => c.words > 100), 'chunks are filled up, not cut into tiny pieces');
ok(chunks.flatMap((c) => c.ids).join() === Array.from({ length: 300 }, (_, i) => i).join(), 'every line lands in exactly one chunk, in order');

// SRS
const days = doc.match(/after ([\d, ]+) or (\d+) days/);
ok(days && [...days[1].split(',').map((x) => Number(x.trim())), Number(days[2])].join() === INTERVALS.join(), `the glossary's review days (${INTERVALS.join(', ')}) are the ladder in srs.js`);

// focus review states
const fr = row('Focused Review');
ok(Object.values(STATE).every((s) => fr.includes('`' + s + '`')) && /four states/.test(fr), 'all four review states are named, and the glossary says four');

// concepts and stances
const con = row('concept');
ok(['core', 'supporting', 'minor'].every((v) => con.includes('`' + v + '`')), 'the three importance levels are named');
ok(['own', 'attributed', 'criticized'].every((s) => STANCES.includes(s) && con.includes('`' + s + '`')), 'the stances named in the glossary exist in the code');

// across
ok(new RegExp(`\\(${MIN_RECORDINGS} to ${ASK_MAX_RECORDINGS}\\)`).test(row('Across')), `Across is described as ${MIN_RECORDINGS} to ${ASK_MAX_RECORDINGS} recordings`);

// links
const links = [...doc.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map((m) => m[1]).filter((l) => !/^https?:/.test(l));
ok(links.length > 5 && links.every((l) => existsSync(new URL(`docs/${l}`, root))), `every guide the glossary links to exists (${links.length} links)`);

console.log(`\n${pass} checks passed`);
