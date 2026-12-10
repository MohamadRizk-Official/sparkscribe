// The generated auth email templates (docs/auth/email-templates, built by scripts/build-email-templates.mjs) follow the
// layout rules the script states: email-client HTML only, links to our own callback page, only Supabase's documented
// variables, and every template listed in subjects.json. Reads the committed files; nothing is rebuilt.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const dir = new URL('../docs/auth/email-templates/', import.meta.url);
const subjects = JSON.parse(readFileSync(new URL('subjects.json', dir), 'utf8'));
const names = Object.keys(subjects);
const html = Object.fromEntries(names.map((n) => [n, readFileSync(new URL(`${n}.html`, dir), 'utf8')]));
const APP = 'https://www.spark-scribe.com';

// ---- the set of templates
ok(names.length === 9, 'nine templates, one per Supabase email');
const files = readdirSync(dir).filter((f) => f.endsWith('.html') && f !== 'preview.html').map((f) => f.slice(0, -5)).sort();
ok(JSON.stringify(files) === JSON.stringify([...names].sort()), 'every template file has a subjects.json entry and the other way round');
ok(existsPreview(), 'a preview.html with every email is generated too');
function existsPreview() { return readdirSync(dir).includes('preview.html'); }
for (const n of names) {
  ok(typeof subjects[n].subject === 'string' && subjects[n].subject.length > 5 && /SparkScribe/.test(subjects[n].subject), `${n}: the subject names SparkScribe`);
  ok(/mailer_templates_[a-z_]+_content/.test(subjects[n].supabase), `${n}: says which Supabase setting it goes into`);
}

// ---- email-client HTML
const SUPABASE_VARS = new Set(['.Email', '.NewEmail', '.OldEmail', '.Provider', '.Token', '.TokenHash', '.SiteURL', '.ConfirmationURL', '.Data', '.RedirectTo']);
for (const [n, h] of Object.entries(html)) {
  ok(/^<!doctype html>/i.test(h), `${n}: starts with a doctype`);
  ok(!/<script/i.test(h) && !/<svg/i.test(h), `${n}: no scripts and no SVG`);
  ok(!/<link[^>]+stylesheet/i.test(h), `${n}: no external stylesheet`);
  const vars = [...h.matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)].map((m) => m[1]);
  ok(vars.every((v) => SUPABASE_VARS.has(v)), `${n}: only documented Supabase variables (${[...new Set(vars)].join(', ') || 'none'})`);
  const hrefs = [...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  ok(hrefs.every((u) => u.startsWith(APP) || u.startsWith('mailto:') || u.startsWith('urn:')), `${n}: every link goes to the live site`);
  ok(!/\{\{\s*\.ConfirmationURL/.test(h), `${n}: never uses ConfirmationURL (links carry the token to our own callback page)`);
}

// ---- links that sign someone in go through the callback page, with the token in the fragment
for (const n of ['confirm-signup', 'reset-password', 'magic-link', 'change-email', 'invite']) {
  const links = [...html[n].matchAll(/href="([^"]*\/auth\/callback[^"]*)"/g)].map((m) => m[1]);
  ok(links.length >= 1 && links.every((u) => u.includes('/auth/callback#token_hash={{ .TokenHash }}&amp;type=')), `${n}: the link puts the token hash in the URL fragment`);
}
ok(/type=recovery/.test(html['reset-password']) && /type=signup|type=email/.test(html['confirm-signup']), 'the reset and sign-up links carry their own type');
ok(/\{\{ \.Token \}\}/.test(html.reauthentication), 'the reauthentication email shows the one-time code');

// ---- security notices do not carry a sign-in link
for (const n of ['password-changed', 'email-changed', 'identity-linked']) {
  ok(!/TokenHash/.test(html[n]), `${n}: a notice carries no token`);
}
console.log(`\n${pass} checks passed`);
