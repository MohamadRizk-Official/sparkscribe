// Library listing migration (read-only): library_list and library_stats stay security invoker with a pinned search_path, filter on the caller, clamp the page size and offset, and name the same five recording types everywhere. Static text check of 20261009010000_phase4_library_fixes.sql.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const sql = readFileSync(new URL('../supabase/migrations/20261009010000_phase4_library_fixes.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
const fn = (name) => sql.match(new RegExp(`create or replace function public\\.${name}\\([\\s\\S]*?\\n\\$\\$;`))[0];
const list = fn('library_list');
const stats = fn('library_stats');
const TYPES = "'lecture', 'meeting', 'interview', 'podcast', 'voice_message'";

for (const [name, text] of [['library_list', list], ['library_stats', stats], ['search_library', fn('search_library')]]) {
  ok(/security invoker/.test(text) && !/security definer/.test(text), `${name} is security invoker`);
  ok(/set search_path = ''/.test(text) && /\bstable\b/.test(text), `${name} is stable with an empty search_path`);
}
ok(!/\bgrant\b|\brevoke\b/i.test(sql), 'the replacements change no grants (same signatures as before)');

// ---- library_list
ok(/p_view text default 'all', p_type text default null, p_folder uuid default null, p_since timestamptz default null,\s*p_sort text default 'newest', p_limit integer default 24, p_offset integer default 0/.test(list), 'the arguments and their defaults');
ok(/t\.user_id = \(select auth\.uid\(\)\)/.test(list), 'only the caller\'s recordings are listed');
ok(/p_view is distinct from 'favorites' or t\.is_favorite/.test(list), "'favorites' is the only view that filters");
ok(/limit least\(greatest\(coalesce\(p_limit, 24\), 1\), 100\)/.test(list), 'the page size is between 1 and 100, default 24');
ok(/offset greatest\(coalesce\(p_offset, 0\), 0\)/.test(list), 'a negative or null offset counts as 0');
ok(/count\(\*\) over \(\) as total/.test(list), 'the total is counted over all matches, before the page is cut');
for (const sort of ['oldest', 'longest', 'shortest', 'az', 'recent']) ok(new RegExp(`p_sort = '${sort}'`).test(list), `sort "${sort}" is handled`);
ok(/p_sort = 'longest' then t\.duration_seconds end desc nulls last/.test(list) && /p_sort = 'shortest' then t\.duration_seconds end asc nulls last/.test(list), 'recordings without a duration sort last either way');
ok(/lower\(t\.title\) end asc/.test(list), 'A to Z ignores case');
ok(/coalesce\(t\.last_opened_at, t\.created_at\) end desc/.test(list), '"recent" falls back to the creation time');
ok(/t\.created_at desc\s+limit/.test(list), 'ties (and any unknown sort) fall back to newest first');
ok(list.includes(`not in (${TYPES})`) && list.includes(`pg.recording_type in (${TYPES})`), 'the five named types are spelled the same in the filter and in the result');
ok(/p_type = 'general' and \(t\.recording_type is null or/.test(list), "'general' includes recordings with no type");
ok(/not seg\.has_segments,/.test(list), 'coarse is a plain boolean (true without line-level segments)');
ok(/e ->> 'sp' <> 'Unknown'/.test(list) && /m\[1\] <> 'Unknown'/.test(list), 'Unknown is never counted as a speaker, for either stored shape');
ok(/left\(case when seg\.has_segments/.test(list) && /, 240\)/.test(list), 'the preview is cut to 240 characters');
ok(/kind = 'overview' and i\.status = 'ready'/.test(list) && /order by i\.updated_at desc limit 1/.test(list), 'the summary comes from the newest ready overview');
ok(/array\(select fi\.folder_id from public\.folder_items fi where fi\.transcription_id = pg\.id\)/.test(list), 'folder_ids lists every folder a recording is in');

// ---- library_stats
ok(/where t\.user_id = \(select auth\.uid\(\)\)/.test(stats) && /x\.user_id = \(select auth\.uid\(\)\)/.test(stats), 'stats count only the caller\'s recordings, including the per-type counts');
ok(/coalesce\(p_month_start, date_trunc\('month', now\(\)\)\)/.test(stats), 'this month starts at the given time, else the current month');
ok(/coalesce\(sum\(t\.duration_seconds\), 0\)::bigint/.test(stats), 'recordings without a duration add 0 seconds');
ok(stats.includes(`in (${TYPES}) then x.recording_type else 'general' end`), 'by_type counts unnamed types as general');
ok(/coalesce\(\(select jsonb_object_agg[\s\S]*?\), '\{\}'::jsonb\)/.test(stats), 'by_type is an empty object when there are no recordings');

console.log(`\n${pass} checks passed`);
