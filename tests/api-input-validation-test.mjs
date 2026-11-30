// What the /api handlers check after sign-in and before any AI or database work (api/ask.js, tools.js, insights.js,
// across.js): a bearer token, a well-formed transcript id, a known action. Supabase Auth is a stand-in: global fetch
// answers /auth/v1/user, and any other request fails the test, so nothing is generated or stored.
import assert from 'node:assert/strict';
process.env.SUPABASE_URL = 'http://db.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'VERCEL', 'SPARKSCRIBE_DEV_HARNESS']) delete process.env[k];
const urls = [];
globalThis.fetch = async (url) => {
  urls.push(String(url));
  if (!String(url).includes('/auth/v1/user')) throw new Error('unexpected request: ' + url);
  return new Response(JSON.stringify({ id: 'user-1', aud: 'authenticated', email: 'a@b.c' }), { status: 200, headers: { 'content-type': 'application/json' } });
};
const load = async (name) => (await import(new URL(`../api/${name}.js`, import.meta.url).href)).default;

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = `${b64({ alg: 'none' })}.${b64({ sub: 'user-1' })}.sig`;
async function call(handler, method, { body, auth = `Bearer ${token}`, url = '/x' } = {}) {
  const res = { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, write(s) { this.body += s; }, end(s) { if (s) this.body += s; } };
  const req = { method, url, headers: auth ? { authorization: auth } : {}, body };
  await handler(req, res);
  return { status: res.statusCode, json: res.body ? JSON.parse(res.body) : null };
}
const ask = await load('ask'), tools = await load('tools'), insights = await load('insights'), across = await load('across');

let r = await call(ask, 'POST', { auth: null, body: {} });
ok(r.status === 401 && r.json.error === 'unauthorized', 'ask: no token is 401');
ok(urls.length === 0, 'a missing token is refused without asking Supabase');
r = await call(ask, 'POST', { body: { transcriptionId: 'not-a-uuid', question: 'q' } });
ok(r.status === 400 && r.json.error === 'bad_request' && r.json.message === 'Invalid transcript.', 'ask: a malformed transcript id is 400 (as JSON, before streaming starts)');
r = await call(tools, 'POST', { body: { transcriptionId: '12345', kind: 'quiz' } });
ok(r.status === 400 && r.json.message === 'Invalid transcript.', 'tools: a malformed transcript id is 400');
r = await call(tools, 'POST', { body: { transcriptionId: '11111111-1111-4111-8111-111111111111', action: 'grade', artifactId: 'nope' } });
ok(r.status === 400 && r.json.message === 'Invalid quiz.', 'tools: grading needs a well-formed quiz id');
r = await call(tools, 'POST', { body: { transcriptionId: '11111111-1111-4111-8111-111111111111', action: 'followups', artifactId: 7 } });
ok(r.status === 400 && r.json.message === 'Invalid quiz.', 'tools: follow-ups need a well-formed quiz id');
r = await call(insights, 'GET', { url: '/api/insights?transcriptionId=zzz' });
ok(r.status === 400 && r.json.message === 'Invalid transcript.', 'insights: GET with a bad transcriptionId is 400');
r = await call(insights, 'GET', { url: '/api/insights' });
ok(r.status === 400, 'insights: GET with no transcriptionId is 400');
r = await call(insights, 'POST', { body: { transcriptionId: null, kind: 'overview' } });
ok(r.status === 400 && r.json.message === 'Invalid transcript.', 'insights: POST with no transcript id is 400');
r = await call(insights, 'PUT', {});
ok(r.status === 405 && r.json.error === 'method_not_allowed', 'insights: other methods are 405 once signed in');
r = await call(across, 'POST', { body: { action: 'explode' } });
ok(r.status === 400 && r.json.error === 'bad_request' && r.json.message === 'Unknown action.', 'across: an unknown action is 400');
r = await call(across, 'POST', { body: {} });
ok(r.status === 400, 'across: a missing action is 400');
ok(urls.length > 0 && urls.every((u) => u.includes('/auth/v1/user')), 'the only network use was the sign-in check');
console.log(`\n${pass} checks passed`);
