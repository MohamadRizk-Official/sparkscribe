// Storage size wording (src/lib/audio-store.js fmtBytes): the "KB / MB / GB" text shown for stored recordings in Settings.
// Only the formatter is used, so no IndexedDB is needed (the module is loaded with a missing indexedDB).
import assert from 'node:assert/strict';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const { fmtBytes } = await import(new URL('../src/lib/audio-store.js', import.meta.url).href);

ok(fmtBytes(0) === '0 MB' && fmtBytes(NaN) === '0 MB' && fmtBytes() === '0 MB', 'nothing, NaN and no value all read "0 MB"');
ok(fmtBytes(1000) === '1 KB' && fmtBytes(250_000) === '250 KB', 'kilobytes are whole numbers');
ok(fmtBytes(1_000_000) === '1.0 MB', 'one million bytes is "1.0 MB"');
ok(fmtBytes(2_500_000) === '2.5 MB', 'under 10 MB keeps one decimal');
ok(fmtBytes(10_000_000) === '10 MB', 'from 10 MB up there is no decimal');
ok(fmtBytes(250_000_000) === '250 MB', 'hundreds of megabytes are whole numbers');
ok(fmtBytes(1_000_000_000) === '1.00 GB', 'a billion bytes is "1.00 GB"');
ok(fmtBytes(2_345_000_000) === '2.35 GB', 'gigabytes keep two decimals');
const units = [1, 999, 5e5, 1e6, 5e6, 5e7, 5e8, 1e9, 5e9].map(fmtBytes);
ok(units.every((s) => /^\d+(\.\d+)? (KB|MB|GB)$/.test(s)), 'every size reads as a number and a unit');
ok(fmtBytes(5e9).endsWith('GB') && fmtBytes(5e5).endsWith('KB'), 'the unit follows the size');

console.log(`\n${pass} checks passed`);
