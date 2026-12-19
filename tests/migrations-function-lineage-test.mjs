// Migrations (read-only): a function redefined by a later migration keeps its security mode (definer or invoker), and its pinned search_path, so a replacement can never quietly widen who it runs as. Also the search_library lineage: every redefinition stays security invoker. Static text check of supabase/migrations.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const strip = (t) => t.replace(/--.*$/gm, '');

const defs = new Map(); // name(args) -> [{ file, mode, pinned }]
for (const f of files) {
  const text = strip(readFileSync(new URL(f, dir), 'utf8'));
  for (const m of text.matchAll(/create\s+(?:or\s+replace\s+)?function\s+([a-z_]+\.[a-z_]+)\s*\(([\s\S]*?)\bas\s+\$[a-z_]*\$/gi)) {
    const header = m[0];
    const argTypes = (header.match(/\(([\s\S]*?)\)\s*returns/i)?.[1] || '').split(',').map((a) => a.trim().split(/\s+/).slice(1, 2).join(' ')).filter(Boolean).length;
    const key = `${m[1]}/${argTypes}`;
    const mode = /security\s+definer/i.test(header) ? 'definer' : 'invoker';
    (defs.get(key) || defs.set(key, []).get(key)).push({ file: f, mode, pinned: /set\s+search_path\s*=\s*''/i.test(header) });
  }
}
const repeated = [...defs].filter(([, v]) => v.length > 1);
ok(defs.size >= 25 && repeated.length >= 8, `there are functions defined more than once to compare (${repeated.length} of ${defs.size})`);

const flips = repeated.filter(([, v]) => new Set(v.map((d) => d.mode)).size > 1).map(([k, v]) => `${k}: ${v.map((d) => `${d.file.slice(0, 14)}=${d.mode}`).join(', ')}`);
ok(flips.length === 0, `no function changes between definer and invoker in a later migration${flips.length ? ' - changed: ' + flips.join('; ') : ''}`);
const unpinned = repeated.filter(([, v]) => v.some((d) => d.mode === 'definer' && !d.pinned) || (new Set(v.map((d) => d.pinned)).size > 1 && v.some((d) => d.mode === 'invoker'))).map(([k]) => k);
ok(unpinned.length === 0, `a redefinition never drops the pinned search_path${unpinned.length ? ' - dropped: ' + unpinned.join(', ') : ''}`);

// the library search lineage
const search = defs.get('public.search_library/3');
ok(search.length >= 3, `search_library is defined ${search.length} times, from the first library migration to the latest fix`);
ok(search.every((d) => d.mode === 'invoker' && d.pinned), 'every version is security invoker with an empty search_path (row-level security always applies)');
ok(search.map((d) => d.file).join() === [...search.map((d) => d.file)].sort().join(), 'the versions are in migration order');

// functions the browser can call must stay out of the definer group unless they were always there
const publicDefiners = [...defs].filter(([k, v]) => k.startsWith('public.') && v.every((d) => d.mode === 'definer')).map(([k]) => k.split('/')[0]);
ok(publicDefiners.length > 0 && publicDefiners.includes('public.billing_status') && publicDefiners.includes('public.ai_reserve'), `the public definer functions are the deliberate ones (${publicDefiners.join(', ')})`);
const invokers = ['public.library_list', 'public.library_stats', 'public.search_library'];
ok(invokers.every((n) => !publicDefiners.includes(n)), 'the Library functions are never definers');

console.log(`\n${pass} checks passed`);
