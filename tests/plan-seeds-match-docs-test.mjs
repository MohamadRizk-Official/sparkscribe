// Plan seed values (read-only): the prices, allowances and yearly prices the migrations insert for Flash, Bolt and
// Thunder match the lineup written in docs/PROJECT-CONTEXT.md (Free 30 min; Flash $5.99 3 h; Bolt $9.99 9 h; Thunder
// $14.99 20 h; yearly $59 / $99 / $149), and the intro price is below the regular price. Catches a changed number on one side only.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const four = read('supabase/migrations/20261016100000_four_tier.sql').replace(/--.*$/gm, '');
const yearly = read('supabase/migrations/20261017300000_yearly_billing.sql').replace(/--.*$/gm, '');
const context = read('docs/PROJECT-CONTEXT.md');

// ('flash', 'Flash', 'tagline', 599, 'usd', 'month', 10800, 1, false, false, 1, '{}', 100, 1)
const rows = Object.fromEntries([...four.matchAll(/\(\s*'(flash|bolt|thunder)'\s*,\s*'[^']*'\s*,\s*'[^']*'\s*,\s*(\d+)\s*,\s*'usd'\s*,\s*'month'\s*,\s*(\d+)\s*,[^)]*?,\s*(\d+|null)\s*,\s*(\d+|null)\s*\)/g)]
  .map((m) => [m[1], { price: +m[2], seconds: +m[3], intro: m[4] === 'null' ? null : +m[4] }]));
ok(Object.keys(rows).length === 3, 'the migration seeds flash, bolt and thunder');

const dollars = (c) => (c % 100 ? `$${(c / 100).toFixed(2)}` : `$${c / 100}`);
ok(rows.flash.price === 599 && rows.bolt.price === 999 && rows.thunder.price === 1499, 'monthly prices are $5.99, $9.99 and $14.99');
ok(rows.flash.seconds === 3 * 3600 && rows.bolt.seconds === 9 * 3600 && rows.thunder.seconds === 20 * 3600, 'allowances are 3, 9 and 20 hours');
for (const k of Object.keys(rows)) ok(context.includes(dollars(rows[k].price)), `PROJECT-CONTEXT.md names the ${k} price ${dollars(rows[k].price)}`);
ok(rows.flash.intro === 100 && rows.flash.intro < rows.flash.price && rows.bolt.intro === null && rows.thunder.intro === null, 'only Flash has an intro price, and it is below the regular price');
ok(/\$1 first month/.test(context), 'PROJECT-CONTEXT.md names the $1 first month');

const y = Object.fromEntries([...yearly.matchAll(/when\s+'(flash|bolt|thunder)'\s+then\s+(\d+)/g)].map((m) => [m[1], +m[2]]));
ok(y.flash === 5900 && y.bolt === 9900 && y.thunder === 14900, 'yearly prices are $59, $99 and $149');
ok(/\$59\/\$99\/\$149/.test(context), 'PROJECT-CONTEXT.md names the yearly prices');
for (const k of Object.keys(rows)) ok(y[k] < rows[k].price * 12, `${k} yearly costs less than twelve monthly payments`);

console.log(`\n${pass} checks passed`);
