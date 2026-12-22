// The wording shown when the security check fails (src/lib/captcha.js): plain, says nothing was sent, and is not mistaken for a rejection itself.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const C = await import(new URL('../src/lib/captcha.js', import.meta.url).href);

ok(typeof C.CAPTCHA_REJECTED === 'string' && C.CAPTCHA_REJECTED.length > 20, 'there is a message for a failed security check');
ok(/nothing was sent/i.test(C.CAPTCHA_REJECTED), 'it tells the person that nothing was sent');
ok(/try again/i.test(C.CAPTCHA_REJECTED), 'it tells the person to try again');
ok(!/turnstile|cloudflare|token|captcha_failed/i.test(C.CAPTCHA_REJECTED), 'it does not leak provider or internal wording');
ok(C.CAPTCHA_REJECTED === C.CAPTCHA_REJECTED.trim() && !C.CAPTCHA_REJECTED.includes('\n'), 'it is one trimmed line');
ok(C.isCaptchaRejection(null) === false && C.isCaptchaRejection(undefined) === false, 'no error is not a rejection');
ok(C.isCaptchaRejection({ message: C.CAPTCHA_REJECTED }) === false, 'the friendly message itself does not read as a provider rejection');
ok(C.isCaptchaRejection({ message: 'Invalid login credentials' }) === false, 'an ordinary sign-in error is not a rejection');

console.log(`${pass} checks passed`);
