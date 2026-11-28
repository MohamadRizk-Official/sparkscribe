// ownGpuDevice (src/engine/gpu-device.js): the GPU device of its own that the second speaker model and the word timing
// use, with the browser's GPU replaced by a stand-in. Checks what is asked of the adapter, and the "no GPU" answers.
//   node tests/gpu-device-test.mjs
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const { ownGpuDevice } = await import(new URL('../src/engine/gpu-device.js', import.meta.url).href);

// no navigator at all (it only runs inside the transcription worker, where `self` exists)
globalThis.self = {};
ok(await ownGpuDevice() === null, 'no navigator: no device');
globalThis.self = { navigator: {} };
ok(await ownGpuDevice() === null, 'no WebGPU: no device');
globalThis.self = { navigator: { gpu: { requestAdapter: async () => null } } };
ok(await ownGpuDevice() === null, 'WebGPU without an adapter: no device');

// an adapter: the device is asked for every feature and every numeric limit
let asked = null;
const device = { destroyed: false, destroy() { this.destroyed = true; } };
const adapter = {
  features: new Set(['shader-f16', 'timestamp-query']),
  limits: { maxBufferSize: 4294967296, maxStorageBufferBindingSize: 2147483644, vendor: 'text', flag: true, maxBindGroups: 4 },
  requestDevice: async (opts) => { asked = opts; return device; },
};
globalThis.self = { navigator: { gpu: { requestAdapter: async () => adapter } } };
const got = await ownGpuDevice();
ok(got === device, 'the device from the adapter is returned');
ok(JSON.stringify(asked.requiredFeatures) === JSON.stringify(['shader-f16', 'timestamp-query']), 'every feature the adapter offers is requested');
ok(asked.requiredLimits.maxBufferSize === 4294967296 && asked.requiredLimits.maxBindGroups === 4, 'numeric limits are requested at the adapter\'s own values');
ok(!('vendor' in asked.requiredLimits) && !('flag' in asked.requiredLimits), 'limits that are not numbers are left out');
ok(Object.keys(asked.requiredLimits).length === 3, 'exactly the numeric limits are asked for');

// each call asks again and gets a device of its own
let n = 0;
globalThis.self = { navigator: { gpu: { requestAdapter: async () => ({ features: [], limits: {}, requestDevice: async () => ({ id: ++n }) }) } } };
const a = await ownGpuDevice(), b = await ownGpuDevice();
ok(a.id === 1 && b.id === 2, 'every call returns a new device (the caller destroys it afterwards)');

// a failing adapter request is not hidden
globalThis.self = { navigator: { gpu: { requestAdapter: async () => ({ features: [], limits: {}, requestDevice: async () => { throw new Error('lost'); } }) } } };
let err = null; try { await ownGpuDevice(); } catch (e) { err = e; }
ok(err?.message === 'lost', 'an error from requestDevice reaches the caller, who falls back to the processor');

console.log(`\n${pass} checks passed`);
