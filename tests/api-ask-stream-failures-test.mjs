// What /api/ask does when the answer fails after the stream began: a last "error" event (the error's own code and message when it is
// a known one), never a "done", never the text of an unexpected failure, and the failed question is saved nowhere. The mock AI provider
// is wrapped so its calls can be made to fail; the store is in memory.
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
db.seed({ id: T, title: 'Office meeting', duration_seconds: 200, transcript_text: 'x', segments: [
  'We start with the budget for the new office.', 'The budget covers rent and furniture only.', 'Hiring is a separate topic for next month.',
].map((t, i) => ({ s: i * 50, e: i * 50 + 45, sp: 'Speaker 1', t })) });

const { getProvider, AIError } = await import(new URL('../server/ai/provider.js', import.meta.url).href);
const provider = getProvider();
const realStream = provider.stream.bind(provider);
let failWith = null;
provider.stream = (o, d) => (failWith ? Promise.reject(failWith) : realStream(o, d));
const handler = (await import(new URL('../api/ask.js', import.meta.url).href)).default;

let pass = 0;
const quiet = console.log, quietErr = console.error;
const ok = (c, m) => { assert.ok(c, m); pass++; quiet('ok -', m); };
const logged = [];
async function ask(question) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, write(s) { this.body += s; }, flushHeaders() {}, end(s) { if (s) this.body += s; } };
  console.log = () => {}; console.error = (...a) => logged.push(a.join(' '));
  try { await handler({ method: 'POST', url: '/api/ask', headers: { 'x-dev-harness': '1' }, body: { transcriptionId: T, question } }, res); } finally { console.log = quiet; console.error = quietErr; }
  return { res, events: res.body.split('\n\n').filter(Boolean).map((b) => ({ event: /^event: (.*)$/m.exec(b)[1], data: JSON.parse(/^data: (.*)$/m.exec(b)[1]) })) };
}

failWith = new AIError('The analysis service is busy.', { status: 503, code: 'ai_busy' });
let { res, events } = await ask('What does the budget cover?');
ok(res.statusCode === 200 && /text\/event-stream/.test(res.headers['content-type']), 'the stream had begun, so the response is still a 200 event stream');
ok(events.at(-1).event === 'error' && events.at(-1).data.error === 'ai_busy' && events.at(-1).data.message === 'The analysis service is busy.', 'a known failure arrives as the last event, with its own code and message');
ok(!events.some((e) => e.event === 'done'), 'there is no "done" event after a failure');
ok(db._q.length === 0, 'a question that failed is not saved to the recording');

failWith = new Error('secret internal detail sk-ant-123');
({ res, events } = await ask('What does the budget cover?'));
ok(events.at(-1).event === 'error' && events.at(-1).data.message === "The answer couldn't be generated. Try again.", 'an unexpected failure is worded for the person: "couldn\'t be generated"');
ok(!res.body.includes('secret internal detail') && !logged.join('\n').includes('secret internal detail'), 'the internal message is neither sent to the page nor written to the log');

failWith = null;
({ events } = await ask('What does the budget cover?'));
ok(events.at(-1).event === 'done' && !events.some((e) => e.event === 'error'), 'the same question works again once the provider recovers');
ok(db._q.length === 1, 'and only then is it saved');

console.log(`${pass} checks passed`);
