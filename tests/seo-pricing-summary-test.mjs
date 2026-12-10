// The build-time pricing text in scripts/seo.mjs, fed hand-made plans so every price and sentence can be checked:
// pricingDescription (the meta description), pricingStatic (the no-JavaScript summary inside #plans) and the offers
// in jsonLd. The real plans from the migrations are checked in tests/seo-test.mjs and tests/pricing-catalog-test.mjs.
import assert from 'node:assert/strict';
const SEO = await import(new URL('../scripts/seo.mjs', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const plans = [
  { key: 'free', name: 'Free', price: 0, yearly: null, intro: null, seconds: 1800, features: [] },
  { key: 'flash', name: 'Flash', price: 999, yearly: 9990, intro: { price: 100, months: 1 }, seconds: 7200, features: [] },
  { key: 'bolt', name: 'Bolt', price: 1999, yearly: 19990, intro: null, seconds: 36000, features: ['focused_review'] },
  { key: 'thunder', name: 'Thunder', price: 3999, yearly: null, intro: null, seconds: 108000, features: ['focused_review', 'across_ask', 'across_guide', 'unknown_flag'] },
];

// ---- the meta description
const d = SEO.pricingDescription(plans);
ok(d.startsWith('SparkScribe plans: Free (30 min a month)'), 'the description starts with the Free plan, in minutes');
ok(d.includes('Flash $9.99 ($1 first month)'), 'an introductory price is shown next to Flash');
ok(d.includes('Bolt $19.99 with Focused Review') && d.includes('Thunder $39.99 across recordings'), 'Bolt and Thunder are named by what they add');
ok(d.endsWith('Monthly or yearly.'), 'it ends by saying plans are monthly or yearly');
ok(!SEO.pricingDescription([plans[0], { ...plans[1], intro: null }, plans[2], plans[3]]).includes('first month'), 'with no introductory price nothing is said about a first month');
ok(SEO.pricingDescription([{ ...plans[0], seconds: 3600 }, ...plans.slice(1)]).includes('Free (1 h a month)'), 'one hour or more is shown in hours');

// ---- the static summary
const html = SEO.pricingStatic(plans);
const cards = html.match(/<article [^>]*>.*?<\/article>/g);
ok(cards.length === 4 && cards.every((c) => c.includes('class="pz-card skel pz-static"')), 'one placeholder card per plan, in order');
ok(cards[0].includes('<h2>Free</h2>') && cards[0].includes('<p>$0</p>') && cards[0].includes('30 minutes of transcription a month'), 'Free: $0 and its minutes');
ok(cards[0].includes('Summaries, notes, Ask, flashcards and quizzes'), 'Free lists what every account gets');
ok(cards[1].includes('$1 for the first month for new subscribers, then $9.99 a month, or $99.90 a year'), 'Flash: introductory price, then the monthly and the yearly price');
ok(cards[1].includes('2 hours of transcription a month'), 'Flash: hours of transcription');
ok(cards[1].includes('The full AI study workspace'), 'a plan that adds nothing is "the full AI study workspace"');
ok(cards[2].includes('Everything in Flash, plus Focused Review'), 'Bolt: everything in Flash plus what is new');
ok(cards[3].includes('Everything in Bolt, plus Ask across recordings and Combined study guides'), 'Thunder: only what Bolt did not already have, unknown flags left out');
ok(!cards[3].includes('a year'), 'a plan with no yearly price does not mention one');
const evil = SEO.pricingStatic([{ ...plans[0], name: '<b>"x"</b> & y' }]);
ok(evil.includes('&lt;b&gt;&quot;x&quot;&lt;/b&gt; &amp; y') && !evil.includes('<b>'), 'plan names are HTML-escaped');

// ---- structured data
const graph = SEO.jsonLd('pricing', plans)['@graph'];
const offers = graph.find((n) => n['@type'] === 'WebApplication').offers;
ok(offers.map((o) => o.name).join() === 'Free,Flash (monthly),Flash (yearly),Bolt (monthly),Bolt (yearly),Thunder (monthly)', 'one offer per price: Free once, paid plans monthly, plus yearly where a yearly price exists');
ok(offers.every((o) => o.priceCurrency === 'USD' && o.url === `${SEO.SITE}/pricing`), 'every offer is in USD and points to the pricing page');
ok(offers[0].price === '0' && offers[1].price === '9.99' && offers[2].price === '99.90', 'prices are in dollars, with cents only when there are cents');
ok(offers[2].description.endsWith('billed yearly'), 'a yearly offer says it is billed yearly');
ok(SEO.jsonLd('other', plans) === null, 'a page with no structured data gets null');
ok(SEO.jsonLd('index', plans)['@graph'].length === 3 && graph.length === 2, 'Home has organisation, site and app; Pricing has organisation and app');
ok(SEO.OG_IMAGE === `${SEO.SITE}/og-image.png`, 'the share image is og-image.png on the live site');
console.log(`\n${pass} checks passed`);
