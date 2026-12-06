// Which second-model step file is used and fetched ahead (src/engine/nemotron-files.js): enoughMemory, nemotronGpuSteps and nemotronFilesFor for different devices, half-precision support and amounts of memory.
import assert from 'node:assert/strict';
const N = await import(new URL('../src/engine/nemotron-files.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const kinds = (steps) => steps.map((s) => s[2]).join(',');
const names = (files) => files.map((f) => (Array.isArray(f[0]) ? `[${f.length} sources]` : f[0].split('/').pop())).join(' ');

ok(N.enoughMemory(undefined) === true, 'unknown memory is assumed to be enough');
ok(N.enoughMemory(4) === true && N.enoughMemory(8) === true, '4 GB or more is enough');
ok(N.enoughMemory(2) === false && N.enoughMemory(0.5) === false, 'under 4 GB is not enough');

ok(kinds(N.nemotronGpuSteps(true)) === 'fp16,fp16,fp32', 'half-precision GPU, 8 GB: both half-precision copies first, then the full-precision step');
ok(kinds(N.nemotronGpuSteps(false)) === 'fp32', 'no half-precision maths: only the full-precision step');
ok(kinds(N.nemotronGpuSteps(true, undefined, 4)) === 'fp16,fp16', 'with 4 GB only the half-precision copies are offered');
ok(kinds(N.nemotronGpuSteps(true, undefined, 2)) === '', 'under 4 GB no GPU step is offered');
ok(kinds(N.nemotronGpuSteps(false, undefined, 4)) === '', 'no half-precision maths and under 8 GB: no GPU step');
ok(N.nemotronGpuSteps(true, [['https://example.test/', ['a.onnx', 'x']]], 4).length === 1, 'the sources passed in replace the built-in ones');

ok(names(N.nemotronFilesFor('wasm', true)) === 'embed.onnx mel_filters.bin silence_embeds.bin step_int8.onnx', 'on the processor the 8-bit step is fetched, even if half precision is available');
ok(names(N.nemotronFilesFor('webgpu', true)) === 'embed.onnx mel_filters.bin silence_embeds.bin [2 sources]', 'a half-precision GPU fetches the half-precision step, with its alternatives');
ok(names(N.nemotronFilesFor('webgpu', false)) === 'embed.onnx mel_filters.bin silence_embeds.bin [1 sources]', 'a GPU without half precision fetches only the full-precision step');
ok(names(N.nemotronFilesFor('webgpu', false, 4)) === 'embed.onnx mel_filters.bin silence_embeds.bin step_int8.onnx', 'a GPU with no usable step falls back to the 8-bit file');
ok(N.nemotronFilesFor('webgpu', true, 2).at(-1)[0].endsWith('step_int8.onnx'), 'a computer with 2 GB uses the 8-bit file');
ok(Object.values(N.NEMOTRON_FILES).every(([name, sha]) => name && /^[0-9a-f]{64}$/.test(sha)), 'every file has a name and a SHA-256 hash');
ok(N.NEMOTRON_BASE.endsWith('/') && /resolve\/[0-9a-f]{40}\/$/.test(N.NEMOTRON_BASE), 'the base address is pinned to a full commit');

console.log(`\n${pass} checks passed`);
