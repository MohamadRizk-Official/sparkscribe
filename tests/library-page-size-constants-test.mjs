// PAGE_SIZE and SEARCH_PAGE_SIZE (src/lib/library.js): the Library pages in 24s and a search shows 10 at a time.
// The page code asks for "one more page" by adding these to the offset, so they must stay positive whole numbers.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
globalThis.indexedDB = undefined;

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const L = await import(new URL('../src/lib/library.js', import.meta.url).href);

ok(L.PAGE_SIZE === 24, 'a Library page holds 24 recordings');
ok(L.SEARCH_PAGE_SIZE === 10, 'a search page holds 10 results');
ok(Number.isInteger(L.PAGE_SIZE) && L.PAGE_SIZE > 0 && Number.isInteger(L.SEARCH_PAGE_SIZE) && L.SEARCH_PAGE_SIZE > 0, 'both are positive whole numbers');
ok(L.SEARCH_PAGE_SIZE < L.PAGE_SIZE, 'search pages are smaller than list pages, because each result carries matching lines');
console.log(`\n${pass} checks passed`);
