// Library search refinements migration (read-only): search_library stays a security invoker function with a pinned search_path, caps the query and page size, re-applies its grants after the drop, and the Notes index leaves out generic "Speaker N" labels. Static text check of 20261009020000_phase4_search_refinements.sql.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const sql = readFileSync(new URL('../supabase/migrations/20261009020000_phase4_search_refinements.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
const header = sql.match(/create function public\.search_library[\s\S]*?\bas \$\$/)[0];

// ---- the function is replaced, with one more output column
ok(/drop function public\.search_library\(text, integer, integer\);/.test(sql), 'the old three-argument function is dropped first (an output column was added)');
ok(sql.indexOf('drop function public.search_library') < sql.indexOf('create function public.search_library'), '…and only then created again');
ok(/p_query text, p_limit integer default 10, p_offset integer default 0/.test(header), 'the arguments and defaults are unchanged: query, limit 10, offset 0');
ok(/hits jsonb, partial boolean\s*\)/.test(header), 'the new last output column is partial (boolean)');

// ---- it runs as the signed-in person, so row-level security applies
ok(/security invoker/.test(header) && !/security definer/.test(header), 'search_library is security invoker, never definer');
ok(/set search_path = ''/.test(header) && /\bstable\b/.test(header), 'it is stable and pins an empty search_path');
ok(/\(select auth\.uid\(\)\) as uid/.test(sql), 'rows are matched against the caller (auth.uid()) in the query itself');
ok((sql.match(/t\.user_id = p\.uid/g) || []).length >= 3 && /i\.user_id = p\.uid/.test(sql), 'recordings and Notes are both filtered to the caller');

// ---- limits on input
ok((sql.match(/left\(btrim\(coalesce\(p_query, ''\)\), 200\)/g) || []).length >= 3, 'the query text is trimmed and cut to 200 characters everywhere it is used');
ok(/char_length\(btrim\(coalesce\(p_query, ''\)\)\) >= 2 as ok/.test(sql), 'a query shorter than 2 characters matches nothing');
ok(/limit least\(greatest\(coalesce\(p_limit, 10\), 1\), 50\)/.test(sql), 'the page size is between 1 and 50');
ok(/offset greatest\(coalesce\(p_offset, 0\), 0\)/.test(sql), 'a negative offset counts as 0');
ok(/replace\(replace\(replace\(left\(btrim\(coalesce\(p_query, ''\)\), 200\), '\\', '\\\\'\), '%', '\\%'\), '_', '\\_'\)/.test(sql), 'LIKE characters in the title pattern are escaped');

// ---- the "any of the words" fallback is only used when no line had all of them
ok(/replace\(websearch_to_tsquery[^;]*?::text, ' & ', ' \| '\)/.test(sql), 'the fallback query is the same words joined with OR');
ok(/th\.cnt = 0 and seg\.has_segments/.test(sql) && /th\.cnt = 0 and not seg\.has_segments/.test(sql), 'the fallback reads lines only when the exact search found none (both stored shapes)');
ok(/coalesce\(th\.cnt, 0\) = 0 and ta\.hits is not null/.test(sql), 'partial is true only when the fallback produced the lines');
ok((sql.match(/z\.rn <= 3/g) || []).length === 2 && /w\.ord <= 2/.test(sql), 'at most 3 transcript lines and 2 Notes lines come back');

// ---- grants
ok(/revoke execute on function public\.search_library\(text, integer, integer\) from public, anon;/.test(sql), 'anonymous callers cannot run it');
ok(/grant execute on function public\.search_library\(text, integer, integer\) to authenticated;/.test(sql), 'signed-in users can (grants are re-applied after the drop)');

// ---- Notes index
const trigger = sql.match(/create or replace function public\.set_notes_search[\s\S]*?\$\$;/)[0];
ok(/set search_path = ''/.test(trigger), 'the Notes search trigger function pins its search_path');
ok(/'Speaker \\d\+', ' ', 'g'/.test(trigger), 'generic "Speaker N" labels are removed before indexing Notes');
ok(/new\.kind = 'notes' and new\.status = 'ready' and new\.content is not null/.test(trigger) && /new\.search_tsv := null;/.test(trigger), 'only ready Notes are indexed; anything else clears the index');
ok(/update public\.transcription_insights\s+set search_tsv/.test(sql) && /where kind = 'notes' and status = 'ready' and content is not null;/.test(sql), 'existing ready Notes are re-indexed in the same migration');
ok(!/\b(drop table|truncate|delete from)\b/i.test(sql), 'no table is dropped or emptied');

console.log(`\n${pass} checks passed`);
