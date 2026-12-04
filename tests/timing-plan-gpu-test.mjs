// Which word-timing model runs where (src/lib/timing-plan.js timingPlan): half precision on the GPU when it has shader-f16, full precision
// on the GPU when it does not, and the processor only when there is no usable GPU. Each case ends with the processor as the fallback.
import assert from 'node:assert/strict';
import { timingPlan } from '../src/lib/timing-plan.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const same = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };
const CPU = [['wasm', 'fp16']];

same(await timingPlan(null), CPU, 'no WebGPU at all: half precision on the processor');
same(await timingPlan(undefined), CPU, 'an undefined gpu is the same as none');
same(await timingPlan({ requestAdapter: async () => null }), CPU, 'WebGPU without an adapter: processor');
same(await timingPlan({ requestAdapter: async () => { throw new Error('denied'); } }), CPU, 'a failing requestAdapter is caught: processor');
same(await timingPlan({ requestAdapter: () => { return Promise.reject(new Error('x')); } }), CPU, 'a rejected adapter request is caught too');
same(await timingPlan({ requestAdapter: async () => ({ features: new Set(['shader-f16']) }) }), [['webgpu', 'fp16'], CPU[0]], 'shader-f16: half precision on the GPU, then the processor');
same(await timingPlan({ requestAdapter: async () => ({ features: new Set(['timestamp-query']) }) }), [['webgpu', 'fp32'], CPU[0]], 'a GPU without shader-f16: full precision on the GPU, then the processor');
same(await timingPlan({ requestAdapter: async () => ({}) }), [['webgpu', 'fp32'], CPU[0]], 'an adapter that lists no features is treated as lacking shader-f16');
const plan = await timingPlan({ requestAdapter: async () => ({ features: new Set(['shader-f16']) }) });
ok(plan.at(-1)[0] === 'wasm', 'the processor is always the last resort');
ok(plan.every((p) => p.length === 2), 'every entry is [device, precision]');

console.log(`\n${pass} checks passed`);
