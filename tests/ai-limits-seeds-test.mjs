// The starting AI limits seeded for each plan (read from the migrations, read-only): every plan of the four-tier lineup has a row, limits rise with the tier, and a plan's monthly model-cost budget stays a modest share of what it costs. Static text check of 20261012100000_ai_usage_limits.sql, 20261016100000_four_tier.sql and the plan seeds.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const sql = (f) => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), 'utf8').replace(/--.*$/gm, '');
const limits = {};
for (const f of ['20261012100000_ai_usage_limits.sql', '20261016100000_four_tier.sql']) {
  const block = sql(f).match(/insert into public\.ai_plan_limits[^;]*?values([^;]*);/)[1];
  for (const m of block.matchAll(/\('([a-z]+)',\s*(\d+),\s*(\d+)\)/g)) limits[m[1]] = { perHour: Number(m[2]), budget: Number(m[3]) };
}
const prices = {};
const seeds = sql('20261016100000_four_tier.sql').match(/insert into public\.billing_plans[\s\S]*?on conflict/)[0];
for (const m of seeds.matchAll(/\('([a-z]+)',\s*'[A-Za-z]+',\s*'[^']*',\s*(\d+),/g)) prices[m[1]] = Number(m[2]);

const lineup = ['free', 'flash', 'bolt', 'thunder'];
ok(lineup.every((p) => limits[p]), `every plan in the lineup has AI limits (${Object.keys(limits).join(', ')})`);
ok(limits.free.perHour === 20 && limits.free.budget === 150000, 'Free starts at 20 actions an hour and $0.15 a month of model cost');
ok(limits.flash.perHour === 60 && limits.flash.budget === 750000, 'Flash: 60 an hour, $0.75');
ok(limits.bolt.perHour === 120 && limits.bolt.budget === 1500000, 'Bolt: 120 an hour, $1.50');
ok(limits.thunder.perHour === 240 && limits.thunder.budget === 3000000, 'Thunder: 240 an hour, $3.00');
for (let i = 1; i < lineup.length; i++) {
  const lo = limits[lineup[i - 1]], hi = limits[lineup[i]];
  ok(hi.perHour > lo.perHour && hi.budget > lo.budget, `${lineup[i]} allows more actions and more budget than ${lineup[i - 1]}`);
}
ok(Object.values(limits).every((l) => l.perHour > 0 && l.budget > 0 && l.perHour < 1000), 'every limit is positive and below the always-on 1,000 an hour flood ceiling');

// the budget as a share of the monthly price, as the migration comments say
ok(prices.flash === 599 && prices.bolt === 999 && prices.thunder === 1499, 'the seeded prices are $5.99, $9.99 and $14.99');
for (const p of ['flash', 'bolt', 'thunder']) {
  const share = limits[p].budget / (prices[p] * 10_000); // budget in micro-dollars; price in cents -> micro-dollars
  ok(share > 0.1 && share <= 0.25, `${p}: the model-cost budget is ${(share * 100).toFixed(1)}% of the price (between 10% and 25%)`);
}

console.log(`\n${pass} checks passed`);
