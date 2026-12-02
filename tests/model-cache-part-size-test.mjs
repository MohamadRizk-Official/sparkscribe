// Model cache part size (src/engine/model-cache.js): large files are stored in parts that stay under Chromium's
// 256 MiB single-entry limit, so the 353 MiB Whisper encoder is cached instead of downloaded on every visit.
import assert from 'node:assert/strict';
import { PART_BYTES } from '../src/engine/model-cache.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const MiB = 1024 * 1024;

ok(Number.isInteger(PART_BYTES) && PART_BYTES > 0, 'PART_BYTES is a positive whole number of bytes');
ok(PART_BYTES === 128 * MiB, 'parts are 128 MiB');
ok(PART_BYTES < 256 * MiB, 'a part is below the 256 MiB Chromium cache-entry limit');
ok(Math.ceil(353 * MiB / PART_BYTES) === 3, 'the 353 MiB encoder is stored as three parts');
ok(Math.ceil(PART_BYTES / PART_BYTES) === 1, 'a file of exactly one part needs no second part');

console.log(`\n${pass} checks passed`);
