-- 0042 upgrade (v3 stage 1, Part 1): rows shaped like live are made on a
-- database with 0001 to 0041, then 0042 is applied in the same session, inside
-- one transaction as the live apply does. Books: A's K1 (parts on, sources, a
-- cover, Print PDF, EPUB, DOCX, a 07 run), K2 (completed; changed since its
-- files), K3 (no pen name, no title, no 08), K4 (no text), B's KB.
-- After: every format_key, epub_key, cover_key, qc_inputs_key and every
-- updated_at is byte-identical, and so is every row of every old table. No old
-- function, policy, trigger, column, check or grant changes. Then: the old saves still
-- work on books without a 10, and filling, finishing and opening 10 moves no key.
-- Run: supabase/tests/sql/run.sh t0042_up.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set P2 '''e0000000-0000-4000-8000-000000000002'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set K4 '''b0000000-0000-4000-8000-000000000004'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''

select pg_temp.chk('before: the database stops before 0042 (39 tables, no book_metadata)',
  to_regclass('public.book_metadata') is null and (select count(*) = 39 from pg_tables where schemaname = 'public'));

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Mae Hale', 'Nora teaches chair yoga.'), (:P2, :A, 'Plato', null), (:PB, :B, 'Pen B', null);
insert into public.topics (id, user_id, name) values ('a2000000-0000-4000-8000-000000000001', :A, 'Chair yoga');
insert into public.books (id, user_id, topic_id, pen_name_id, title, subtitle, series_name, series_number, current_step, created_at) values
  (:K1, :A, 'a2000000-0000-4000-8000-000000000001', :P1, 'Chair Yoga for Seniors', 'Gentle moves', 'Easy Moves', 2, 9, '2026-11-01 10:00+00'),
  (:K2, :A, null, :P1, 'Second Book', null, null, null, 8, '2026-11-02 10:00+00'),
  (:K3, :A, null, null, null, null, null, null, 1, '2026-11-03 10:00+00'),
  (:K4, :A, null, :P2, 'No Text', 'Yet', null, null, 4, '2026-11-04 10:00+00'),
  (:KB, :B, null, :PB, 'B Book', 'B sub', null, null, 6, '2026-11-05 10:00+00');
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;
insert into public.positioning (book_id, user_id, one_sentence) values (:K1, :A, 'Yoga on a chair.');
insert into public.book_formats (book_id, user_id) select id, user_id from public.books where id <> :K3;
insert into public.user_settings (user_id, default_pen_name_id) values (:A, :P1);

create function pg_temp.give_text(b uuid) returns void language plpgsql as $$
declare u uuid; c uuid; s uuid; v uuid;
begin
  select user_id into u from public.books where id = b;
  insert into public.chapters (user_id, book_id, position, kind, title) values (u, b, 1, 'chapter', 'One') returning id into c;
  insert into public.sections (user_id, chapter_id, position, title, status) values (u, c, 1, 'Start', 'final') returning id into s;
  insert into public.section_versions (user_id, section_id, version_no, content, source) values (u, s, 1, 'Some text.', 'generate') returning id into v;
  update public.sections set current_version_id = v where id = s;
end $$;
select pg_temp.give_text(id) from public.books where id in (:K1, :K2, :KB) order by id \g /dev/null
insert into public.research_sources (user_id, book_id, kind, body, citation) values
  (:A, :K1, 'source', 'Body.', 'Smith, J. (2020). Chair yoga. https://example.com/a'), (:A, :K2, 'note', 'A note.', null);
insert into public.cover_blurbs (user_id, book_id, body, source) values (:A, :K1, 'AI blurb.', 'ai'), (:A, :K1, 'My blurb.', 'manual');

create function pg_temp.part(b uuid, k text) returns uuid language sql stable as $$
  select id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.save(b uuid, k text, t text) returns jsonb language sql as $$
  select public.save_part_version(pg_temp.part(b, k), t, (select current_version_id from public.book_parts where id = pg_temp.part(b, k))) $$;
create function pg_temp.export(b uuid, f text) returns text language plpgsql as $$
begin
  return pg_temp.err(format($f$insert into public.book_exports (user_id, book_id, format, include, parts, versions, page_count, settings_key, engine, created_at)
    values (%L, %L, %L, 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": true}',
            public.pdf_version_ids(%L), case when %L = 'pdf' then 54 end,
            case %L when 'pdf' then public.format_key(%L) when 'epub' then public.epub_key(%L) end,
            case %L when 'pdf' then 'typst 0.14.2 · t1' when 'epub' then 'epub3 · e1' end, clock_timestamp())$f$,
    (select user_id from public.books where id = b), b, f, b, f, f, b, b, f));
end $$;
create function pg_temp.run07(b uuid) returns text language sql as $$
  select pg_temp.err(format($q$insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style)
    values (%L, public.qc_versions(%L), public.qc_inputs_key(%L), '{"items": [], "more": {}, "sources": [], "notes": {"unsaved": 0, "running": 0}}', 1, 1, 'classic')$q$, b, b, b)) $$;
create function pg_temp.is(name text, got text, want text) returns text language sql as $$
  select pg_temp.chk(name, got is not distinct from want, got) $$;
-- Rows as text, for byte-identical before / after.
create function pg_temp.rows_md5(t text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select count(*) || %L || coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x', ' ', chr(10), '-', t) into r;
  return r;
end $$;
-- Every updated_at of a table, in the order of its rows.
create function pg_temp.times(t text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select coalesce(string_agg(updated_at::text, %L order by x::text), %L) from public.%I x', ',', '-', t) into r;
  return r;
end $$;
create function pg_temp.keys(b uuid) returns text language sql stable as $$
  select concat_ws(' | ', 'fk ' || coalesce(public.format_key(b), '-'), 'ek ' || coalesce(public.epub_key(b), '-'),
                   'ck ' || coalesce(public.cover_key(b), '-'), 'qk ' || coalesce(public.qc_inputs_key(b), '-')) $$;
create function pg_temp.marks(b uuid) returns text language sql stable as $$
  select concat_ws(' | ', 'pdf ' || coalesce((select changed::text from public.pdf_marks(b)), '-'), 'epub ' || coalesce((select changed::text from public.epub_marks(b)), '-'),
                   'docx ' || coalesce((select changed::text from public.export_badges() x where x.book_id = b), '-'), 'qc ' || coalesce((select current::text from public.qc_mark(b)), '-')) $$;
create function pg_temp.definers() returns text language sql stable as $$
  select count(*)::text from pg_proc where pronamespace = 'public'::regnamespace and prosecdef $$;
grant execute on all functions in schema pg_temp to public;

:ASA
select pg_temp.chk('setup: K1 dedication and About saved', (pg_temp.save(:K1, 'dedication', 'For Sam.') ->> 'created') = 'true'
  and (pg_temp.save(:K1, 'about_author', 'Nora teaches chair yoga.') ->> 'created') = 'true');
update public.book_parts set enabled = true, status = 'final' where book_id = :K1 and kind in ('dedication', 'about_author');
select pg_temp.is('setup: K1 ' || f, pg_temp.export(:K1, f), 'OK 1') from unnest(array['pdf', 'epub', 'docx']) f;
select pg_temp.is('setup: K1 cover', pg_temp.err(format($f$insert into public.cover_designs (book_id, fmt, layers, bg) values (%L, public.cover_fmt(%L), '[{"id": 1, "type": "text", "text": "Words"}]', '#FFFFFF')$f$, :K1, :K1)), 'OK 1');
select pg_temp.is('setup: K1 cover file', pg_temp.err(format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_px, height_px) values (%L, 'kindle', public.cover_key(%L), 'typst 0.14.2 · c1', 1600, 2560)$f$, :K1, :K1)), 'OK 1');
select pg_temp.is('setup: K1 07 run', pg_temp.run07(:K1), 'OK 1');
select pg_temp.is('setup: K2 ' || f, pg_temp.export(:K2, f), 'OK 1') from unnest(array['pdf', 'docx']) f;
:OWNER
select set_config('kdp.outline_approve', 'on', false) \g /dev/null
update public.books set outline_approved_at = now() where id = :K2;
select set_config('kdp.outline_approve', '', false) \g /dev/null
:ASA
select pg_temp.expect('setup: K2 is completed', format('select public.complete_book(%L)', :K2), 'OK 1');
:ASB
select pg_temp.is('setup: KB pdf', pg_temp.export(:KB, 'pdf'), 'OK 1');
:OWNER
-- One book changed since its files, so a mark that reads true must also stay true.
update public.books set subtitle = 'Changed since' where id = :K2;

-- ── Before ──
create temp table keys0 as select id, pg_temp.keys(id) as k, pg_temp.marks(id) as m, updated_at::text as at, status from public.books;
grant select on keys0 to public;
create temp table snap as
  select c.relname::text as t, pg_temp.rows_md5(c.relname::text) as v,
         case when exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'updated_at') then pg_temp.times(c.relname::text) end as at
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
create temp table order0 as select string_agg(id::text, ',' order by updated_at desc, id) as v from public.books;
create temp table def0 as select pg_temp.definers() as v;
-- The old schema as text: one line per function, policy, trigger, column, constraint, index and table grant.
create function pg_temp.schema_lines() returns table (line text) language sql stable as $$
  select 'function ' || p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '-')
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  union all select 'policy ' || p.tablename || ' ' || p.policyname || ' ' || md5(p::text) from pg_policies p where p.schemaname = 'public'
  union all select 'trigger ' || pg_get_triggerdef(g.oid) || ' ' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = 'public'::regnamespace and not g.tgisinternal
  union all select 'column ' || a.attrelid::regclass || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-')
    from pg_attribute a join pg_class c on c.oid = a.attrelid left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  union all select 'constraint ' || k.conrelid::regclass || ' ' || k.conname || ' ' || pg_get_constraintdef(k.oid) from pg_constraint k where k.connamespace = 'public'::regnamespace and k.conrelid <> 0
  union all select 'index ' || i.indexdef from pg_indexes i where i.schemaname = 'public'
  union all select 'table ' || c.relname || ' ' || c.relrowsecurity || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '-')
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' $$;
create temp table schema0 as select line from pg_temp.schema_lines();

select pg_temp.chk('before: the marks read what they should (K1 all current; K2 PDF and DOCX changed)',
  (select m from keys0 where id = :K1) = 'pdf false | epub false | docx false | qc true' and (select m from keys0 where id = :K2) = 'pdf true | epub - | docx true | qc -',
  (select string_agg(m, E'\n' order by id) from keys0));
select pg_temp.chk('before: each of the 4 keys is there on K1, so an equal key is not two empty ones',
  (select k ~ '^fk [0-9a-f]{32} \| ek [0-9a-f]{32} \| ck [0-9a-f]{32} \| qk [0-9a-f]{32}$' from keys0 where id = :K1), (select k from keys0 where id = :K1));

-- ── Apply 0042, in one transaction ──
begin;
\ir ../../migrations/0042_book_metadata.sql
commit;

-- ── After: no key, no time, no row ──
select pg_temp.chk('after: format_key, epub_key, cover_key and qc_inputs_key of all 5 books are byte-identical', (select count(*) = 5 and bool_and(k = pg_temp.keys(id)) from keys0),
  (select string_agg(k || E'\n  -> ' || pg_temp.keys(id), E'\n') from keys0 where k <> pg_temp.keys(id)));
select pg_temp.chk('after: every PDF, EPUB, DOCX and 07 mark is equal', (select count(*) = 5 and bool_and(m = pg_temp.marks(id)) from keys0),
  (select string_agg(m || ' -> ' || pg_temp.marks(id), '; ') from keys0 where m <> pg_temp.marks(id)));
select pg_temp.chk('after: books.updated_at and status are equal', (select bool_and(o.at = b.updated_at::text and o.status = b.status) from keys0 o join public.books b using (id)));
select pg_temp.chk('after: the Books order is equal', (select string_agg(id::text, ',' order by updated_at desc, id) from public.books) = (select v from order0));
select pg_temp.chk('after: updated_at is byte-identical in every table that has it', (select count(*) >= 10 and bool_and(at = pg_temp.times(t)) from snap where at is not null),
  (select count(*) || ' tables; changed: ' || coalesce(string_agg(t, ', ') filter (where at <> pg_temp.times(t)), 'none') from snap where at is not null));
select pg_temp.chk('after: every row of the 39 old tables is byte-identical', (select count(*) = 39 and bool_and(v = pg_temp.rows_md5(t)) from snap),
  (select string_agg(t, ', ') from snap where v <> pg_temp.rows_md5(t)));
select pg_temp.chk('after: the two new tables are there and empty: no book gets a 10 by itself',
  (select count(*) = 41 from pg_tables where schemaname = 'public') and (select count(*) = 0 from public.book_metadata) and (select count(*) = 0 from public.book_description_versions));

-- ── After: only additions to the schema ──
select pg_temp.chk('after: no old function, policy, trigger, column, constraint, index or grant is changed or gone', not exists (select line from schema0 except select line from pg_temp.schema_lines()),
  (select string_agg(line, E'\n') from (select line from schema0 except select line from pg_temp.schema_lines()) x));
select pg_temp.is('after: the old tables get 4 triggers and nothing else',
  (select string_agg(tgname || ' on ' || tgrelid::regclass, ', ' order by tgname) from pg_trigger
    where not tgisinternal and 'trigger ' || pg_get_triggerdef(oid) || ' ' || tgenabled::text in (select line from pg_temp.schema_lines() except select line from schema0)
      and tgrelid not in ('public.book_metadata'::regclass, 'public.book_description_versions'::regclass)),
  'books_metadata_lock on books, books_metadata_review on books, pen_names_metadata_lock on pen_names, pen_names_metadata_review on pen_names');
select pg_temp.chk('after: every other new column, constraint, index, policy and table line is of the two new tables',
  not exists (select 1 from (select line from pg_temp.schema_lines() except select line from schema0) x
               where line !~ '^(function|trigger) ' and line !~ 'book_metadata|book_description_versions'));
select pg_temp.is('after: 19 new functions', (select count(*)::text from (select line from pg_temp.schema_lines() except select line from schema0) x where line like 'function %'), '19');
select pg_temp.is('after: the count of SECURITY DEFINER functions in public is equal', pg_temp.definers(), (select v from def0));

-- ── The old saves still work on books without a 10 ──
:ASA
select pg_temp.expect('a book without 10: title, subtitle and pen name save', format('update public.books set title = ''Now Titled'', subtitle = ''S'', pen_name_id = %L where id = %L', :P2, :K3), 'OK 1');
select pg_temp.expect('a completed book without 10: the title saves', format('update public.books set title = ''Second Book, Again'' where id = %L', :K2), 'OK 1');
select pg_temp.expect('a pen name without any 10: the rename saves', format('update public.pen_names set name = ''Plato II'' where id = %L', :P2), 'OK 1');
select pg_temp.expect('a new book', format('insert into public.books (pen_name_id, title) values (%L, ''New'')', :P1), 'OK 1');
select pg_temp.chk('…none of these makes a 10', (select count(*) = 0 from public.book_metadata));

-- ── 10 on an old book: no key moves, so no file reads out of date ──
select pg_temp.expect('K1 opens 10', format('insert into public.book_metadata (book_id) values (%L)', :K1), 'OK 1');
select pg_temp.chk('…the names come from the pen name', (select author_first = 'Nora Mae' and author_last = 'Hale' from public.book_metadata where book_id = :K1));
select pg_temp.chk('…and 10 counts the AI drafts that were there before 0042', public.metadata_json(:K1) -> 'ai' = '{"sections": 1, "sections_ai": 1, "parts_ai": 0, "back_cover_ai": true}', public.metadata_json(:K1) ->> 'ai');
select pg_temp.expect('K1 is filled in', format($q$update public.book_metadata set description = '<p>Good text.</p>', keywords = array['chair yoga'], categories = array['Books › Health'],
  explicit = false, rights = 'own', ai_used = 'no', isbn_choice = 'kdp' where book_id = %L$q$, :K1), 'OK 1');
select pg_temp.chk('K1 is finished', public.finish_metadata(:K1) ->> 'locked_at' is not null);
select pg_temp.is('finished: the 4 keys of K1 are byte-identical', pg_temp.keys(:K1), (select k from keys0 where id = :K1));
select pg_temp.is('finished: its files and its 07 run stay current', pg_temp.marks(:K1), (select m from keys0 where id = :K1));
select pg_temp.expect('finished: the title is locked', format('update public.books set title = ''X'' where id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('finished: the same title saves', format('update public.books set title = title where id = %L', :K1), 'OK 1');
select pg_temp.chk('K1 is opened again', public.unlock_metadata(:K1) -> 'locked_at' = 'null');
select pg_temp.is('opened again: the 4 keys are still byte-identical', pg_temp.keys(:K1), (select k from keys0 where id = :K1));
:OWNER
