// cloudflare/worker.mjs: how a fetch Request is handed to the Vercel-style handlers and how their answer becomes a
// Response (runHandler), and how the Worker routes /api paths versus static files. No network, no real handler.
//   node tests/cloudflare-worker-test.mjs
import assert from 'node:assert/strict';
import worker, { runHandler } from '../cloudflare/worker.mjs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const ctx = () => { const pending = []; return { waitUntil: (p) => pending.push(p), pending }; };
const run = (handler, init = {}, path = '/api/x?a=1') => {
  const c = ctx();
  const url = new URL('https://example.test' + path);
  return runHandler(handler, new Request(url, init), url, c).then((res) => ({ res, c }));
};

// ---- a plain JSON answer
let seen;
let { res, c } = await run(async (req, r) => {
  seen = { method: req.method, url: req.url, ct: req.headers['content-type'] };
  r.statusCode = 201;
  r.setHeader('Content-Type', 'application/json');
  r.end(JSON.stringify({ hello: 'world' }));
}, { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-Mixed-CASE': 'v' }, body: 'abc' });
ok(res.status === 201 && res.headers.get('content-type') === 'application/json', 'status and headers set by the handler reach the Response');
ok((await res.json()).hello === 'world', 'the body written with end() is the Response body');
ok(seen.method === 'POST' && seen.url === '/api/x?a=1' && seen.ct === 'text/plain', 'the handler sees method, path with query, and lower-cased header names');
ok(c.pending.length === 1, 'the handler run is kept alive with waitUntil');

// ---- the request body is a stream of Buffers
let got = '';
({ res } = await run(async (req, r) => {
  const parts = [];
  for await (const chunk of req) parts.push(chunk);
  ok(parts.every((p) => Buffer.isBuffer(p)), 'request body chunks arrive as Buffers');
  got = Buffer.concat(parts).toString('utf8');
  r.end('done');
}, { method: 'POST', body: 'raw bytes é' }));
ok(got === 'raw bytes é' && (await res.text()) === 'done', 'the handler reads the raw request body and its reply comes back');

({ res } = await run(async (req, r) => {
  let n = 0;
  for await (const _ of req) n++; // eslint-disable-line no-unused-vars
  r.end(String(n));
}, { method: 'GET' }));
ok((await res.text()) === '0', 'a request without a body iterates zero chunks');

// ---- streaming: headers go out at flushHeaders(), chunks follow
({ res } = await run(async (req, r) => {
  r.setHeader('Content-Type', 'text/event-stream');
  r.flushHeaders();
  r.write('data: 1\n\n');
  r.write(new TextEncoder().encode('data: 2\n\n'));
  r.end();
}));
ok(res.headers.get('content-type') === 'text/event-stream', 'flushHeaders commits the headers');
ok((await res.text()) === 'data: 1\n\ndata: 2\n\n', 'string and byte chunks are streamed in order');

// ---- header handling
({ res } = await run(async (req, r) => {
  r.setHeader('Set-Cookie', ['a=1', 'b=2']);
  r.setHeader('X-Num', 5);
  ok(r.getHeader('x-num') === '5', 'getHeader reads back a header set as a number (as a string)');
  r.end();
}));
ok(res.headers.get('set-cookie') !== null && res.headers.get('x-num') === '5', 'array and number header values are accepted');
ok((await res.text()) === '' && res.status === 200, 'ending with no data is an empty 200');

// ---- a failing handler
const origErr = console.error; let logged = [];
console.error = (...a) => logged.push(a.join(' '));
({ res } = await run(async () => { throw new Error('secret detail'); }));
console.error = origErr;
ok(res.status === 500 && (await res.json()).error === 'server_error', 'a handler that throws before answering gives a 500 server_error');
ok(logged.length === 1 && !logged[0].includes('secret detail'), 'only the error name is logged, never its message');

// ---- a failure after the answer started just closes the stream
console.error = () => {};
({ res } = await run(async (req, r) => { r.write('partial'); throw new Error('late'); }));
const partial = await res.text();
console.error = origErr;
ok(res.status === 200 && partial === 'partial', 'a failure after the first write keeps the status and ends the stream');

// ---- routing
const asset = new Response('static');
const env = { ASSETS: { fetch: async (req) => { env.last = new URL(req.url).pathname; return asset; } } };
const r1 = await worker.fetch(new Request('https://example.test/about'), env, ctx());
ok(r1 === asset && env.last === '/about', 'a non-API path is served from the static assets');
const r2 = await worker.fetch(new Request('https://example.test/api/nope'), env, ctx());
ok(r2 === asset && env.last === '/api/nope', 'an unknown /api path is not run as a handler');
ok(r2.status === 200, 'unknown paths are passed on unchanged');

console.log(`\n${pass} checks passed`);
