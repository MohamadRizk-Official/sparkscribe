// cleanText (src/lib/clean.js), hesitation sounds and stutters at the edges: filler at the start of a sentence, between commas, spelled long, a line that is only filler, and empty input.
import assert from 'node:assert/strict';
const { cleanText } = await import(new URL('../src/lib/clean.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(cleanText('Um, hello there.') === 'Hello there.', 'a filler that starts the line is dropped and the next word is capitalised');
ok(cleanText('We, uh, need this.') === 'We need this.', 'a filler between two commas goes with both commas');
ok(cleanText('Ummm so UH okay') === 'So okay', 'stretched and upper-case fillers (Ummm, UH) are removed');
ok(cleanText('Er... fine') === 'Fine', 'a filler followed by an ellipsis is removed with it');
ok(cleanText('I- I think') === 'I think', 'a stutter fragment before the full word is removed');
ok(cleanText('w- we went') === 'we went', 'a lower-case stutter fragment is removed too');
ok(cleanText('Hmmm.') === 'Hmmm.', 'a line that is only filler is kept as it was, not emptied');
ok(cleanText('uh') === 'uh', 'a single filler word is kept as the line, not deleted');
ok(cleanText('') === '', 'empty text stays empty');
ok(cleanText(null) === '' && cleanText(undefined) === '', 'null and undefined give an empty string');
ok(cleanText('   ') === '   ', 'whitespace-only text is returned unchanged');
ok(cleanText('Wait 2 2 times') === 'Wait 2 2 times', 'repeated numbers are left alone');

console.log(`\n${pass} checks passed`);
