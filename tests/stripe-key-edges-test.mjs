// resolveStripeKey edge cases (scripts/stripe-key.mjs): odd arguments, spacing, key shapes and where the key came
// from. The main cases are in tests/stripe-key-test.mjs. Keys here are fake.
//   node tests/stripe-key-edges-test.mjs
import assert from 'node:assert/strict';
import { resolveStripeKey as r } from '../scripts/stripe-key.mjs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const SK_TEST = 'sk_test_' + 'a1B2'.repeat(6);
const SK_LIVE = 'sk_live_' + 'c3D4'.repeat(6);
const RK_TEST = 'rk_test_' + 'e5F6'.repeat(6);

// ---- no arguments at all
ok(/not set/.test(r().error), 'called with nothing: the key is not set');
ok(/not set/.test(r({}).error) && /environment or \.env\.local/.test(r({}).error), 'the "not set" message names both places it looked');
ok(/not set/.test(r({ env: { STRIPE_SECRET_KEY: '   ' } }).error), 'a key that is only spaces counts as not set');

// ---- --expect-mode
ok(/must be live or test/.test(r({ argv: ['--expect-mode', 'prod'], env: { STRIPE_SECRET_KEY: SK_LIVE } }).error), 'an unknown --expect-mode is refused');
ok(/must be live or test/.test(r({ argv: ['--expect-mode', 'LIVE'], env: { STRIPE_SECRET_KEY: SK_LIVE } }).error), 'the mode is case-sensitive');
ok(r({ argv: ['--expect-mode', 'test'], env: { STRIPE_SECRET_KEY: SK_TEST } }).live === false, 'a test key under --expect-mode test is accepted and not live');
ok(/Expected a test key but got a live key/.test(r({ argv: ['--expect-mode', 'test'], env: { STRIPE_SECRET_KEY: SK_LIVE } }).error), 'a live key under --expect-mode test is refused');
ok(r({ argv: ['--expect-mode', 'live'], env: { STRIPE_SECRET_KEY: SK_LIVE } }).live === true, 'a live key under --expect-mode live is accepted and live');
ok(r({ argv: [], env: { STRIPE_SECRET_KEY: SK_LIVE } }).live === true, 'with no expected mode, either mode is accepted');
ok(/must be live or test/.test(r({ argv: ['--expect-mode', 'prod'] }).error), 'the mode is checked before the key');

// ---- the key's shape
const bad = ['', 'sk_test_', 'sk_test_ab-cd', 'sk_dev_abc', 'pk_test_abc', 'whsec_abc', 'SK_TEST_abc', 'sk_test_abc def', 'xsk_test_abc'];
for (const k of bad.filter(Boolean)) ok(/not a Stripe secret/.test(r({ env: { STRIPE_SECRET_KEY: k } }).error), `"${k}" is not accepted as a key`);
ok(/not set/.test(r({ env: { STRIPE_SECRET_KEY: '' } }).error), 'an empty key is "not set", not "not a Stripe secret"');
const padded = r({ env: { STRIPE_SECRET_KEY: `  ${SK_TEST}\n` } });
ok(padded.key === SK_TEST, 'spaces and a trailing newline around the key are trimmed');

// ---- restricted flag and source
const rk = r({ env: { STRIPE_SECRET_KEY: RK_TEST } });
ok(rk.restricted === true && rk.live === false, 'rk_test_: restricted and not live');
ok(r({ env: { STRIPE_SECRET_KEY: SK_TEST } }).restricted === false, 'sk_ keys are not restricted');
ok(r({ env: { STRIPE_SECRET_KEY: SK_TEST } }).source === 'environment', 'a key from the environment says so');
ok(r({ fileEnv: { STRIPE_SECRET_KEY: SK_TEST } }).source === '.env.local', 'a key only in .env.local says so');
ok(r({ env: { STRIPE_SECRET_KEY: '' }, fileEnv: { STRIPE_SECRET_KEY: SK_TEST } }).source === '.env.local', 'an empty environment value falls through to .env.local');
ok(r({ argv: ['--key-from-env'], env: { STRIPE_SECRET_KEY: SK_LIVE }, fileEnv: { STRIPE_SECRET_KEY: SK_TEST } }).key === SK_LIVE, '--key-from-env ignores a different key in .env.local');
ok(/No Stripe key was handed over/.test(r({ argv: ['--key-from-env'], env: { STRIPE_SECRET_KEY: '' }, fileEnv: { STRIPE_SECRET_KEY: SK_TEST } }).error), '--key-from-env with an empty variable stops, even with a valid .env.local key');
ok(/not a Stripe secret/.test(r({ argv: ['--key-from-env'], env: { STRIPE_SECRET_KEY: 'pk_live_x' } }).error), '--key-from-env still checks the key shape');

// ---- the result never carries more than it should
const res = r({ env: { STRIPE_SECRET_KEY: SK_TEST } });
ok(Object.keys(res).sort().join() === 'key,live,restricted,source', 'a good result has exactly key, live, restricted and source');
const err = r({ env: { STRIPE_SECRET_KEY: 'pk_live_' + 'Z'.repeat(20) } });
ok(Object.keys(err).join() === 'error' && !err.error.includes('ZZZZ'), 'an error result has only a message, and the message does not echo the key');

console.log(`\n${pass} checks passed`);
