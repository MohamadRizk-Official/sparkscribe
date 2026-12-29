// Every exported schema in server/ai (names ending _SCHEMA) is strict: each object lists all its properties as required and forbids extras.
// The other schema tests name the schemas they check; this one finds them by name, so a schema added later is checked without anyone remembering to list it.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../server/ai/', import.meta.url);

function problems(schema, path) {
  if (!schema || typeof schema !== 'object') return [];
  const bad = [];
  if (schema.type === 'object') {
    const keys = Object.keys(schema.properties || {});
    if (schema.additionalProperties !== false) bad.push(`${path}: additionalProperties is not false`);
    if (JSON.stringify([...(schema.required || [])].sort()) !== JSON.stringify([...keys].sort())) bad.push(`${path}: required does not list every property`);
    for (const [k, v] of Object.entries(schema.properties || {})) bad.push(...problems(v, `${path}.${k}`));
  }
  if (schema.type === 'array') bad.push(...problems(schema.items, `${path}[]`));
  return bad;
}
// a few exports are a set of schemas keyed by name (one per tool), not a schema itself
const isSet = (v) => v && typeof v === 'object' && !v.type && Object.values(v).every((x) => x && typeof x === 'object' && x.type);

let seen = 0;
for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
  const mod = await import(new URL(f, dir).href);
  for (const [name, value] of Object.entries(mod)) {
    if (!/_SCHEMA$/.test(name)) continue;
    seen++;
    const parts = isSet(value) ? Object.entries(value).map(([k, v]) => [`${f}:${name}.${k}`, v]) : [[`${f}:${name}`, value]];
    for (const [label, schema] of parts) {
      const bad = problems(schema, label);
      ok(bad.length === 0, `${label} is strict${bad.length ? ': ' + bad.join('; ') : ''}`);
    }
  }
}
ok(seen >= 10, `the sweep found the exported schemas (${seen})`);
console.log(`\n${pass} checks passed`);
