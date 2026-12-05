// Filler and stutter removal in src/lib/clean.js (cleanText): spelling variants, sentence starts, text left alone.
import assert from 'node:assert/strict';
const { cleanText } = await import(new URL('../src/lib/clean.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const eq = (got, want, msg) => { assert.equal(got, want, msg); pass++; console.log('ok -', msg); };

eq(cleanText('So, um, I think I think we should go.'), 'So I think we should go.', 'a mid-sentence filler and a repeated phrase are both removed');
eq(cleanText('HMM what'), 'What', 'a sentence-leading filler is dropped (any case) and the next word is capitalised');
eq(cleanText('Well, uh... okey'), 'Well... okey', 'a filler between a word and an ellipsis leaves the ellipsis');
eq(cleanText('I- I think so'), 'I think so', 'a stutter fragment ("I-") is removed');
eq(cleanText('The the cat sat sat down'), 'The cat sat down', 'directly repeated words collapse to one');
eq(cleanText('no, no, no'), 'no, no, no', 'comma-separated emphasis is kept');
eq(cleanText('2 2 apples'), '2 2 apples', 'repeated numbers are left alone');
eq(cleanText('Um'), 'Um', 'a line that is only filler stays visible instead of vanishing');
eq(cleanText('uh, hmm.'), 'uh, hmm.', 'several fillers and nothing else also stays as written');
eq(cleanText(''), '', 'empty text stays empty');
eq(cleanText('  '), '  ', 'blank text is returned as given');
eq(cleanText(null), '', 'null is treated as empty');
eq(cleanText(undefined), '', 'undefined is treated as empty');
eq(cleanText('Plain sentence stays.'), 'Plain sentence stays.', 'text without filler is unchanged');
console.log(`\n${pass} checks passed`);
