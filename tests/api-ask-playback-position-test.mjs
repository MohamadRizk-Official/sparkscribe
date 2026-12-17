// How /api/ask uses the playback position: only a finite, non-negative number reaches the prompt, and only for a question about this part.
// The mock AI provider is wrapped to record the prompt it is given; the store is in memory, so nothing is sent anywhere.
import assert from 'node:assert/strict';
import { memoryStore } from './memory-store.mjs';
for (const k of ['VERCEL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'AI_LIMITS_REQUIRED']) delete process.env[k];
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';
globalThis.fetch = async (url) => { throw new Error('no network in tests: ' + url); };

const USER = '11111111-1111-4111-8111-111111111111';
const T = '11111111-2222-4333-8444-555555555555';
const db = memoryStore();
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: USER }, db }) };
const lines = ['We start with the budget for the new office.', 'The budget covers rent and furniture only.', 'Hiring is a separate topic for next month.', 'Please send the floor plan by Friday.'];
db.seed({ id: T, title: 'Office meeting', duration_seconds: 200, transcript_text: 'x', segments: lines.map((t, i) => ({ s: i * 50, e: i * 50 + 45, sp: 'Speaker 1', t })) });

const { getProvider } = await import(new URL('../server/ai/provider.js', import.meta.url).href);
const provider = getProvider();
const prompts = [];
const realStream = provider.stream.bind(provider);
provider.stream = (opts, onDelta) => { const last = opts.messages.at(-1); prompts.push(typeof last.content === 'string' ? last.content : last.content.map((c) => c.text).join('\n')); return realStream(opts, onDelta); };
const handler = (await import(new URL('../api/ask.js', import.meta.url).href)).default;

let pass = 0;
const quiet = console.log;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
async function ask(question, at) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, write(s) { this.body += s; }, end(s) { if (s) this.body += s; } };
  console.log = () => {};
  try { await handler({ method: 'POST', url: '/api/ask', headers: { 'x-dev-harness': '1' }, body: { transcriptionId: T, question, ...(at !== undefined && { at }) } }, res); } finally { console.log = quiet; }
  return res;
}
const where = (p) => /currently at (\d+:\d\d) in the recording/.exec(p)?.[1] || null;

await ask('Can you explain this part?', 125.9);
ok(where(prompts.at(-1)) === '2:05', 'a position of 125.9 s is told to the model as 2:05 (whole seconds, never rounded up)');
await ask('What is this part about?', 0);
ok(where(prompts.at(-1)) === '0:00', 'position 0 is a real position (0:00), not "no position"');
await ask('Summarise this section for me?', 3599);
ok(where(prompts.at(-1)) === '59:59', 'minutes are not capped at one hour');

const before = prompts.length;
for (const [label, at] of [['negative', -5], ['a string', '30'], ['null', null], ['NaN', NaN], ['infinite', Infinity]]) {
  await ask(`Explain this part (${label} position)?`, at);
  ok(prompts.length === before + 1 + [...['negative', 'a string', 'null', 'NaN', 'infinite']].indexOf(label) && where(prompts.at(-1)) === null, `${label} position: the question is answered without any "currently at" line`);
}

await ask('What does the budget cover?', 90);
ok(where(prompts.at(-1)) === null, 'a position sent with an ordinary question is ignored (it is not about "this part")');

const n = prompts.length;
await ask('Can you explain this part?', 125.9);
await ask('Can you explain this part?', 125.9);
ok(prompts.length === n + 2, 'a question about "this part" is never answered from storage: the same words at the same position call the model again');
const n2 = prompts.length;
await ask('What does the budget cover exactly?');
await ask('What does the budget cover exactly?');
ok(prompts.length === n2 + 1, 'an ordinary question asked twice is answered from storage the second time');

console.log = quiet;
console.log(`\n${pass} checks passed`);
