-- 0045 upgrade (v4 Create image, Part 1): books shaped like live are made on a database with 0001 to 0044, then 0045
-- is applied in the same session, in one transaction as the live apply does.
-- Proof (a) of the plan: each replaced function, old and new, on the same rows. K1: every text of the word corpus
-- as a saved version, some with a draft, a 07 run and marks. K2: an AI draft and book parts. K3: no chapters.
-- K4: a figure line that was saved BEFORE 0045 (none is live): its saved count stays, only a new save counts anew.
-- After: every row of the 43 tables is byte-equal, the keys do not move, and of the old schema only 5 function
-- bodies and one check change.
-- The old pure functions are kept as pg_temp.old_*, so old and new run side by side on 20,000 made-up texts too.
-- Run from the repo root: supabase/tests/sql/run.sh t0045_up.sql
\ir helpers.sql
\set fx `cat "$(git rev-parse --show-toplevel)/tests/fixtures/figure-words.json"`
select set_config('kdp.fx', :'fx', false) is not null as fx_loaded \gset

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set K4 '''b0000000-0000-4000-8000-000000000004'''

select pg_temp.chk('before: the database stops at 0044 (no md_figure_count)', to_regclass('public.book_aplus') is not null and to_regproc('public.md_figure_count') is null);

create function pg_temp.is(name text, got text, want text) returns text language sql as $$
  select pg_temp.chk(name, got is not distinct from want, got) $$;
create function pg_temp.fx(k text) returns table (n bigint, c jsonb) language sql as $$
  select o, e from jsonb_array_elements(current_setting('kdp.fx')::jsonb -> k) with ordinality x(e, o) $$;
create function pg_temp.rows_md5(t text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select count(*) || %L || coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x', ' ', chr(10), '-', t) into r;
  return r;
end $$;
-- The schema as text: functions with their body, comment, rights, volatility and settings; policies, triggers, columns, checks, tables.
create function pg_temp.schema_lines() returns table (line text) language sql stable as $$
  select 'function ' || p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  union all select 'facts ' || p.oid::regprocedure || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(p.proconfig::text, '-') || ' ' || p.proowner::regrole || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '-')
      || ' ' || coalesce(obj_description(p.oid, 'pg_proc'), '-')
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  union all select 'policy ' || p.tablename || ' ' || p.policyname || ' ' || md5(p::text) from pg_policies p where p.schemaname in ('public', 'storage')
  union all select 'trigger ' || pg_get_triggerdef(g.oid) || ' ' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = 'public'::regnamespace and not g.tgisinternal
  union all select 'column ' || a.attrelid::regclass || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-')
    from pg_attribute a join pg_class c on c.oid = a.attrelid left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  union all select 'constraint ' || k.conrelid::regclass || ' ' || k.conname || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated from pg_constraint k where k.connamespace = 'public'::regnamespace and k.conrelid <> 0
  union all select 'index ' || i.indexdef from pg_indexes i where i.schemaname = 'public'
  union all select 'table ' || c.relname || ' ' || c.relrowsecurity || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '-') || ' ' || coalesce(obj_description(c.oid, 'pg_class'), '-')
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' $$;
-- outline_json and metadata_json without what 0045 adds, and without the clock.
create function pg_temp.outline_old(j jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(c || jsonb_build_object('sections', (select coalesce(jsonb_agg(s - 'figures' - 'draft_figures' order by so), '[]'::jsonb) from jsonb_array_elements(c -> 'sections') with ordinality y(s, so))) order by co), '[]'::jsonb)
    from jsonb_array_elements(j) with ordinality x(c, co) $$;
create function pg_temp.meta_old(j jsonb) returns jsonb language sql immutable as $$ select (j #- '{ai,figures_ai}') - 'now' $$;
create function pg_temp.keys(b uuid) returns text language sql stable as $$
  select concat_ws(' | ', coalesce(public.format_key(b), '-'), coalesce(public.epub_key(b), '-'), coalesce(public.cover_key(b), '-'), coalesce(public.qc_inputs_key(b), '-')) $$;
grant execute on all functions in schema pg_temp to public;

-- ── The old functions stay as pg_temp.old_* ──
select replace(pg_get_functiondef(to_regprocedure('public.' || f)), 'FUNCTION public.', 'FUNCTION pg_temp.old_')
  from unnest(array['md_word_count(text)', 'write_join(text,text)', 'qc_rule_ok(text)']) f \gexec

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A);
insert into public.books (id, user_id, title) values (:K1, :A, 'Chair Yoga'), (:K2, :A, 'Second'), (:K3, :A, 'Third'), (:K4, :A, 'Fourth');
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;
insert into public.book_formats (book_id, user_id) select id, user_id from public.books;
create function pg_temp.sid(i bigint) returns uuid language sql immutable as $$ select md5('s' || i)::uuid $$;
create function pg_temp.vid(i bigint) returns uuid language sql immutable as $$ select md5('v' || i)::uuid $$;
create temp table texts as
  select row_number() over (order by k, n) as i, c ->> 'text' as t, (c ->> 'words')::int as words, k = 'figures' as fig, coalesce((c ->> 'old')::int, (c ->> 'words')::int) as old
    from (select 'a' as k, n, c from pg_temp.fx('plain') union all select 'b', n, c from pg_temp.fx('not_figures')) x;
insert into public.chapters (id, user_id, book_id, position, kind, title) values
  ('c0000000-0000-4000-8000-000000000001', :A, :K1, 1, 'intro', 'Introduction'), ('c0000000-0000-4000-8000-000000000002', :A, :K1, 2, 'chapter', 'One'),
  ('c0000000-0000-4000-8000-000000000003', :A, :K1, 3, 'chapter', 'Two'), ('c0000000-0000-4000-8000-000000000004', :A, :K1, 4, 'chapter', 'Three'),
  ('c0000000-0000-4000-8000-000000000008', :A, :K1, 5, 'chapter', 'Four'), ('c0000000-0000-4000-8000-000000000005', :A, :K1, 6, 'conclusion', 'Conclusion'), ('c0000000-0000-4000-8000-000000000006', :A, :K2, 1, 'chapter', 'One'),
  ('c0000000-0000-4000-8000-000000000007', :A, :K4, 1, 'chapter', 'One');
-- One text in the Introduction, one in the Conclusion, 11 in each of the 4 chapters (the caps of 0016).
insert into public.sections (id, user_id, chapter_id, position, title)
  select pg_temp.sid(i), :A, ('c0000000-0000-4000-8000-00000000000' || case i when 1 then 1 when 2 then 5 else (array[2, 3, 4, 8])[1 + i % 4] end)::uuid, 1 + i / 4, 'S' || i from texts;
insert into public.sections (id, user_id, chapter_id, position, title) values
  (pg_temp.sid(900), :A, 'c0000000-0000-4000-8000-000000000006', 1, 'AI draft'), (pg_temp.sid(901), :A, 'c0000000-0000-4000-8000-000000000006', 2, 'Empty'),
  (pg_temp.sid(902), :A, 'c0000000-0000-4000-8000-000000000007', 1, 'A figure from before');
insert into public.section_versions (id, user_id, section_id, version_no, content, source) select pg_temp.vid(i), :A, pg_temp.sid(i), 1, t, 'manual' from texts;
insert into public.section_versions (id, user_id, section_id, version_no, content, source) values
  (pg_temp.vid(900), :A, pg_temp.sid(900), 1, 'Some AI text here.', 'generate'), (pg_temp.vid(902), :A, pg_temp.sid(902), 1, E'Sit tall.\n\n{{figure:a.x}}', 'manual');
update public.sections s set current_version_id = v.id, status = 'final' from public.section_versions v where v.section_id = s.id;
insert into public.section_drafts (section_id, user_id, content, base_version_id) select pg_temp.sid(i), :A, 'Draft: ' || t, pg_temp.vid(i) from texts where i % 3 = 0;
update public.book_parts set enabled = true where book_id = :K2 and kind in ('dedication', 'preface');
insert into public.book_part_versions (user_id, part_id, version_no, content, source) select :A, id, 1, 'For Sam and all.', 'ai_draft' from public.book_parts where book_id = :K2 and kind = 'preface';
:ASA
insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style)
  select b, public.qc_versions(b), public.qc_inputs_key(b), '{"items": [{"g": 5, "rule": "emoji", "key": "k", "message": "M", "quote": "", "section_id": null, "version_id": null, "start": null, "end": null}], "more": {}, "sources": [], "notes": {"unsaved": 0, "running": 0}}', 1, 1, 'classic'
    from unnest(array[:K1, :K2]::uuid[]) b;
insert into public.qc_dismissed (book_id, rule, issue_key, label) select :K1, r, 'k', 'L' from unnest(array['emoji', 'length', 'under_target', 'verify_mark', 'promise_drift']) r;
:OWNER

-- ── Before ──
select pg_temp.chk('before: the saved counts of the corpus are the fixture''s', (select bool_and(v.word_count = x.old) and count(*) = 46 from texts x join public.section_versions v on v.id = pg_temp.vid(x.i)),
  (select count(*) || ' ' || coalesce(string_agg(x.t || ' ' || v.word_count, ' / ') filter (where v.word_count <> x.old), '') from texts x join public.section_versions v on v.id = pg_temp.vid(x.i)));
create temp table snap as select c.relname::text as t, pg_temp.rows_md5(c.relname::text) as v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
create temp table schema0 as select line from pg_temp.schema_lines();
create temp table json0 as select b.id, public.outline_json(b.id) as o, public.metadata_json(b.id) - 'now' as m, pg_temp.keys(b.id) as k, (public.qc_json(b.id) - 'now') #- '{data,now}' as q from public.books b;
select pg_temp.chk('before: there is something to compare', (select count(*) = 4 and sum(jsonb_array_length(o)) = 8 and bool_and(m is not null) from json0)
  and (select count(*) = 48 from public.section_versions) and (select count(*) = 15 from public.section_drafts) and (select count(*) = 5 from public.qc_dismissed));

-- ── Apply 0045, in one transaction ──
begin;
\ir ../../migrations/0045_figures.sql
commit;

-- ── After: the rows and the keys ──
select pg_temp.chk('after: every row of the 43 tables is byte-equal, saved word counts and dates too', (select count(*) = 43 and bool_and(v = pg_temp.rows_md5(t)) from snap), (select string_agg(t, ', ') from snap where v <> pg_temp.rows_md5(t)));
select pg_temp.chk('after: format_key, epub_key, cover_key and qc_inputs_key of each book are equal', (select count(*) = 4 and bool_and(k = pg_temp.keys(id)) from json0));
select pg_temp.chk('after: qc_json of each book is equal', (select bool_and(q = (public.qc_json(id) - 'now') #- '{data,now}') from json0));

-- ── After: the schema ──
create temp table gone as select line from schema0 except select line from pg_temp.schema_lines();
create temp table added as select line from pg_temp.schema_lines() except select line from schema0;
select pg_temp.is('after: of the old schema only 5 function bodies and one check moved', (select string_agg(regexp_replace(line, '^(function [a-z_]+|constraint [a-z_.]+ [a-z_]+).*$', '\1'), ', ' order by line) from gone),
  'constraint qc_dismissed qc_dismissed_rule_check, function md_word_count, function metadata_json, function outline_json, function qc_rule_ok, function write_join');
select pg_temp.is('after: new are those 6, and md_figure_count with its rights', (select string_agg(regexp_replace(line, '^((function|facts) [a-z_]+|constraint [a-z_.]+ [a-z_]+).*$', '\1'), ', ' order by line) from added),
  'constraint qc_dismissed qc_dismissed_rule_check, facts md_figure_count, function md_figure_count, function md_word_count, function metadata_json, function outline_json, function qc_rule_ok, function write_join');
select pg_temp.is('after: owner, rights, volatility, search_path and comment of the 5 are as they were', (select count(*)::text from schema0 s join pg_temp.schema_lines() n using (line)
  where line ~ '^facts (md_word_count|metadata_json|outline_json|qc_rule_ok|write_join)\('), '5');
select pg_temp.chk('after: the check is validated on the old marks', (select convalidated from pg_constraint where conname = 'qc_dismissed_rule_check'));

-- ── Proof (a): old and new on the same rows ──
select pg_temp.chk('outline_json: equal without the 2 new keys (3 books with no figure)', (select count(*) = 3 and bool_and(o = pg_temp.outline_old(public.outline_json(id))) from json0 where id <> :K4));
select pg_temp.chk('outline_json: the 2 new keys are the only difference, and they are there', (select bool_and(s ?& array['figures', 'draft_figures']) and count(*) = 49 from json0, jsonb_array_elements(public.outline_json(id)) c, jsonb_array_elements(c -> 'sections') s));
select pg_temp.is('outline_json: with no figure line, figures is 0 and draft_figures is 0 or null', (select string_agg(distinct concat_ws('/', s ->> 'figures', (s -> 'draft_figures')::text), ' ')
  from json0, jsonb_array_elements(public.outline_json(id)) c, jsonb_array_elements(c -> 'sections') s where id <> :K4), '0/0 0/null');
select pg_temp.chk('metadata_json: equal without figures_ai (all 4 books)', (select count(*) = 4 and bool_and(m = pg_temp.meta_old(public.metadata_json(id))) from json0));
select pg_temp.is('metadata_json: figures_ai is 0 where there is no figure', (select string_agg(distinct public.metadata_json(id) #>> '{ai,figures_ai}', ',') from json0 where id <> :K4), '0');
select pg_temp.chk('md_word_count: old = new = saved on every version, draft and part version without a figure', (select count(*) = 63 and bool_and(pg_temp.old_md_word_count(content) = public.md_word_count(content) and coalesce(wc, public.md_word_count(content)) = public.md_word_count(content))
  from (select content, word_count as wc from public.section_versions where id <> pg_temp.vid(902) union all select content, null from public.section_drafts union all select content, word_count from public.book_part_versions) x),
  (select count(*)::text from (select content from public.section_versions where id <> pg_temp.vid(902) union all select content from public.section_drafts union all select content from public.book_part_versions) x));
select pg_temp.chk('md_word_count: old = new on the whole corpus without figures, and on null', (select count(*) = 46 and bool_and(pg_temp.old_md_word_count(t) = public.md_word_count(t) and public.md_word_count(t) = words) from texts)
  and pg_temp.old_md_word_count(null) = public.md_word_count(null));
select pg_temp.chk('md_word_count: on the figure cases old says "old" and new says "words"', (select count(*) = 16 and bool_and(pg_temp.old_md_word_count(c ->> 'text') = (c ->> 'old')::int and public.md_word_count(c ->> 'text') = (c ->> 'words')::int
    and (c ->> 'old')::int = (c ->> 'words')::int + (c ->> 'figures')::int) from pg_temp.fx('figures')),
  (select string_agg(c ->> 'name' || ' ' || pg_temp.old_md_word_count(c ->> 'text'), ', ') from pg_temp.fx('figures') where pg_temp.old_md_word_count(c ->> 'text') <> (c ->> 'old')::int));

-- 20,000 made-up texts of up to 24 pieces: Markdown marks, line ends, whole, broken and glued tokens.
select setseed(0.45) \g /dev/null
create temp table made as
  select i, (select string_agg((array['word', 'Sit', 'tall.', '*star*', '**bold**', '[Verify: no source]', '- ', '* ', '1. ', '2) ', '## ', '####### ', E'\n', E'\n', E'\n\n', E'\r\n', ' ', ' ', E'\t', E'\f', '—', 'é', chr(160), '{{', '}}',
      '{{figure:a.eyJ', '{{figure:a.eyJ2IjoxfQ}}', '{{figure:m.x_-9}}', E'\n{{figure:a.x}}\n', E'\n\n{{figure:m.x}}\n\n', '{{figure:a.x=}}', '{{figure:A.x}}'])[1 + floor(random() * 32)::int], '' order by k)
    from generate_series(1, 1 + i % 24) k where i > 0) as t
  from generate_series(1, 20000) i;
select pg_temp.chk('made-up texts: enough with a figure line and enough without', (select count(*) filter (where public.md_figure_count(t) > 0) > 4000 and count(*) filter (where public.md_figure_count(t) = 0) > 4000 and count(distinct t) > 15000 from made),
  (select count(*) filter (where public.md_figure_count(t) > 0) || ' ' || count(distinct t) from made));
select pg_temp.chk('made-up texts: without a figure line, old = new, always', (select bool_and(pg_temp.old_md_word_count(t) = public.md_word_count(t)) from made where public.md_figure_count(t) = 0));
select pg_temp.chk('made-up texts: new = old minus the figure lines, always', (select bool_and(public.md_word_count(t) = pg_temp.old_md_word_count(t) - public.md_figure_count(t)) from made),
  (select quote_literal(t) || ' ' || pg_temp.old_md_word_count(t) || ' ' || public.md_word_count(t) || ' ' || public.md_figure_count(t) from made where public.md_word_count(t) <> pg_temp.old_md_word_count(t) - public.md_figure_count(t) limit 1));
select pg_temp.chk('made-up texts: figures of a and m add up to all', (select bool_and(public.md_figure_count(t) = public.md_figure_count(t, 'a') + public.md_figure_count(t, 'm')) from made));
-- The base ends in a figure line: its last line, as write_join reads it.
create function pg_temp.ends_fig(t text) returns boolean language sql immutable as $$ select public.md_figure_count(substring(rtrim(t, E' \t\n\r') from '[^\n]*$')) = 1 $$;
select pg_temp.chk('write_join: old = new when the text does not end in a figure line', (select count(*) > 10000 and bool_and(pg_temp.old_write_join(a.t, b.t) = public.write_join(a.t, b.t)) from made a join made b on b.i = 20001 - a.i where not pg_temp.ends_fig(a.t)));
select pg_temp.chk('write_join: after a figure line, always a new paragraph and never one figure less', (select count(*) > 1000 and bool_and(public.write_join(a.t, 'Now breathe.') = rtrim(a.t, E' \t\n\r') || E'\n\nNow breathe.' and public.md_figure_count(public.write_join(a.t, 'Now breathe.')) >= public.md_figure_count(a.t))
  from made a where pg_temp.ends_fig(a.t)));
select pg_temp.is('qc_rule_ok: old and new differ on the 6 new ids only', (select string_agg(r, ',' order by r) from (select unnest(array['figure_no_source', 'figure_empty_label', 'figure_alt', 'figure_label_long', 'figure_many', 'figure_unreadable',
    'not_final', 'emoji', 'length', 'part_empty', 'part_not_final', 'part_blanks', 'part_no_sources', 'promise_drift', 'figure', '', null]) as r union all select distinct word from (select unnest(regexp_split_to_array(t, '\s+')) as word from made limit 5000) w) x
  where pg_temp.old_qc_rule_ok(r) is distinct from public.qc_rule_ok(r)), 'figure_alt,figure_empty_label,figure_label_long,figure_many,figure_no_source,figure_unreadable');

-- ── K4: a figure line saved before 0045 ──
select pg_temp.is('K4: the saved count stays 3 (2 words and the old extra one)', (select word_count::text from public.section_versions where id = pg_temp.vid(902)), '3');
select pg_temp.is('K4: outline_json has the figure and the saved count', (select (s ->> 'figures') || ' ' || (s ->> 'words') from jsonb_array_elements(public.outline_json(:K4)) c, jsonb_array_elements(c -> 'sections') s), '1 3');
:ASA
select pg_temp.is('K4: the next save counts 2', public.save_version(pg_temp.sid(902), E'Sit tall.\n\n{{figure:a.x}} ', pg_temp.vid(902)) ->> 'word_count', '2');
select pg_temp.is('K1: the next save of a text without a figure counts as before', public.save_version(pg_temp.sid(2), 'Four words are here.', pg_temp.vid(2)) ->> 'word_count', '4');
select pg_temp.expect('an old mark can still be taken back and set again', format('with d as (delete from public.qc_dismissed where book_id = %L and rule = ''emoji'' returning 1) select * from d', :K1), 'OK 1');
select pg_temp.expect('...set again', format('insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, ''emoji'', ''k'', ''L'')', :K1), 'OK 1');
:OWNER
