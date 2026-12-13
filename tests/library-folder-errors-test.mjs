// Course (folder) writes in src/lib/library.js: names are trimmed before they are sent, the duplicate-name and length errors get friendly messages on create and rename alike, and any other database error is passed on unchanged.
// Supabase is "configured" with a made-up address through a Node module hook, and global fetch is the database stand-in, so nothing leaves this machine.
import assert from 'node:assert/strict';
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    const env = '({NEXT_PUBLIC_SUPABASE_URL:"http://db.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"})';
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, env) };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));
globalThis.indexedDB = undefined;

const sent = [];
let reply = () => ({ status: 200, body: [] });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  let body = null;
  try { body = init.body ? JSON.parse(init.body) : null; } catch { body = init.body; }
  sent.push({ method: init.method || 'GET', path: u.pathname, query: u.searchParams, body });
  const { status, body: out } = reply();
  return new Response(JSON.stringify(out), { status, headers: { 'content-type': 'application/json' } });
};
const L = await import(new URL('../src/lib/library.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const fail = async (p) => { try { await p; } catch (e) { return e; } return null; };
const last = () => sent.at(-1);

reply = () => ({ status: 201, body: { id: 'f1', name: 'Chem' } });
const made = await L.createFolder('  Chem  ');
ok(last().method === 'POST' && last().path === '/rest/v1/folders' && last().body.name === 'Chem', 'createFolder sends the trimmed name to the folders table');
ok(made.id === 'f1' && made.count === 0, '…and returns the new course with no lectures');
await L.createFolder(null).catch(() => {});
ok(last().body.name === '', 'a missing name is sent as an empty string, for the database to refuse');

reply = () => ({ status: 400, body: { code: '23514', message: 'check violated' } });
ok(/1–80 characters/.test((await fail(L.createFolder('')))?.message), 'create: a name of the wrong length gets the friendly message');
reply = () => ({ status: 409, body: { code: '23505', message: 'duplicate key' } });
ok(/already have a course/.test((await fail(L.renameFolder('f1', 'Bio')))?.message), 'rename: a duplicate name gets the friendly message');

reply = () => ({ status: 200, body: [] });
await L.renameFolder('f1', '  Physics ');
ok(last().method === 'PATCH' && last().body.name === 'Physics' && last().query.get('id') === 'eq.f1', 'renameFolder sends the trimmed name for that course only');

reply = () => ({ status: 500, body: { code: 'XX000', message: 'database exploded' } });
const other = await fail(L.createFolder('Bio'));
ok(other && other.code === 'XX000' && /database exploded/.test(other.message), 'create: any other error is passed on unchanged, with its code');
const otherRename = await fail(L.renameFolder('f1', 'Bio'));
ok(otherRename && otherRename.code === 'XX000' && !/already have a course|characters/.test(otherRename.message), 'rename: the same');

reply = () => ({ status: 200, body: [] });
await L.deleteFolder('f1');
ok(last().method === 'DELETE' && last().path === '/rest/v1/folders' && last().query.get('id') === 'eq.f1', 'deleteFolder removes only the course row');
console.log(`\n${pass} checks passed`);
