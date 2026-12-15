// The /auth/callback page (src/pages/callback.js) for the links that are decided before any request is made: an error code in the address (only
// known errors are shown, in the site's own words), an email link of an unknown type, a password-reset link with a good or a bad token (kept in
// this tab only, then on to the new-password form), with the account server set up. The page runs when it is loaded, so each case loads it
// again with its own address; the account server is made-up, the page elements, location and storage are small stand-ins and nothing is requested.
import assert from 'node:assert/strict';
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    const env = true ? '({NEXT_PUBLIC_SUPABASE_URL:"http://db.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"})' : '({})';
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, env) };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
globalThis.indexedDB = undefined;
const store = new Map();
globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.fetch = async () => { throw new Error('the page must not make a request in these cases'); };

let els, moves;
const element = () => ({ classes: new Set(['hidden']), textContent: '', href: '', disabled: false, classList: { add(c) { this.owner.classes.add(c); }, remove(c) { this.owner.classes.delete(c); } }, focus() {}, addEventListener() {} });
const fresh = (search, hash) => {
  els = {}; moves = [];
  for (const id of ['spinner', 'cbGo', 'cbTitle', 'cbText', 'cbBtn']) { els[id] = element(); els[id].classList.owner = els[id]; }
  els.spinner.classes.delete('hidden');
  globalThis.document = { title: '', getElementById: (id) => els[id] };
  globalThis.location = { origin: 'https://www.example.test', search, hash, pathname: '/auth/callback', replace: (u) => moves.push(u) };
  globalThis.history = { replaceState() {} };
};
let n = 0;
const load = async (search = '', hash = '') => {
  fresh(search, hash);
  await import(`../src/pages/callback.js?case=${n++}`);
  await new Promise((r) => setTimeout(r, 20));
};
const shown = () => `${els.cbTitle.textContent} | ${els.cbText.textContent}`;
const hiddenSpinner = () => els.spinner.classes.has('hidden') && els.cbGo.classes.has('hidden') && !els.cbBtn.classes.has('hidden');

// ---- error codes in the address
await load('?error_code=otp_expired');
ok(shown().startsWith('Couldn\'t sign you in') && /expired or was already used/.test(els.cbText.textContent), 'an expired link says it expired or was used');
ok(els.cbBtn.href === '/auth' && els.cbBtn.textContent === 'Back to sign in' && hiddenSpinner(), 'with a button back to sign in');
await load('', '#error_code=access_denied');
ok(/cancelled or the link is no longer valid/.test(els.cbText.textContent), 'an error code in the fragment is read too');
await load('?error=email_not_confirmed');
ok(/Confirm your email first/.test(els.cbText.textContent), 'the plain error name works as well');
await load('?error_code=<script>alert(1)</script>&error_description=Evil+text');
ok(els.cbText.textContent === 'Something went wrong with this link. Try signing in again.', 'an unknown error code never puts the address text on the page');
ok(!shown().includes('Evil') && !shown().includes('script'), 'neither the code nor the description is shown');
await load('?error_code=otp_expired&token_hash=abcdefghijklmnop&type=recovery');
ok(moves.length === 0 && /expired/.test(els.cbText.textContent), 'an error code wins over a token in the same address');

// ---- email links of our own
await load('', '#token_hash=abcdefghijklmnop&type=nonsense');
ok(shown() === 'This link didn’t work | Something went wrong with this link. Request a new one from the sign-in page.', 'an unknown link type is refused with the general message');
await load('', '#token_hash=abcdefghijklmnop');
ok(els.cbTitle.textContent === 'This link didn’t work', 'a link with no type is refused');
// (a type named after a property of Object, such as "constructor", is a known gap: see docs/FOUND-ISSUES.md #12, so it is not asserted here)
store.clear();
await load('', '#token_hash=abcdefghijklmnop&type=recovery');
ok(moves.length === 1 && moves[0] === '/auth?mode=update', 'a reset link with a good token goes straight to the new-password form');
ok(JSON.parse(store.get([...store.keys()][0])).hash === 'abcdefghijklmnop', 'its token is kept in this tab (session storage) for the form');
ok(els.cbGo.classes.has('hidden'), 'no confirm button is shown: nothing is used until the form is submitted');
for (const bad of ['short', 'has space in it xx', 'semi;colon;token1', 'x'.repeat(201), 'ünïcödé-token-1']) {
  store.clear();
  await load('', `#token_hash=${encodeURIComponent(bad)}&type=recovery`);
  ok(moves.length === 0 && els.cbText.textContent.startsWith('It may have expired') && store.size === 0, `a reset token that is not 10–200 URL-safe characters is refused and not kept (${bad.length > 20 ? bad.length + ' characters' : JSON.stringify(bad)})`);
}
store.clear();
await load('?token_hash=abcdefghij_-ABC123&type=recovery');
ok(moves[0] === '/auth?mode=update', 'the token may also arrive in the query string');
store.clear();
await load('', '#token_hash=0123456789&type=recovery');
ok(moves[0] === '/auth?mode=update', 'a token of exactly 10 characters is accepted');

console.log(`\n${pass} checks passed`);
process.exit(0);
