// extraOutputBytes and withExtraOutput (src/lib/onnx-output.js): the exact protobuf bytes appended to a model file to expose one more output, that appending twice changes nothing, and the original bytes are never modified.
import assert from 'node:assert/strict';
const { extraOutputBytes, withExtraOutput } = await import(new URL('../src/lib/onnx-output.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const f32 = extraOutputBytes('h', 1);
ok(JSON.stringify([...f32]) === JSON.stringify([58, 11, 98, 9, 10, 1, 104, 18, 4, 10, 2, 8, 1]), 'a float32 output named "h" encodes to the expected bytes');
ok(f32[0] === 58, 'it starts with field 7 (the graph) as a length-delimited entry');
const f16 = extraOutputBytes('hi', 10);
ok(f16.at(-1) === 10, 'the last byte is the element type (10 = float16)');
ok(f16.length === f32.length + 1, 'a longer name makes the entry exactly that much longer');
ok(extraOutputBytes('hi', 10).every((b, i) => b === f16[i]), 'the same inputs always give the same bytes');

const src = new Uint8Array([1, 2, 3]);
const out = withExtraOutput(src, 'x', 1);
ok(out.length === 3 + extraOutputBytes('x', 1).length, 'the new entry is appended after the original bytes');
ok(out[0] === 1 && out[1] === 2 && out[2] === 3, 'the original bytes come first, unchanged');
ok(src.length === 3, 'the input array is not modified');
ok(withExtraOutput(out, 'x', 1) === out, 'appending the same output again returns the same bytes');
ok(withExtraOutput(out, 'y', 1).length > out.length, 'a different output name is appended');
const fromBuffer = withExtraOutput(new ArrayBuffer(2), 'x', 1);
ok(fromBuffer instanceof Uint8Array && fromBuffer.length === 2 + extraOutputBytes('x', 1).length, 'a plain ArrayBuffer is accepted');

console.log(`\n${pass} checks passed`);
