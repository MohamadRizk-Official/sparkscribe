// safeNext, esc, consentUrl (src/lib/account.js): the redirect guard used after sign-in.
// Loaded through tests/vite-env-hook.mjs with a stand-in `location`.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
globalThis.location = { origin: 'https://app.example', pathname: '/a', search: '?b=1' };
const A = await import(new URL('../src/lib/account.js', import.meta.url).href);

let pass = 0;
const eq = (a, b, msg) => { assert.equal(a, b, msg); pass++; console.log('ok -', msg); };

eq(A.safeNext('/x?y=1#z'), '/x?y=1#z', 'a path with query and hash is kept');
eq(A.safeNext('/ok'), '/ok', 'a plain path is kept');
eq(A.safeNext('//evil.com'), '/', 'a protocol-relative URL falls back');
eq(A.safeNext('/\t/evil.com'), '/', 'a tab hidden in the path falls back');
eq(A.safeNext('/\n/evil.com'), '/', 'a newline hidden in the path falls back');
eq(A.safeNext('/\\evil.com'), '/', 'a backslash falls back');
eq(A.safeNext('https://evil.com'), '/', 'an absolute URL falls back');
eq(A.safeNext('javascript:alert(1)'), '/', 'a javascript: URL falls back');
eq(A.safeNext('relative/path'), '/', 'a path not starting with a slash falls back');
eq(A.safeNext(''), '/', 'an empty string falls back');
eq(A.safeNext(null), '/', 'null falls back');
eq(A.safeNext(['/x']), '/', 'a non-string falls back');
eq(A.safeNext('nope', '/home'), '/home', 'the fallback can be chosen');
eq(A.safeNext('/a/../b'), '/b', 'dot segments are resolved by the URL parser');

eq(A.esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;', 'esc escapes the five HTML characters');
eq(A.esc(null), '', 'esc of null is empty');
eq(A.esc(0), '0', 'esc keeps a zero');
eq(A.consentUrl('/a b?c=1'), '/auth?mode=consent&next=%2Fa%20b%3Fc%3D1', 'the consent URL encodes where to return to');
eq(A.consentUrl(), '/auth?mode=consent&next=%2Fa%3Fb%3D1', 'the default return path is the current page');

console.log(`\n${pass} checks passed`);
