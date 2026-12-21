// Word-level speaker attribution when the hypothesis drops or adds words (src/lib/metrics.js speakerAttribution).
import assert from 'node:assert/strict';
import { speakerAttribution } from '../src/lib/metrics.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const ref = [{ speaker: 'A', text: 'good morning everyone' }, { speaker: 'B', text: 'thanks for coming today' }];

// words the transcript missed are not counted as attribution errors: only aligned words are compared
let s = speakerAttribution(ref, [{ speaker: 'S1', text: 'good everyone' }, { speaker: 'S2', text: 'thanks coming today' }]);
ok(s.words === 5 && s.errors === 0 && s.wder === 0, 'dropped words are skipped; the five aligned words are all attributed correctly');

// extra words the transcript invented are skipped too
s = speakerAttribution(ref, [{ speaker: 'S1', text: 'good morning uh everyone' }, { speaker: 'S2', text: 'thanks for coming today' }]);
ok(s.words === 7 && s.errors === 0, 'an inserted word is not matched to anything and costs nothing');

// no transcript at all: nothing aligned, so no rate to speak of
s = speakerAttribution(ref, []);
ok(s.words === 0 && s.wder === 0 && s.errors === 0, 'with nothing aligned the rate is 0, not NaN');
ok(s.refSpeakers === 2 && s.hypSpeakers === 0, 'speaker counts still come from the whole texts');

// a hypothesis speaker that has no counterpart is an error on each of its words
s = speakerAttribution([{ speaker: 'A', text: 'one two three' }], [{ speaker: 'S1', text: 'one two' }, { speaker: 'S2', text: 'three' }]);
ok(s.words === 3 && s.errors === 1 && s.falseChanges === 1, 'splitting one person into two gives one wrong word and one false speaker change');

console.log(`${pass} checks passed`);
