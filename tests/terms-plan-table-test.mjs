// The plan table in the Terms page and the yearly answer in the Help page quote the same prices, allowances and features the migrations seed (read-only): monthly and yearly prices, the $1 first month for Flash, hours each month, and which paid features each plan adds. A price changed in the database but not in the published terms would otherwise go unnoticed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const sql = (f) => read(`supabase/migrations/${f}`).replace(/--.*$/gm, '');
const four = sql('20261016100000_four_tier.sql');
const yearly = sql('20261017300000_yearly_billing.sql');

// the seeds
const seeds = {};
for (const m of four.matchAll(/\(\s*'(flash|bolt|thunder)'\s*,\s*'[^']*'\s*,\s*'[^']*'\s*,\s*(\d+)\s*,\s*'usd'\s*,\s*'month'\s*,\s*(\d+)\s*,[^)]*?'\{([^}]*)\}'\s*,\s*(\d+|null)/g)) {
  seeds[m[1]] = { cents: +m[2], hours: +m[3] / 3600, features: m[4].split(',').filter(Boolean), intro: m[5] === 'null' ? null : +m[5] };
}
for (const m of yearly.matchAll(/when\s+'(flash|bolt|thunder)'\s+then\s+(\d+)/g)) seeds[m[1]].yearly = +m[2];
ok(Object.keys(seeds).join() === 'flash,bolt,thunder' && Object.values(seeds).every((s) => s.yearly), 'the seeds give three plans a monthly and a yearly price');

// the Terms table
const terms = read('terms.html');
const table = terms.match(/<table>[\s\S]*?<\/table>/)[0];
const rows = [...table.matchAll(/<tr><td>([^<]+)<\/td>([\s\S]*?)<\/tr>/g)].map((m) => ({ plan: m[1], cells: [...m[2].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]*>/g, '')) }));
ok(rows.map((r) => r.plan).join() === 'Free,Flash,Bolt,Thunder', 'the table lists Free, Flash, Bolt and Thunder in order');
const money = (c) => `$${c % 100 ? (c / 100).toFixed(2) : c / 100}`;
const row = (name) => rows.find((r) => r.plan === name).cells; // [monthly, yearly, hours, includes]
ok(row('Free')[0] === '$0' && row('Free')[2] === '30 minutes', 'Free is $0 with 30 minutes a month');
for (const [name, key] of [['Flash', 'flash'], ['Bolt', 'bolt'], ['Thunder', 'thunder']]) {
  const s = seeds[key], cells = row(name);
  ok(cells[0].startsWith(`${money(s.cents)} a month`), `${name}: monthly price ${money(s.cents)}`);
  ok(cells[1] === `${money(s.yearly)} a year`, `${name}: yearly price ${money(s.yearly)}`);
  ok(cells[2] === `${s.hours} hours`, `${name}: ${s.hours} hours a month`);
}
ok(seeds.flash.intro === 100 && /\$1\.00 for the first month/.test(row('Flash')[0]), 'Flash shows its $1.00 first month, the seeded intro price');
ok(seeds.bolt.intro === null && seeds.thunder.intro === null && !/first month/.test(row('Bolt')[0] + row('Thunder')[0]), 'no other plan claims an introductory price');

// which paid features each plan adds
ok(seeds.flash.features.length === 0 && /Everything in Free/.test(row('Flash')[3]), 'Flash adds no paid feature');
ok(seeds.bolt.features.join() === 'focused_review,followup_practice' && /Focused Review and new practice questions/.test(row('Bolt')[3]), 'Bolt adds Focused Review and new practice questions');
ok(seeds.thunder.features.includes('across_ask') && seeds.thunder.features.includes('across_guide') && /asking across recordings and combined study guides/.test(row('Thunder')[3]), 'Thunder adds asking across recordings and combined study guides');
ok(['Flash', 'Bolt'].every((p, i) => new RegExp(`Everything in ${i ? 'Flash' : 'Free'}`).test(row(p)[3])) && /Everything in Bolt/.test(row('Thunder')[3]), 'each plan is described as everything in the one below, plus its additions');

// the Help answer about yearly billing
const help = read('help.html');
const answer = help.match(/Yes: Flash \$(\d+), Bolt \$(\d+) or Thunder \$(\d+) a year/);
ok(!!answer && [seeds.flash, seeds.bolt, seeds.thunder].every((s, i) => `$${+answer[i + 1]}` === money(s.yearly)), 'the Help page quotes the same yearly prices');
ok(Object.values(seeds).every((s) => s.yearly < s.cents * 12), '…and each is below twelve monthly payments, as the Help page says');

console.log(`\n${pass} checks passed`);
