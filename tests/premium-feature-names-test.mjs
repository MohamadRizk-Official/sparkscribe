// The four premium capabilities are spelled the same in the database check, the server gate and the two pages that show them (read-only), and the recording counts quoted in the pricing copy are the real limits of Ask and the combined guide.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.AI_PROVIDER = 'mock';
const { CAPABILITIES } = await import(new URL('../server/entitlements.js', import.meta.url).href);
const { ASK_MAX_RECORDINGS, GUIDE_MAX_RECORDINGS } = await import(new URL('../server/ai/across.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const sorted = (a) => [...a].sort().join();

const db = read('supabase/migrations/20261016100000_four_tier.sql').replace(/--.*$/gm, '').match(/features <@ array\[([^\]]*)\]/)[1].match(/'([a-z_]+)'/g).map((s) => s.slice(1, -1));
const server = Object.keys(CAPABILITIES);
const pricingBlock = read('src/pages/pricing.js').match(/const FEATURE = \{([\s\S]*?)\n\};/)[1];
const pricing = [...pricingBlock.matchAll(/^\s{2}([a-z_]+): \{ name:/gm)].map((m) => m[1]);
const accountBlock = read('src/pages/account.js').match(/const FEATURE_NAME = \{([^}]*)\}/)[1];
const account = [...accountBlock.matchAll(/([a-z_]+): '/g)].map((m) => m[1]);

ok(db.length === 4, `the database allows four features (${db.join(', ')})`);
ok(sorted(server) === sorted(db), 'the server gate knows exactly the features the database allows');
ok(sorted(pricing) === sorted(db), 'the pricing page describes exactly those features');
ok(sorted(account) === sorted(['focused_review', 'across_ask', 'across_guide']), 'the account page names the three that show as plan perks');
ok(account.every((k) => db.includes(k)), '…and each is a real feature');

// the labels people read
const labelOf = (block, k) => block.match(new RegExp(`${k}: \\{ name: '([^']+)'`))?.[1];
ok(labelOf(pricingBlock, 'focused_review') === CAPABILITIES.focused_review.label, 'Focused Review has the same name on the pricing page and in the gate message');
ok(labelOf(pricingBlock, 'followup_practice') === CAPABILITIES.followup_practice.label, 'New practice questions has the same name in both');
ok(accountBlock.includes(`focused_review: '${CAPABILITIES.focused_review.label}'`), 'the account page uses the gate\'s name for Focused Review');

// the numbers in the copy
const askText = pricingBlock.match(/across_ask: \{ name: '[^']+', text: '([^']+)'/)[1];
const guideText = pricingBlock.match(/across_guide: \{ name: '[^']+', text: '([^']+)'/)[1];
ok(new RegExp(`up to ${ASK_MAX_RECORDINGS} lectures`).test(askText), `the Ask copy says "up to ${ASK_MAX_RECORDINGS}", the limit in the server`);
ok(new RegExp(`up to ${GUIDE_MAX_RECORDINGS} recordings`).test(guideText), `the guide copy says "up to ${GUIDE_MAX_RECORDINGS}", the limit in the server`);

// every page that quotes a limit quotes a real one
for (const file of ['src/pages/pricing.js', 'src/electric/thunder.js', 'src/pages/across.js']) {
  const quoted = [...read(file).matchAll(/up to (\d+) (?:of your )?(?:recordings|lectures)/g)].map((m) => Number(m[1]));
  ok(quoted.length > 0 && quoted.every((n) => n === ASK_MAX_RECORDINGS || n === GUIDE_MAX_RECORDINGS), `${file}: every "up to N recordings" (${quoted.join(', ')}) is a real limit`);
}

console.log(`\n${pass} checks passed`);
