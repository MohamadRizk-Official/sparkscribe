// Accuracy metrics (src/lib/metrics.js) on how texts are compared: normalisation is idempotent, spacing and punctuation never count as errors,
// WER is bounded by hypothesis length, CER ignores word boundaries, and termRecall matches whole words once each.
import assert from 'node:assert/strict';
const M = await import(new URL('../src/lib/metrics.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// ---- normalisation is a fixed point
const samples = ['Hello,  WORLD!', "It’s a ‘test’ — isn't it?", 'Ｆｕｌｌｗｉｄｔｈ ＡＢＣ', 'أَحْمَدُ إلى المدرسة؟', 'مدرسةٌ ـــ ومعلّمة', "'quoted' 'words' don't", '   ', '3.14 and 2,000'];
ok(samples.every((s) => M.normalizeText(M.normalizeText(s)) === M.normalizeText(s)), 'normalising twice gives the same text as once, for Latin, Arabic, full-width and quoted input');
ok(M.normalizeText('Ｆｕｌｌｗｉｄｔｈ ＡＢＣ') === 'fullwidth abc', 'full-width letters are folded to plain lower case');
ok(M.normalizeText("It’s ‘fine’") === "it's fine", 'curly apostrophes become straight and quotes at word edges are dropped');
ok(M.normalizeText('أحمد') === M.normalizeText('احمد') && M.normalizeText('مدرسة') === M.normalizeText('مدرسه'), 'alef forms and taa marbuta do not count as differences');
ok(M.normalizeText('أَحْمَدُ') === M.normalizeText('احمد'), 'Arabic diacritics are removed');
ok(M.normalizeText('أحمد', { arabic: false }) !== M.normalizeText('احمد', { arabic: false }), 'with arabic:false the spelling variants are kept apart');
ok(M.normalizeText(null) === '' && M.normalizeText(undefined) === '' && M.words('  ').length === 0, 'missing or blank text has no words');

// ---- WER / CER relations
const ref = 'the quick brown fox jumps over the lazy dog';
ok(M.wer(ref, 'The QUICK, brown fox -- jumps over the lazy dog!').wer === 0, 'case and punctuation differences give WER 0');
ok(M.wer(ref, ref + ' again and again').wer === 3 / 9, 'three extra words on a nine word reference is 3/9');
ok(M.wer('a b', 'x y z w v').wer === 5 / 2, 'WER can exceed 1 when the hypothesis has many insertions');
ok(M.wer('', '').wer === 0 && M.wer('', 'something').wer === 1 && M.wer('something', '').wer === 1, 'empty reference: 0 for nothing said, 1 for anything; empty hypothesis: everything deleted');
const w = M.wer('one two three four', 'one three four five');
ok(w.S === 0 && w.D === 1 && w.I === 1 && w.C === 3 && w.N === 4, 'one deleted word and one inserted word leave 3 of 4 correct, with no substitutions');
ok(w.wer * w.N === w.S + w.D + w.I, 'wer is errors divided by reference length');
ok(M.cer('ice cream', 'icecream').cer === 0 && M.cer('ice cream', 'ice  cream.').cer === 0, 'CER ignores spaces and punctuation, so word-boundary differences are free');
ok(M.wer('ice cream', 'icecream').wer > 0, 'while WER does count a word split differently');
ok(M.cer('abcd', 'abxd').cer === 0.25 && M.cer('', 'ab').cer === 1, 'one wrong letter in four is 25%; any letters against an empty reference is 100%');

// ---- termRecall
const r = M.termRecall(['Nitrogen', 'cell wall', 'cell', 'ATP', '', 'mito'], 'The cell wall holds; nitrogen and ATP… mitochondria!');
ok(r.total === 5 && r.found === 4, 'blank terms are ignored; terms match whole words only (mito is not found inside mitochondria)');
ok(r.missing.join() === 'mito', 'the missing list gives the normalised terms that were not found');
ok(M.termRecall(['a b'], 'a  b').found === 1 && M.termRecall(['a b'], 'a, b').found === 1, 'a multi-word term matches across spacing and punctuation');
ok(M.pct(0) === '0.0%' && M.pct(1 / 3) === '33.3%' && M.pct(2.5) === '250.0%', 'pct shows one decimal and can pass 100%');

console.log(`\n${pass} checks passed`);
