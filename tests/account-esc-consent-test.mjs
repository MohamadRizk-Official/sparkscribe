// Small account helpers (src/lib/account.js): esc escapes the five HTML characters, hasConsent needs both confirmations, consentUrl keeps the way back.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
globalThis.location = { origin: 'https://sparkscribe.test', pathname: '/library', search: '?view=favorites' };
globalThis.document = { documentElement: { dataset: {} }, addEventListener() {}, querySelector: () => null };
globalThis.window = new EventTarget();
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const A = await import(new URL('../src/lib/account.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

ok(A.esc('<b class="x">Tom & Jerry\'s</b>') === '&lt;b class=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/b&gt;', 'esc replaces < > & " and \'');
ok(A.esc(null) === '' && A.esc(undefined) === '', 'esc turns null and undefined into an empty string');
ok(A.esc(0) === '0' && A.esc(false) === 'false', 'esc keeps falsy values that are not null');
ok(A.esc('&amp;') === '&amp;amp;', 'esc is not idempotent: an existing entity is escaped again, so callers escape once');

const both = { user_metadata: { terms_accepted_at: '2026-01-01T00:00:00Z', age_13_plus_confirmed_at: '2026-01-01T00:00:00Z' } };
ok(A.hasConsent(both) === true, 'terms and the 13+ confirmation together count as consent');
ok(A.hasConsent({ user_metadata: { terms_accepted_at: 'x' } }) === false, 'terms alone are not enough');
ok(A.hasConsent({ user_metadata: { age_13_plus_confirmed_at: 'x' } }) === false, 'the 13+ confirmation alone is not enough');
ok(A.hasConsent({}) === false && A.hasConsent(null) === false && A.hasConsent(undefined) === false, 'no metadata, no user: no consent');

ok(A.currentPath() === '/library?view=favorites', 'currentPath is the path plus its query');
ok(A.consentUrl('/a?b=1&c=2') === '/auth?mode=consent&next=%2Fa%3Fb%3D1%26c%3D2', 'consentUrl encodes the page to come back to');
ok(A.consentUrl() === '/auth?mode=consent&next=%2Flibrary%3Fview%3Dfavorites', 'consentUrl defaults to the current page');

console.log(`${pass} checks passed`);
