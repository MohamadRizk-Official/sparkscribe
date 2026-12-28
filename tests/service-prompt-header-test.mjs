// service (server/ai/service.js): the header line the model sees before the transcript (length, speaker codes and shares).
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
process.env.AI_PROVIDER = 'mock';
const root = new URL('../', import.meta.url).href;
const svc = await import(root + 'server/ai/service.js');
const { getProvider } = await import(root + 'server/ai/provider.js');

// record what the provider is sent, then let the mock answer as usual
const provider = getProvider();
const real = provider.complete.bind(provider);
const sent = [];
provider.complete = async (args) => { sent.push(args.messages[0].content[0].text); return real(args); };

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const T = '11111111-2222-4333-8444-555555555555';
const log = console.log;
const headerFor = async (row, segments, kind = 'overview') => {
  const db = memoryStore();
  db.seed({ id: T, title: 'x', transcript_text: 'x', segments, ...row });
  sent.length = 0;
  console.log = () => {}; // the usage meter writes a log line per request
  try { await svc.generate(db, { transcriptionId: T, kind }); } finally { console.log = log; }
  return sent[0].split('\n')[0];
};
const segs = [
  { s: 0, e: 60, sp: 'Speaker 1', t: 'hello there everyone.' },
  { s: 61, e: 90, sp: 'Speaker 2', t: 'hi.' },
  { s: 91, e: 120, sp: 'Unknown', t: 'hm.' },
];

const h1 = await headerFor({ duration_seconds: 60 }, segs);
ok(h1.startsWith('Recording length: about 1 minute. '), 'one minute is singular');
ok(h1.includes('S1 = "Speaker 1" (60% of the words)'), 'the speaker with three of five words is S1 at 60%');
ok(h1.includes('S2 = "Speaker 2" (20% of the words)'), 'the speaker with one of five words is S2 at 20%');
ok(!/S3 =/.test(h1), 'the "Unknown" speaker gets no code of its own');
ok(h1.includes('{{S1}}') && h1.includes('Never write a speaker\'s name or code any other way'), 'the header tells the model to write codes in double braces');

ok((await headerFor({ duration_seconds: 0 }, segs)).startsWith('Recording length: about 2 minutes.'), 'a stored length of 0 falls back to the end of the last line (120 s = 2 minutes)');
ok((await headerFor({ duration_seconds: null }, segs)).startsWith('Recording length: about 2 minutes.'), 'a missing length falls back the same way');
ok((await headerFor({ duration_seconds: 150 }, segs)).startsWith('Recording length: about 3 minutes.'), '150 seconds rounds up to 3 minutes');
ok((await headerFor({ duration_seconds: 600 }, segs, 'notes')).startsWith('Recording length: about 10 minutes.'), 'the notes task gets the same header');

const only = await headerFor({ duration_seconds: 60 }, [{ s: 0, e: 5, sp: 'Unknown', t: 'only unknown here.' }]);
ok(only.includes('Speakers, shown in the transcript by code: unknown.'), 'a recording with only Unknown lines says "unknown" for its speakers');

console.log(`\n${pass} checks passed`);
