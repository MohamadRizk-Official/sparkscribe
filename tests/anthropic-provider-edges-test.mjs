// More of the Anthropic provider (server/ai/anthropic.js) against a stand-in for fetch: a stream whose events arrive split across chunks,
// multi-line data fields, ignored events, the log line of a failed request (status and type only), retries after a first failure, and the
// options that reach the request (timeout, effort).
import assert from 'node:assert/strict';
const { anthropicProvider, AIError } = await import(new URL('../server/ai/anthropic.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const realFetch = globalThis.fetch, realError = console.error, realTimeout = globalThis.setTimeout;
const logged = [];
console.error = (...a) => logged.push(a.join(' '));
globalThis.setTimeout = (fn) => realTimeout(fn, 0); // the 1.5 s retry pause is skipped
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const reply = (text) => json(200, { content: [{ type: 'text', text }], model: 'm-1', usage: { input_tokens: 1, output_tokens: 1 } });
let calls = [];
const script = (...steps) => { calls = []; let i = 0; globalThis.fetch = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); const s = steps[Math.min(i++, steps.length - 1)]; if (s instanceof Error) throw s; return s; }; };
const rejects = async (p) => { try { await p; return null; } catch (e) { return e; } };
const raw = (chunks) => new Response(new ReadableStream({ start(c) { const enc = new TextEncoder(); for (const x of chunks) c.enqueue(enc.encode(x)); c.close(); } }), { status: 200 });
const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;
const delta = (t) => ({ type: 'content_block_delta', delta: { type: 'text_delta', text: t } });
const opts = { model: 'm', system: 's', messages: [], maxTokens: 10 };
const p = anthropicProvider('test-key-not-real');

// ---- streams
const whole = ev({ type: 'message_start', message: { model: 'm-9', usage: { input_tokens: 4, cache_read_input_tokens: 6 } } }) + ev(delta('Hello')) + ev(delta(' world')) + ev({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 2 } });
for (const size of [1, 3, 7, 50]) {
  const chunks = []; for (let i = 0; i < whole.length; i += size) chunks.push(whole.slice(i, i + size));
  script(raw(chunks));
  const got = [];
  const r = await p.stream(opts, (d) => got.push(d));
  ok(r.text === 'Hello world' && got.join('') === 'Hello world' && r.model === 'm-9' && r.usage.input === 10 && r.usage.output === 2, `a stream cut into ${size}-character chunks reads the same`);
}
script(raw(['data: {"type":"content_block_delta","delta":{"type":"text_delta",', '"text":"split"}}\n\n']));
let r = await p.stream(opts, () => {});
ok(r.text === 'split', 'one JSON event split across two chunks is joined before it is read');
script(raw([ev({ type: 'ping' }) + ev({ type: 'content_block_start', content_block: { type: 'text', text: '' } }) + ev({ type: 'content_block_delta', delta: { type: 'input_json_delta', partial_json: '{' } }) + ev(delta('ok'))]));
const got = [];
r = await p.stream(opts, (d) => got.push(d));
ok(r.text === 'ok' && got.length === 1, 'pings, block starts and non-text deltas are ignored');
script(raw([': comment only\n\n' + 'event: x\n\n' + ev(delta('a'))]));
r = await p.stream(opts, () => {});
ok(r.text === 'a', 'blocks without a data line are skipped');
script(raw(['data: {"type":"content_block_delta",\ndata: "delta":{"type":"text_delta","text":"two lines"}}\n\n']));
r = await p.stream(opts, () => {});
ok(r.text === 'two lines', 'a data field written over two lines is joined');
script(raw([ev(delta('tail')) + 'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"never ended"}}']));
r = await p.stream(opts, () => {});
ok(r.text === 'tail', 'a last event with no blank line after it is not used');
script(raw([ev({ type: 'message_start', message: { usage: { input_tokens: 3 } } }) + ev(delta('x'))]));
r = await p.stream({ ...opts, model: 'asked' }, () => {});
ok(r.model === 'asked' && r.truncated === false, 'a stream that names no model reports the requested one, and is not truncated without a stop reason');
script(raw([ev({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 0 } }) + ev(delta('z')) + ev({ type: 'message_delta', delta: {} })]));
r = await p.stream(opts, () => {});
ok(r.usage.output === 0 && r.text === 'z', 'a zero output count and a delta without a stop reason change nothing');
script(raw([ev({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } }) + ev({ type: 'message_delta', delta: {} })]));
r = await p.stream(opts, () => {});
ok(r.truncated === true, 'a later delta without a stop reason does not undo "max_tokens"');

// ---- request options
script(reply('x'));
await p.complete({ ...opts, effort: 'high', schema: undefined });
ok(calls[0].body.output_config.effort === 'high' && !('format' in calls[0].body.output_config), 'effort alone is sent without a format');
ok(calls[0].url === 'https://api.anthropic.com/v1/messages' && calls[0].init.headers['content-type'] === 'application/json', 'the call goes to the Messages endpoint as JSON');
ok(calls[0].init.signal instanceof AbortSignal, 'every call carries a timeout signal');
script(reply('x'));
await p.stream(opts, () => {}).catch(() => {});
ok(calls[0].body.stream === true && calls[0].body.max_tokens === 10, 'a stream request keeps the limit and asks for a stream');
const withSchema = { type: 'object', properties: { a: { type: 'string' } } };
script(reply('{"a":"b"}'));
await p.complete({ ...opts, schema: withSchema });
ok(JSON.stringify(calls[0].body.output_config.format.schema) === JSON.stringify(withSchema), 'the schema is sent unchanged');

// ---- failures and the log
logged.length = 0;
script(json(400, { error: { type: 'invalid_request_error', message: 'prompt text: my private notes' } }));
let e = await rejects(p.complete(opts));
ok(logged.length === 1 && logged[0].includes('HTTP 400') && logged[0].includes('invalid_request_error'), 'a failed request is logged with its status and error type');
ok(!logged.join(' ').includes('private notes') && !logged.join(' ').includes('test-key-not-real'), 'the log never holds the request, the reply text or the key');
ok(e.status === 502 && !e.message.includes('private notes'), 'the caller gets a general message, not the reply text');
logged.length = 0;
script(new Response('<html>bad gateway</html>', { status: 403 }));
e = await rejects(p.complete(opts));
ok(e.status === 502 && logged[0].includes('HTTP 403') && !logged[0].includes('('), 'a reply that is not JSON is logged without an error type');
script(json(503, {}), reply('after'));
r = await p.complete(opts);
ok(calls.length === 2 && r.text === 'after', 'a 503 is retried once');
script(json(500, {}), json(401, {}));
e = await rejects(p.complete(opts));
ok(calls.length === 2 && e.status === 502 && /not set up correctly/.test(e.message), 'a retry that meets a rejected key stops there with the key message');
script(new TypeError('fetch failed'), reply('back'));
r = await p.complete(opts);
ok(calls.length === 2 && r.text === 'back', 'a network failure on the first try is followed by a second');
script(json(429, {}), json(429, {}));
e = await rejects(p.complete(opts));
ok(e.status === 503 && /returned an error/.test(e.message) && e instanceof AIError, 'rate limited twice gives a 503 with the general error message');
const err = new AIError('x');
ok(err.status === 502 && err.code === 'ai_error' && err instanceof Error, 'an AIError defaults to status 502 and code ai_error');
const err2 = new AIError('y', { status: 504, code: 'slow' });
ok(err2.status === 504 && err2.code === 'slow' && err2.message === 'y', 'status and code can be set');

globalThis.fetch = realFetch; console.error = realError; globalThis.setTimeout = realTimeout;
console.log(`\n${pass} checks passed`);
