// scripts/apply-email-templates.mjs sends each generated template to Supabase under fixed configuration keys. It cannot
// be imported (it calls the Management API as soon as it loads), so this test reads its source and checks the key map
// against docs/auth/email-templates/subjects.json, which names the same setting for every template.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const script = read('scripts/apply-email-templates.mjs');
const subjects = JSON.parse(read('docs/auth/email-templates/subjects.json'));

const block = /const MAP = \{([\s\S]*?)\n\};/.exec(script)?.[1];
ok(!!block, 'the script has a MAP of template name to Supabase keys');
const MAP = {};
for (const m of block.matchAll(/^\s*'?([a-z-]+)'?:\s*\[([^\]]+)\]/gm)) MAP[m[1]] = [...m[2].matchAll(/'([a-z_]+)'/g)].map((k) => k[1]);

ok(JSON.stringify(Object.keys(MAP).sort()) === JSON.stringify(Object.keys(subjects).sort()), 'the script and subjects.json list the same nine templates');
for (const [name, keys] of Object.entries(MAP)) {
  const [subjectKey, templateKey, switchKey] = keys;
  ok(/^mailer_subjects_[a-z_]+$/.test(subjectKey) && /^mailer_templates_[a-z_]+_content$/.test(templateKey), `${name}: a subject key and a template key`);
  ok(subjects[name].supabase.includes(`(${templateKey})`), `${name}: subjects.json names the same template setting (${templateKey})`);
  ok(subjectKey.replace('mailer_subjects_', '') === templateKey.replace('mailer_templates_', '').replace(/_content$/, ''), `${name}: the subject and template keys are for the same email`);
  if (switchKey) ok(/^mailer_notifications_[a-z_]+_enabled$/.test(switchKey), `${name}: the extra key is a notification switch`);
}
const withSwitch = Object.entries(MAP).filter(([, k]) => k.length === 3).map(([n]) => n).sort();
ok(withSwitch.join() === 'email-changed,identity-linked,password-changed', 'only the three security notifications carry an on/off switch');
ok(withSwitch.every((n) => subjects[n].supabase.startsWith('Security notification')), 'subjects.json calls exactly those three "Security notification"');

// what the script promises never to touch
ok(!/smtp_pass/.test(script.replace(/\/\/.*$/gm, '')), 'the code never reads or writes an SMTP password');
ok(/--apply/.test(script) && /dry run/i.test(script), 'a plain run is a dry run; --apply is needed to change anything');
console.log(`\n${pass} checks passed`);
