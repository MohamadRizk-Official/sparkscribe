// getProvider (server/ai/provider.js) on a production deployment: AI_PROVIDER=mock is not honoured there, so a site can never serve the made-up
// answers of the mock provider to real users. With a key the real provider is returned (and is the same object on every call); with
// no key the answer is a 503 "not switched on yet" that names nothing about keys. `fetch` records the one request so the key's route is seen.
import assert from 'node:assert/strict';
for (const k of Object.keys(process.env)) if (/^(AI_|ANTHROPIC_|VERCEL)/.test(k)) delete process.env[k];
process.env.VERCEL_ENV = 'production';
process.env.AI_PROVIDER = 'mock';
const P = await import(new URL('../server/ai/provider.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// no key: refused, even though the mock was asked for
let err = null;
try { P.getProvider(); } catch (e) { err = e; }
ok(err instanceof P.AIError && err.status === 503 && err.code === 'not_configured', 'in production with no key, asking for the mock still gives a 503 not_configured, not the mock');
ok(!/key|anthropic|env/i.test(err.message), 'and the message does not mention keys or the provider');

// a key: the real provider
process.env.ANTHROPIC_API_KEY = 'sk-ant-test-not-real';
const seen = [];
globalThis.fetch = async (url, init) => { seen.push({ url: String(url), init }); return new Response(JSON.stringify({ content: [{ type: 'text', text: 'hello' }], model: 'm', usage: { input_tokens: 3, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } }); };
const p = P.getProvider();
ok(p.name === 'anthropic', 'with a key, production gets the real provider even though AI_PROVIDER=mock is set');
ok(P.getProvider() === p, 'the provider is created once and reused');
const r = await p.complete({ model: 'm', system: 's', messages: [{ role: 'user', content: 'hi' }], maxTokens: 10 });
ok(r.text === 'hello' && seen.length === 1 && seen[0].url === 'https://api.anthropic.com/v1/messages', 'a call goes to the Anthropic messages endpoint');
ok(seen[0].init.headers['x-api-key'] === 'sk-ant-test-not-real', 'it carries the key from the environment');
ok(!r.text.includes('[Mock]'), 'and the answer is not the mock\'s');

console.log(`\n${pass} checks passed`);
