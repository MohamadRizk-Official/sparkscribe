// applyChecks (server/ai/studymap.js) on generated items and generated checker replies: whatever the checker says, every item is either kept or
// counted as dropped exactly once, nothing is invented, no multiple-choice item leaves without its answer among its options, an item keeps its
// kind and its other fields, the input is not changed, an item the checker did not return is kept in the first pass and dropped in the final
// one, the final pass never rewrites an item, and a caution only ever names words that are in the item. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
const { applyChecks } = await import(new URL('../server/ai/studymap.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 8080;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const chance = (p) => rnd() < p;
const pick = (a) => a[Math.floor(rnd() * a.length)];

const makeQuiz = (i) => {
  const t = pick(['multiple_choice', 'multiple_choice', 'true_false', 'short_answer']);
  if (t === 'multiple_choice') { const opts = [`opt A${i}`, `opt B${i}`, `opt C${i}`, `opt D${i}`]; return { type: t, question: `Question ${i}?`, options: opts, answer: pick(opts), explanation: `because ${i}`, concept: `c${i}`, refs: [i] }; }
  if (t === 'true_false') return { type: t, question: `Statement ${i}.`, answer: pick(['True', 'False']), explanation: `because ${i}`, concept: `c${i}`, refs: [i] };
  return { type: t, question: `Name ${i} (Keynes)?`, answer: `Answer ${i}`, accept: [`ans ${i}`], explanation: `because ${i}`, concept: `c${i}`, refs: [i] };
};
const makeCard = (i) => ({ front: `Front ${i} (Keynes)`, back: `Back ${i}`, explanation: `because ${i}`, concept: `c${i}`, refs: [i] });
const makeCheck = (it, i, kind) => {
  const mc = kind === 'quiz' && it.type === 'multiple_choice', tf = kind === 'quiz' && it.type === 'true_false';
  const c = { index: i, supported: chance(0.9), matches: chance(0.9), attribution_ok: chance(0.95), drop: chance(0.05), clear: chance(0.9), explanation_supported: chance(0.85), distractors_ok: chance(0.85), uncertain_terms: chance(0.3) ? ['Keynes', 'Hayek'] : [] };
  if (chance(0.15)) c.fixed_question = `Fixed ${i}?`;
  if (chance(0.1)) c.fixed_answer = mc ? pick(it.options) : `Fixed answer ${i}`;
  if (chance(0.1)) c.fixed_explanation = `fixed because ${i}`;
  if (mc && chance(0.2)) c.fixed_options = chance(0.5) ? [...it.options].reverse() : ['x1', 'x2', it.answer];
  if (mc || tf) {
    const opts = tf ? ['True', 'False'] : it.options;
    const judged = chance(0.85) ? opts : opts.slice(0, 2);
    c.option_checks = judged.map((o) => ({ option: o, fits: o === it.answer ? (chance(0.9) ? 'yes' : 'no') : (chance(0.8) ? 'no' : pick(['yes', 'arguably'])) }));
  }
  return c;
};

let bad = '', runs = 0, kept = 0, dropped = 0;
const fail = (m) => { if (!bad) bad = m; };
for (let r = 0; r < 400; r++) {
  const kind = chance(0.5) ? 'quiz' : 'flashcards';
  const n = 1 + Math.floor(rnd() * 8);
  const items = Array.from({ length: n }, (_, i) => (kind === 'quiz' ? makeQuiz(i) : makeCard(i)));
  const checks = items.map((it, i) => makeCheck(it, i, kind)).filter(() => chance(0.92));
  const final = chance(0.3);
  const before = JSON.stringify({ items, checks });
  const res = applyChecks(kind, items, checks, { final });
  const s = res.stats;
  const dropCount = s.verify_dropped + (s.unclear_dropped || 0) + s.weak_distractors + s.ambiguous_dropped;
  if (JSON.stringify({ items, checks }) !== before) fail(`run ${r}: the input changed`);
  if (res.items.length + dropCount !== n) fail(`run ${r}: ${res.items.length} kept + ${dropCount} dropped is not ${n} (${JSON.stringify(s)})`);
  if (res.recheck.some((k) => k < 0 || k >= res.items.length) || new Set(res.recheck).size !== res.recheck.length) fail(`run ${r}: bad recheck list`);
  if (final && res.recheck.length) fail(`run ${r}: the final pass asked for another check`);
  for (const it of res.items) {
    const src = items.find((x) => (x.concept === it.concept));
    if (!src) { fail(`run ${r}: an invented item`); continue; }
    if (it.concept !== src.concept || JSON.stringify(it.refs) !== JSON.stringify(src.refs) || it.type !== src.type) fail(`run ${r}: kind, concept or refs changed`);
    if (kind === 'quiz' && it.type === 'multiple_choice' && !(it.options || []).includes(it.answer)) fail(`run ${r}: answer not among the options`);
    if (final && (it.question !== src.question && it.front !== src.front || it.answer !== src.answer || it.back !== src.back)) fail(`run ${r}: the final pass rewrote an item`);
    if (it.caution) {
      const text = `${it.front || it.question} ${it.back || it.answer} ${it.explanation || ''} ${(it.options || []).join(' ')}`;
      const named = [...it.caution.matchAll(/“([^”]+)”/g)].map((m) => m[1]);
      if (!named.length || named.some((w) => !text.includes(w))) fail(`run ${r}: a caution names words that are not in the item`);
    }
    if (src.explanation && it.explanation === undefined) fail(`run ${r}: the explanation field vanished`);
  }
  const returned = new Set(checks.map((c) => c.index));
  const missing = items.filter((_, i) => !returned.has(i)).length;
  const oneBased = checks.length === n && !checks.some((c) => c.index === 0);
  if (!oneBased && missing && final && s.ambiguous_dropped < missing) fail(`run ${r}: items with no check were not dropped in the final pass`);
  if (!oneBased && missing && !final && s.unverified !== missing) fail(`run ${r}: ${s.unverified} unverified, ${missing} had no check`);
  kept += res.items.length; dropped += dropCount; runs++;
}
ok(bad === '', `400 generated checks (${kept} items kept, ${dropped} dropped): every item kept or counted once, nothing invented, answers stay among options, final pass rewrites nothing, cautions name real words${bad ? ' - ' + bad : ''}`);
ok(kept > 400 && dropped > 100, `the run exercised both paths (${kept} kept, ${dropped} dropped)`);

const card = makeCard(0);
const all = applyChecks('flashcards', [card], [{ index: 0, supported: true, matches: true, attribution_ok: true, clear: true, explanation_supported: true, uncertain_terms: [] }]);
ok(all.items.length === 1 && JSON.stringify(all.items[0]) === JSON.stringify(card) && all.recheck.length === 0, 'a card that passes every check comes back exactly as it went in');
const none = applyChecks('flashcards', [card, card], null);
ok(none.items.length === 2 && none.stats.unverified === 2, 'no reply at all keeps the items and counts them unverified');
const unsupportedExpl = applyChecks('flashcards', [card], [{ index: 0, supported: true, matches: true, attribution_ok: true, clear: true, explanation_supported: false }]);
ok(unsupportedExpl.items[0].explanation === null && unsupportedExpl.stats.explanation_unsupported === 1, 'an explanation the transcript does not support is removed, not guessed');
const namesNotInItem = applyChecks('flashcards', [card], [{ index: 0, supported: true, matches: true, attribution_ok: true, clear: true, explanation_supported: true, uncertain_terms: ['Nobody'] }]);
ok(!namesNotInItem.items[0].caution && namesNotInItem.stats.cautions === 0, 'a doubtful word that is not in the item adds no caution');

console.log(`\n${pass} checks passed (${runs} generated runs)`);
