-- 0040 upgrade (E19 Part 1): rows shaped like live are made on a database with
-- 0001 to 0039, then 0040 is applied in the same session. Books: A's K1 (parts
-- on: dedication and About, Final; sources; PDF, EPUB and DOCX exports; a 07
-- run; a cover), K2 (no part on; sources; a PDF and a DOCX), K3 (no format
-- row, no source), B's KB (the review request page on; a DOCX).
-- After: every format_key, epub_key, cover_key and qc_inputs_key is equal; the
-- PDF, EPUB and DOCX marks, books.updated_at and the Books order are equal;
-- the old book_parts rows and every other table's rows are byte-identical; each
-- book has one more part, references, off, no status, no version; the files
-- lists (part_file_list, book_parts_files, export_part_list) are equal; the
-- count of SECURITY DEFINER functions in public is equal.
-- Run: supabase/tests/sql/run.sh t0040_up.sql
-- The table: KDP_PG_BEFORE=0040 supabase/tests/sql/reset.sh, then psql -f this file.
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''

select pg_temp.chk('before: the database stops before 0040 (8 kinds, no reference_list)',
  to_regprocedure('public.reference_list(uuid)') is null and public.part_kind_ord('also_by') = 8);

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.'), (:PB, :B, 'Pen B', null);
insert into public.books (id, user_id, pen_name_id, title, subtitle, created_at) values
  (:K1, :A, :P1, 'Chair Yoga for Seniors', 'Gentle moves', '2026-11-01 10:00+00'),
  (:K2, :A, :P1, 'Second Book', null, '2026-11-02 10:00+00'),
  (:K3, :A, null, 'No Format', null, '2026-11-03 10:00+00'),
  (:KB, :B, :PB, 'B Book', 'B sub', '2026-11-04 10:00+00');
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;
insert into public.book_formats (book_id, user_id) select id, user_id from public.books where id <> :K3;

create function pg_temp.give_text(b uuid) returns void language plpgsql as $$
declare u uuid; c uuid; s uuid; v uuid;
begin
  select user_id into u from public.books where id = b;
  insert into public.chapters (user_id, book_id, position, kind, title) values (u, b, 1, 'chapter', 'One') returning id into c;
  insert into public.sections (user_id, chapter_id, position, title, status) values (u, c, 1, 'Start', 'final') returning id into s;
  insert into public.section_versions (user_id, section_id, version_no, content, source) values (u, s, 1, 'Some text.', 'manual') returning id into v;
  update public.sections set current_version_id = v where id = s;
end $$;
select pg_temp.give_text(id) from public.books order by id;
insert into public.research_sources (user_id, book_id, kind, body, citation) values
  (:A, :K1, 'source', 'Body.', 'Smith, J. (2020). Chair yoga. https://example.com/a'),
  (:A, :K1, 'source', 'Body.', '  Smith, J. (2020). Chair yoga. https://example.com/a '),
  (:A, :K1, 'note', 'A note.', null),
  (:A, :K2, 'source', 'Body.', 'Lee, K. (2019). Balance.');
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
-- Rows as text, for byte-identical before / after.
create function pg_temp.rows_md5(t text, w text default 'true') returns text language plpgsql as $$
declare r text;
begin
  execute format('select coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x where %s', chr(10), '-', t, w) into r;
  return r;
end $$;
create function pg_temp.cnt(t text) returns text language plpgsql as $$
declare r bigint;
begin
  execute format('select count(*) from public.%I', t) into r;
  return r::text;
end $$;
-- Everything a book's files and marks read, as one line.
create function pg_temp.book(b uuid) returns text language sql stable as $$
  select concat_ws(' | ', 'fk ' || coalesce(public.format_key(b), '-'), 'ek ' || coalesce(public.epub_key(b), '-'),
                   'ck ' || coalesce(public.cover_key(b), '-'), 'qk ' || coalesce(public.qc_inputs_key(b), '-'),
                   'pdf ' || coalesce((select changed::text from public.pdf_marks(b)), '-'),
                   'epub ' || coalesce((select changed::text from public.epub_marks(b)), '-'),
                   'docx ' || coalesce((select changed::text from public.export_badges() x where x.book_id = b), '-'),
                   'at ' || (select updated_at::text from public.books where id = b),
                   'files ' || public.book_parts_files(b)::text,
                   'list ' || public.export_part_list(b, true)::text || public.export_part_list(b, false)::text,
                   'pfl ' || coalesce((select string_agg(concat_ws(':', ord, kind, version_id), ',' order by ord) from public.part_file_list(b)), ''),
                   'extra ' || public.part_key_extra(b)::text) $$;
create function pg_temp.is(name text, got text, want text) returns text language sql as $$
  select pg_temp.chk(name, got is not distinct from want, got) $$;
create function pg_temp.definers() returns text language sql stable as $$
  select count(*)::text from pg_proc where pronamespace = 'public'::regnamespace and prosecdef $$;
grant execute on all functions in schema pg_temp to public;

:ASA
select pg_temp.chk('A: K1 dedication and About saved', (pg_temp.save(:K1, 'dedication', 'For Sam.') ->> 'created') = 'true'
  and (pg_temp.save(:K1, 'about_author', 'Nora teaches chair yoga.') ->> 'created') = 'true');
update public.book_parts set enabled = true, status = 'final' where book_id = :K1 and kind in ('dedication', 'about_author');
select pg_temp.is('A: K1 PDF', pg_temp.export(:K1, 'pdf'), 'OK 1');
select pg_temp.is('A: K1 EPUB', pg_temp.export(:K1, 'epub'), 'OK 1');
select pg_temp.is('A: K1 DOCX', pg_temp.export(:K1, 'docx'), 'OK 1');
select pg_temp.is('A: K1 cover', pg_temp.err(format($f$insert into public.cover_designs (book_id, fmt, layers, bg) values (%L, public.cover_fmt(%L), '[{"id": 1, "type": "text", "text": "Words"}]', '#FFFFFF')$f$, :K1, :K1)), 'OK 1');
select pg_temp.is('A: K1 07 run', pg_temp.err(format($q$insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style) values (%L, public.qc_versions(%L), public.qc_inputs_key(%L), %L, 1, 1, 'classic')$q$,
  :K1, :K1, :K1, jsonb_build_object('items', '[]'::jsonb, 'more', '{}'::jsonb, 'sources', '[]'::jsonb, 'notes', jsonb_build_object('unsaved', 0, 'running', 0)))), 'OK 1');
select pg_temp.is('A: K2 PDF', pg_temp.export(:K2, 'pdf'), 'OK 1');
select pg_temp.is('A: K2 DOCX', pg_temp.export(:K2, 'docx'), 'OK 1');
:ASB
update public.book_parts set enabled = true where book_id = :KB and kind = 'review_request';
select pg_temp.is('B: KB DOCX', pg_temp.export(:KB, 'docx'), 'OK 1');
:OWNER
-- One book changed since its export, so a mark that reads true must also stay true.
update public.books set subtitle = 'Changed since' where id = :K2;

-- ── Before ──
create temp table snap (n text primary key, v text);
grant all on snap to public;
insert into snap select 'book ' || b.id, pg_temp.book(b.id) from public.books b;
insert into snap values ('order', (select string_agg(id::text, ',' order by updated_at desc, id) from public.books));
insert into snap values ('parts', pg_temp.cnt('book_parts'));
insert into snap values ('books', pg_temp.cnt('books'));
insert into snap values ('old parts rows', pg_temp.rows_md5('book_parts'));
insert into snap select 'count ' || t, pg_temp.cnt(t)
  from unnest(array['books', 'pen_names', 'research_sources', 'book_part_versions', 'book_part_drafts', 'part_suggestions',
                    'book_exports', 'qc_runs', 'qc_dismissed', 'cover_designs', 'book_formats', 'book_briefs']) t;
insert into snap select 'rows ' || t, pg_temp.rows_md5(t)
  from unnest(array['books', 'pen_names', 'research_sources', 'book_part_versions', 'book_exports', 'qc_runs',
                    'cover_designs', 'book_formats', 'book_briefs']) t;
insert into snap values ('definers', pg_temp.definers());
select pg_temp.chk('before: the marks read what they should (K1 current; K2 PDF and DOCX changed)',
  (select v from snap where n = 'book ' || :K1) like '%pdf false | epub false | docx false%'
  and (select v from snap where n = 'book ' || :K2) like '%pdf true | epub - | docx true%',
  (select string_agg(v, E'\n') from snap where n like 'book %'));

-- ── Apply 0040 ──
\ir ../../migrations/0040_references.sql

-- ── After ──
select pg_temp.chk('after: every book''s keys, marks, updated_at and file lists are equal (format_key, epub_key, cover_key, qc_inputs_key, PDF, EPUB, DOCX)',
  (select bool_and(s.v = pg_temp.book(substr(s.n, 6)::uuid)) and count(*) = 4 from snap s where s.n like 'book %'),
  (select string_agg(s.v || E'\n  -> ' || pg_temp.book(substr(s.n, 6)::uuid), E'\n') from snap s where s.n like 'book %' and s.v <> pg_temp.book(substr(s.n, 6)::uuid)));
select pg_temp.chk('after: the Books order is equal',
  (select string_agg(id::text, ',' order by updated_at desc, id) from public.books) = (select v from snap where n = 'order'));
select pg_temp.chk('after: one more part per book (book_parts + 4)',
  pg_temp.cnt('book_parts')::int = (select v from snap where n = 'parts')::int + (select v from snap where n = 'books')::int,
  pg_temp.cnt('book_parts'));
select pg_temp.chk('after: each book has one references row: off, no status, no version, the book''s owner',
  (select count(*) = 4 and bool_and(not p.enabled and p.status is null and p.current_version_id is null and p.user_id = b.user_id)
     from public.book_parts p join public.books b on b.id = p.book_id where p.kind = 'references')
  and (select bool_and(n = 9) from (select count(*) n from public.book_parts group by book_id) x));
select pg_temp.chk('after: the old book_parts rows are byte-identical',
  pg_temp.rows_md5('book_parts', 'kind <> ''references''') = (select v from snap where n = 'old parts rows'));
select pg_temp.chk('after: row counts equal (12 tables)',
  (select bool_and(s.v = pg_temp.cnt(substr(s.n, 7))) from snap s where s.n like 'count %'),
  (select string_agg(s.n || ' ' || s.v || '->' || pg_temp.cnt(substr(s.n, 7)), ', ') from snap s where s.n like 'count %' and s.v <> pg_temp.cnt(substr(s.n, 7))));
select pg_temp.chk('after: rows byte-identical (books, pen_names, research_sources, book_part_versions, book_exports, qc_runs, cover_designs, book_formats, book_briefs)',
  (select bool_and(s.v = pg_temp.rows_md5(substr(s.n, 6))) from snap s where s.n like 'rows %'),
  (select string_agg(substr(s.n, 6), ',') from snap s where s.n like 'rows %' and s.v <> pg_temp.rows_md5(substr(s.n, 6))));
select pg_temp.is('after: the count of SECURITY DEFINER functions in public is equal', pg_temp.definers(), (select v from snap where n = 'definers'));
select pg_temp.chk('after: reference_list is there, invoker',
  (select not prosecdef and proconfig = array['search_path=""'] from pg_proc where oid = to_regprocedure('public.reference_list(uuid)')));
select pg_temp.is('after: K1 sources (two the same after cleaning) read as one entry',
  public.reference_list(:K1)::text, '["Smith, J. (2020). Chair yoga. https://example.com/a"]');

-- ── A new book after the apply ──
:ASA
insert into public.books (id, pen_name_id, title) values ('b0000000-0000-4000-8000-000000000005', :P1, 'New Book');
select pg_temp.is('after: a new book gets 9 parts, references off',
  (select string_agg(kind || ':' || enabled || ':' || coalesce(status, '-'), ',' order by public.part_kind_ord(kind))
     from public.book_parts where book_id = 'b0000000-0000-4000-8000-000000000005'),
  'dedication:false:draft,epigraph:false:draft,foreword:false:draft,preface:false:draft,acknowledgments:false:draft,references:false:-,about_author:false:draft,review_request:false:-,also_by:false:-');
:OWNER
