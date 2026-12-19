// The price table in docs/modules/ai-usage.md is the one estimateCost (server/ai/usage.js) uses: for each model and rate column, a million tokens of that kind costs exactly the dollars the page lists, including the long-prompt tier for Haiku. A changed price on one side only fails here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { estimateCost } = await import(new URL('../server/ai/usage.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const doc = readFileSync(new URL('../docs/modules/ai-usage.md', import.meta.url), 'utf8');
const rows = [...doc.matchAll(/^\| `([a-z0-9-]+)`(, prompt over 100k tokens)? \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|$/gm)]
  .map((m) => ({ model: m[1], long: !!m[2], rates: { uncached: +m[3], cacheWrite: +m[4], cacheRead: +m[5], output: +m[6] } }));
ok(rows.length === 4, `the page lists four price rows (${rows.length})`);

const MILLION = 1_000_000;
const LINE = 100_000; // a prompt is on the long tier only when it is OVER this many tokens
for (const { model, long, rates } of rows) {
  for (const [kind, dollars] of Object.entries(rates)) {
    // normal rows are measured on exactly 100,000 tokens (never over the line) and scaled to a million; long rows on a million
    const tokens = long ? MILLION : LINE;
    const usage = { uncached: 0, cacheWrite: 0, cacheRead: 0, output: 0, [kind]: tokens };
    let cost = estimateCost(model, usage) * (MILLION / tokens);
    // output tokens are not part of the prompt, so a long-tier output rate is measured behind a prompt that is over the line
    if (long && kind === 'output') cost = estimateCost(model, { ...usage, uncached: LINE + 1 }) - ((LINE + 1) * rates.uncached) / MILLION;
    ok(Math.abs(cost - dollars) < 1e-6, `${model}${long ? ' (long prompt)' : ''}: ${kind} costs $${dollars} per million tokens`);
  }
}
const normal = rows.find((r) => r.model === 'claude-haiku-5-5' && !r.long);
const longTier = rows.find((r) => r.long);
ok(Math.abs(estimateCost('claude-haiku-5-5', { uncached: 100_000 }) - (normal.rates.uncached * 100_000) / MILLION) < 1e-9, 'exactly 100,000 prompt tokens is still the normal tier, as the page says');
ok(Math.abs(estimateCost('claude-haiku-5-5', { uncached: 100_001 }) - (longTier.rates.uncached * 100_001) / MILLION) < 1e-6, 'one token over switches the whole call to the long rates');
ok(estimateCost('claude-unknown-9', { uncached: 1000 }) === null && estimateCost(undefined, { uncached: 1000 }) === null, 'an unknown or missing model returns null, as the page says');

console.log(`\n${pass} checks passed`);
