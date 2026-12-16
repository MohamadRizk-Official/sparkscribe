// Whisper confidence signals in src/engine/decoding.js: TokenLogprobRecorder's average log-probability of the chosen tokens and compressionRatio.
// Fake logits and token rows only; the recorder must score each chosen token against the distribution saved one step earlier.
import assert from 'node:assert/strict';
const { TokenLogprobRecorder, compressionRatio } = await import(new URL('../src/engine/decoding.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-5) => Math.abs(a - b) < e;
const logits = (...rows) => rows.map((r) => ({ data: Float32Array.from(r) }));
const lse = (r) => { const m = Math.max(...r); return m + Math.log(r.reduce((s, x) => s + Math.exp(x - m), 0)); };

// ---- uniform logits: every token has log-probability -ln(V)
{
  const V = 4, flat = [0, 0, 0, 0];
  const rec = new TokenLogprobRecorder(3, 2, 1);
  rec._call([[10n, 11n]], logits(flat)); // prompt only: nothing chosen yet
  rec._call([[10n, 11n, 1n]], logits(flat)); // token 1 chosen at the first step
  const [avg] = rec.finish([[10n, 11n, 1n, 2n]]); // the last token is only known at the end
  ok(near(avg, -Math.log(V)), 'uniform distribution: average log-probability is -ln(vocab size)');
  ok(rec.count[0] === 2, 'both chosen tokens were counted (one in _call, the last in finish)');
}

// ---- a token is scored against the distribution from the step BEFORE it was chosen, not the one after
{
  const first = [5, 0, 0, 0], second = [0, 9, 0, 0];
  const rec = new TokenLogprobRecorder(3, 1, 1);
  rec._call([[7n]], logits(first));
  rec._call([[7n, 0n]], logits(second)); // token 0 was chosen under `first`
  ok(near(rec.sum[0], first[0] - lse(first)), 'the chosen token is scored with the saved previous distribution');
  const [avg] = rec.finish([[7n, 0n, 1n]]); // token 1 was chosen under `second`
  ok(near(avg, (first[0] - lse(first) + second[1] - lse(second)) / 2) && rec.count[0] === 2, 'finish() scores the final token against the last saved distribution');
}

// ---- eos ends the count: later steps and finish() no longer add to the sum
{
  const eos = 3, rec = new TokenLogprobRecorder(eos, 1, 1);
  const d = [1, 2, 3, 4];
  rec._call([[0n]], logits(d));
  rec._call([[0n, BigInt(eos)]], logits(d));
  const before = rec.sum[0];
  rec._call([[0n, BigInt(eos), 1n]], logits([9, 0, 0, 0]));
  const [avg] = rec.finish([[0n, BigInt(eos), 1n, 2n]]);
  ok(rec.done[0] === 1 && rec.sum[0] === before && rec.count[0] === 1, 'after the end-of-text token nothing more is scored');
  ok(near(avg, d[eos] - lse(d)), 'the average covers the eos token itself');
}

// ---- no tokens chosen: 0, not NaN
{
  const rec = new TokenLogprobRecorder(3, 2, 2);
  const out = rec.finish([[1n, 2n], [1n, 2n]]);
  ok(out.length === 2 && out.every((v) => v === 0), 'nothing generated gives 0 for every row of the batch');
}

// ---- batch rows are scored independently
{
  const rec = new TokenLogprobRecorder(3, 1, 2);
  const a = [4, 0, 0, 0], b = [0, 0, 0, 4];
  rec._call([[0n], [0n]], logits(a, b));
  rec._call([[0n, 0n], [0n, 0n]], logits(a, b)); // row 0 chose the likely token, row 1 the unlikely one
  const [x, y] = rec.finish([[0n, 0n], [0n, 0n]]);
  ok(x > y && near(x, a[0] - lse(a)) && near(y, b[0] - lse(b)), 'each batch row keeps its own average (likely choice scores higher)');
}

// ---- temperature: the library divided logits by it, the recorder multiplies back
{
  const T = 0.5, raw = [1, 2, 0, 0], divided = raw.map((x) => x / T);
  const rec = new TokenLogprobRecorder(3, 1, 1, T);
  rec._call([[0n]], logits(divided));
  rec._call([[0n, 1n]], logits(divided));
  ok(near(rec.sum[0], raw[1] - lse(raw)), 'with a sampling temperature the log-probabilities match the undivided logits');
}

// ---- compressionRatio
ok(await compressionRatio('short text') === 1, 'text under 20 bytes gives exactly 1');
const loopy = await compressionRatio('the the the the the the the the the the the the the the the the the the the the');
ok(loopy > 2.4, `a runaway repetition compresses far past Whisper's 2.4 retry limit (${loopy.toFixed(1)})`);
const prose = await compressionRatio('The committee reviewed the quarterly budget, argued about travel costs, and finally postponed the vote until Thursday afternoon.');
ok(prose < 2.4, `ordinary prose stays under the retry limit (${prose.toFixed(2)})`);
ok(await compressionRatio('the the the the the the the the the the the the the the the the the the the the') === loopy, 'the ratio is deterministic');

console.log(`\n${pass} checks passed`);
