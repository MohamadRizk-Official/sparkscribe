// docs/modules/insights-page.md quotes constants from src/insights/insights.js (which needs a browser, so it is read
// as text, not imported). Keeps the guide honest: the values it states must match the source, and every recording type
// must have starter questions, section order and a note intro.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECORDING_TYPES } from '../src/lib/segments.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const src = readFileSync(new URL('../src/insights/insights.js', import.meta.url), 'utf8');
const doc = readFileSync(new URL('../docs/modules/insights-page.md', import.meta.url), 'utf8');

const num = (name) => Function(`return ${new RegExp(`const ${name} = ([^;]+);`).exec(src)[1]}`)();
ok(num('POLL_MS') === 3000 && /POLL_MS` is 3000/.test(doc), 'the guide states the polling interval (3000 ms)');
ok(num('CHAPTER_MIN_S') === 480 && /CHAPTER_MIN_S` is 8 minutes \(480 s\)/.test(doc), 'the guide states the chapter minimum (8 minutes)');
ok(/const CONSENT_KEY = 'sparkscribe\.aiConsent'/.test(src) && doc.includes('`sparkscribe.aiConsent`'), 'the guide names the consent storage key');
ok(/150_000/.test(src) && /150 seconds/.test(doc), 'the guide states the 150 s polling limit');
ok(/maxlength="500"/.test(src) && /500 characters/.test(doc), 'the guide states the 500 character question limit');

// every recording type has an entry in each per-type table the guide describes
const block = (name) => new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`).exec(src)[1];
for (const table of ['NOTES_INTRO', 'SECTION_ORDER', 'STARTERS', 'TYPE_DESC']) {
  const body = block(table);
  const missing = RECORDING_TYPES.filter((t) => !new RegExp(`^\\s*${t}:`, 'm').test(body));
  ok(missing.length === 0, `${table} has an entry for every recording type${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`);
}
// the order of checks in detectType, as the guide lists them
const order = ['voice_message', 'lecture', 'interview', 'meeting'].map((t) => src.indexOf(`return '${t}'`));
ok(order.every((i, n) => i > 0 && (n === 0 || i > order[n - 1])), 'detectType tests voice message, lecture, interview, meeting in the order the guide lists');
ok(!/return 'podcast'/.test(src.slice(src.indexOf('function detectType'), src.indexOf('const isAuto'))), 'podcast is never guessed');
console.log(`\n${pass} checks passed`);
