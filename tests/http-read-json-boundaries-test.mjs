// readJson and deploymentOrigin (server/http.js) at their boundaries: exactly 16 KB is accepted and one more is not, empty bodies are an empty object, a Buffer body is read as text, a body streamed in pieces is joined, and the origin falls back from branch address to deployment address.
import assert from 'node:assert/strict';
const { readJson, deploymentOrigin } = await import(new URL('../server/http.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const status = async (req) => { try { await readJson(req); return 200; } catch (e) { return e.status; } };
const pieces = (...ps) => ({ async *[Symbol.asyncIterator]() { for (const p of ps) yield Buffer.from(p); } });
const LIMIT = 16 * 1024;
const jsonOfLength = (n) => JSON.stringify({ q: 'x'.repeat(n - '{"q":""}'.length) });

ok(jsonOfLength(LIMIT).length === LIMIT, 'the helper builds a body of exactly 16 KB');
ok(await status({ body: jsonOfLength(LIMIT) }) === 200, 'a string body of exactly 16 KB is accepted');
ok(await status({ body: jsonOfLength(LIMIT + 1) }) === 413, 'one character more is refused with 413');
ok(await status(pieces(jsonOfLength(LIMIT))) === 200, 'a streamed body of exactly 16 KB is accepted');
ok(await status(pieces(jsonOfLength(LIMIT + 1))) === 413, 'a streamed body one character over is refused with 413');

ok(JSON.stringify(await readJson({ body: '' })) === '{}', 'an empty string body is an empty object');
ok(JSON.stringify(await readJson(pieces())) === '{}', 'a stream with no data is an empty object');
ok((await readJson({ body: Buffer.from('{"a":1}') })).a === 1, 'a Buffer body is read as JSON text');
ok(await status({ body: Buffer.from('nope') }) === 400, 'a Buffer that is not JSON is refused with 400');
ok((await readJson(pieces('{"a":', '1,"b"', ':2}'))).b === 2, 'a body that arrives in pieces is joined before parsing');
ok(await status(pieces('{"a":', '1')) === 400, 'a body cut off half-way is refused with 400');
const err = await readJson({ body: '{x' }).catch((e) => e);
ok(err.code === 'bad_request' && err.message === 'Invalid request.', 'the error carries code bad_request and a plain message');
ok((await readJson({ body: [1, 2] }))[1] === 2, 'a pre-parsed array is returned as it is');

ok(deploymentOrigin({ VERCEL_URL: 'app-abc123.vercel.app' }) === 'https://app-abc123.vercel.app', 'Preview without a branch address falls back to the deployment address');
ok(deploymentOrigin({ VERCEL_ENV: 'production', VERCEL_URL: 'app-abc123.vercel.app' }) === null, 'Production without a production address does not guess one');
ok(deploymentOrigin({ VERCEL_ENV: 'development', VERCEL_URL: 'localhost:3000' }) === 'https://localhost:3000', 'any non-production environment uses the deployment address');
console.log(`\n${pass} checks passed`);
