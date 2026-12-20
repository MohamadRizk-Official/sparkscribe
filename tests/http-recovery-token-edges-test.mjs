// Recovery-session detection on the server (isRecoveryToken in server/http.js): malformed tokens, equal or missing timestamps, text timestamps and exact method spelling.
// A token is only read here (its signature was already checked by Supabase), so a hand-made token is enough.
import assert from 'node:assert/strict';
import { isRecoveryToken } from '../server/http.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const jwt = (claims) => 'h.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.s';

// ---- anything that is not a readable token is not a recovery token (and never throws)
for (const [name, t] of [['undefined', undefined], ['null', null], ['an empty string', ''], ['one word', 'abc'], ['an empty middle part', 'a..c'], ['a number', 123], ['a middle part that is not JSON', 'a.b.c']]) {
  ok(isRecoveryToken(t) === false, `${name} is not a recovery token`);
}
ok(isRecoveryToken(jwt(null)) === false && isRecoveryToken(jwt([])) === false, 'claims that are null or a list are not a recovery token');

// ---- equal timestamps: the entry listed first stays the newest
ok(isRecoveryToken(jwt({ amr: [{ method: 'recovery', timestamp: 5 }, { method: 'password', timestamp: 5 }] })) === true, 'on a tie the first entry wins (recovery first: recovery)');
ok(isRecoveryToken(jwt({ amr: [{ method: 'password', timestamp: 5 }, { method: 'recovery', timestamp: 5 }] })) === false, 'on a tie the first entry wins (password first: normal)');

// ---- missing timestamps
ok(isRecoveryToken(jwt({ amr: [{ method: 'recovery' }] })) === true, 'a single recovery entry counts even with no timestamp');
ok(isRecoveryToken(jwt({ amr: [{ method: 'password' }, { method: 'recovery' }] })) === false, 'two entries with no timestamps cannot be ordered, so the first one stands');

// ---- timestamps written as text still compare as numbers
ok(isRecoveryToken(jwt({ amr: [{ method: 'recovery', timestamp: '100' }, { method: 'otp', timestamp: '99' }] })) === true, '"100" is newer than "99"');
ok(isRecoveryToken(jwt({ amr: [{ method: 'recovery', timestamp: '99' }, { method: 'otp', timestamp: '100' }] })) === false, 'and "100" is not taken as older than "99" because of its first digit');

// ---- the method name must match exactly
ok(isRecoveryToken(jwt({ amr: [{ method: 'Recovery', timestamp: 1 }] })) === false, 'the method name is case-sensitive');
ok(isRecoveryToken(jwt({ amr: [{ method: 'recovery_code', timestamp: 1 }] })) === false, 'a longer method name is not recovery');

console.log(`\n${pass} checks passed`);
