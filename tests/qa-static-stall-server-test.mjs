// The stalling static server (qa/harness/static-stall.mjs), run from a temporary copy over a tiny fake build: site headers from vercel.json, clean URLs, 404 and 403 answers, and the /__stall switch that makes the FFmpeg download stop after 1 MiB.
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const here = (p) => fileURLToPath(new URL(p, import.meta.url));

const tmp = mkdtempSync(join(tmpdir(), 'stall-'));
mkdirSync(join(tmp, 'qa/harness'), { recursive: true });
mkdirSync(join(tmp, 'qa/e2e'), { recursive: true });
mkdirSync(join(tmp, 'dist/ffmpeg'), { recursive: true });
copyFileSync(here('../qa/harness/static-stall.mjs'), join(tmp, 'qa/harness/static-stall.mjs'));
copyFileSync(here('../vercel.json'), join(tmp, 'vercel.json'));
writeFileSync(join(tmp, 'dist/index.html'), '<!doctype html><title>home</title>');
writeFileSync(join(tmp, 'dist/about.html'), '<!doctype html><title>about</title>');
writeFileSync(join(tmp, 'dist/app.js'), 'export {}');
writeFileSync(join(tmp, 'dist/ffmpeg/ffmpeg-core.wasm'), Buffer.alloc(2 * 1024 * 1024));
writeFileSync(join(tmp, 'qa/e2e/lib.js'), 'export const x = 1;');
writeFileSync(join(tmp, 'qa/harness/secret.txt'), 'not for the browser');

const port = await new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const child = spawn(process.execPath, [join(tmp, 'qa/harness/static-stall.mjs'), String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
const stop = () => { child.kill(); rmSync(tmp, { recursive: true, force: true }); };
try {
  await new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error('server did not start')), 8000);
    child.stdout.on('data', (d) => { if (/static \(stall switch\)/.test(String(d))) { clearTimeout(timer); res(); } });
    child.on('exit', () => { clearTimeout(timer); rej(new Error('server exited')); });
  });
  const get = (path) => new Promise((res, rej) => http.get({ host: '127.0.0.1', port, path }, (r) => { const parts = []; r.on('data', (c) => parts.push(c)); r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(parts) })); }).on('error', rej));
  // a request whose body is read for `ms` and then abandoned: how many bytes arrived, and whether it ended
  const partial = (path, ms) => new Promise((res, rej) => {
    const req = http.get({ host: '127.0.0.1', port, path }, (r) => {
      let bytes = 0, ended = false;
      r.on('data', (c) => { bytes += c.length; });
      r.on('end', () => { ended = true; });
      setTimeout(() => { req.destroy(); res({ bytes, ended, length: Number(r.headers['content-length']) }); }, ms);
    });
    req.on('error', () => {});
  });

  // ---- ordinary files
  const vercel = JSON.parse(readFileSync(here('../vercel.json'), 'utf8'));
  const siteHeaders = (vercel.headers.find((h) => h.source === '/(.*)')?.headers || []);
  ok(siteHeaders.length >= 3, `vercel.json has site-wide headers to copy (${siteHeaders.length})`);
  let r = await get('/');
  ok(r.status === 200 && /^text\/html/.test(r.headers['content-type']) && r.body.toString().includes('<title>home</title>'), '/ serves index.html as HTML');
  ok(siteHeaders.every((h) => r.headers[h.key.toLowerCase()] === h.value), 'every site-wide header from vercel.json is sent');
  r = await get('/about');
  ok(r.status === 200 && r.body.toString().includes('about'), 'a clean URL finds about.html, like Vercel');
  r = await get('/app.js');
  ok(r.headers['content-type'] === 'text/javascript' && Number(r.headers['content-length']) === 9, 'a script has the JavaScript type and its length');
  r = await get('/nope');
  ok(r.status === 404, 'a missing file is 404');
  r = await get('/ffmpeg');
  ok(r.status === 404, 'a directory is 404');
  r = await get('/..%2f..%2fetc%2fpasswd');
  ok(r.status === 403, 'a path that climbs out of dist/ is 403');
  r = await get('/qa/e2e/lib.js');
  ok(r.status === 200 && r.body.toString().includes('x = 1'), 'the in-page suites in qa/e2e are served from the repository, so they can run against the build');
  r = await get('/qa/harness/secret.txt');
  ok(r.status === 403 || r.status === 404, 'other repository files are not served');
  r = await get('/qa/e2e/..%2fharness%2fsecret.txt');
  ok(r.status === 403, 'climbing from qa/e2e into qa/harness is refused');

  // ---- the stall switch
  let p = await partial('/ffmpeg/ffmpeg-core.wasm', 600);
  ok(p.ended && p.bytes === 2 * 1024 * 1024 && p.length === 2 * 1024 * 1024, 'by default the FFmpeg file downloads completely');
  r = await get('/__stall?on=1');
  ok(r.status === 200 && r.body.toString() === 'stall=true', '/__stall?on=1 turns the stall on');
  p = await partial('/ffmpeg/ffmpeg-core.wasm', 800);
  ok(p.bytes === 1024 * 1024 && !p.ended && p.length === 2 * 1024 * 1024, 'with the stall on it sends exactly 1 MiB of the 2 MiB it promised, then nothing, and never ends');
  r = await get('/app.js');
  ok(r.status === 200 && r.body.toString() === 'export {}', 'other files are unaffected while stalled');
  r = await get('/__stall?on=0');
  ok(r.body.toString() === 'stall=false', '/__stall?on=0 turns it off');
  p = await partial('/ffmpeg/ffmpeg-core.wasm', 600);
  ok(p.ended && p.bytes === 2 * 1024 * 1024, 'and the download is complete again');
  r = await get('/__stall');
  ok(r.body.toString() === 'stall=false', 'with no "on" value the switch is off');
} finally { stop(); }

console.log(`\n${pass} checks passed`);
