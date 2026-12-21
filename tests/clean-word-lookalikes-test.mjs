// cleanText (src/lib/clean.js) leaves real words that only look like a hesitation sound, and removes a filler that opens a sentence
// after "?" or "." while keeping the question or sentence before it.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const { cleanText } = await import(new URL('../src/lib/clean.js', import.meta.url).href);

for (const s of [
  'Thumb up, drummer boy',
  'The hummus is ahead of the errand',
  'Humming is erratic, ahem',
  'Her mother heard him',
]) ok(cleanText(s) === s, `words that contain or resemble a filler are kept: "${s}"`);

const cases = [
  ['Mmm. Okay then', 'Okay then', 'a sentence that is only "Mmm." disappears'],
  ['Okay. Mmm. Right', 'Okay. Right', 'a lone "Mmm." between two sentences disappears'],
  ['Why? Er, because.', 'Why? Because.', 'after a question, "Er," goes and the next word is capitalised'],
  ['Yeah. Uh, sure.', 'Yeah. Sure.', 'after a full stop, "Uh," goes and the next word is capitalised'],
  ['See? Ah, yes!', 'See? Yes!', 'the same after "?" with a different sound'],
  ['Hmm, interesting', 'Interesting', 'a filler that opens the line is dropped and the first word capitalised'],
  ['What? Uh... what?', 'What? What?', 'a filler with a trailing ellipsis between two questions is removed'],
  ['Go on, go on, go on and then', 'Go on and then', 'a short phrase said three times with commas becomes one'],
];
for (const [from, to, msg] of cases) ok(cleanText(from) === to, msg);

ok(cleanText(cleanText('Why? Er, because. Yeah. Uh, sure.')) === cleanText('Why? Er, because. Yeah. Uh, sure.'), 'cleaning twice gives the same result as cleaning once');

console.log(`${pass} checks passed`);
