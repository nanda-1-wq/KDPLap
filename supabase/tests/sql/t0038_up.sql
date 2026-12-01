-- 0038 upgrade (E18.2 Part 2): rows shaped like live are made on a database
-- with 0001 to 0037, then 0038 is applied in the same session. Six books:
-- About on/off × Also by on/off in the old parts, the old column empty, with
-- one valid id, or with a valid id and one made invalid by a pen name change;
-- book_parts enabled to match; a PDF, an EPUB and a DOCX export per book.
-- format_key, epub_key, pdf_marks, epub_marks, export_badges, qc_inputs_key,
-- format_json (less the 2 dropped keys and the dropped fields in settings),
-- books.updated_at and book_formats.updated_at are byte-identical before and
-- after. An export in the same session before and after the apply (the export
-- guard's book_formats%rowtype, plan R2).
-- Run: supabase/tests/sql/run.sh t0038_up.sql
-- The table: KDP_PG_BEFORE=0038 supabase/tests/sql/reset.sh, then psql -f this file.
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set P2 '''e0000000-0000-4000-8000-000000000002'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set K4 '''b0000000-0000-4000-8000-000000000004'''
\set K5 '''b0000000-0000-4000-8000-000000000005'''
\set K6 '''b0000000-0000-4000-8000-000000000006'''

select pg_temp.chk('before: the old column is there (the database stops before 0038)',
  exists (select 1 from pg_attribute where attrelid = 'public.book_formats'::regclass and attname = 'also_by' and not attisdropped));

create function pg_temp.about(b uuid, t text) returns void language sql as $$
  select public.save_part_version(p.id, t, p.current_version_id) from public.book_parts p where p.book_id = b and p.kind = 'about_author';
  update public.book_parts set status = 'final' where book_id = b and kind = 'about_author' $$;
create function pg_temp.ticks(b uuid, ids uuid[]) returns jsonb language sql as $$
  select public.set_also_by(b, (select jsonb_agg(jsonb_build_object('book_id', u.x) order by u.o) from unnest(ids) with ordinality u(x, o))) $$;
grant execute on all functions in schema pg_temp to public;

-- ── Seed ──
insert into auth.users values (:A);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.'), (:P2, :A, 'Other Pen', null);
insert into public.books (id, user_id, pen_name_id, title, subtitle, created_at) values
  (:K1, :A, :P1, 'Chair Yoga', 'Gentle moves', '2026-10-01 10:00+00'),
  (:K2, :A, :P1, 'About Book', null, '2026-10-02 10:00+00'),
  (:K3, :A, :P1, 'Also Empty', null, '2026-10-03 10:00+00'),
  (:K4, :A, :P1, 'Both On', 'Sub', '2026-10-04 10:00+00'),
  (:K5, :A, :P1, 'Also Two', null, '2026-10-05 10:00+00'),
  (:K6, :A, :P1, 'Pen Moved', null, '2026-10-06 10:00+00');
insert into public.chapters (id, user_id, book_id, position, kind, title)
select ('c' || substr(b.id::text, 2))::uuid, b.user_id, b.id, 1, 'chapter', 'One' from public.books b;
insert into public.sections (id, user_id, chapter_id, position, title, status)
select ('d' || substr(c.book_id::text, 2))::uuid, c.user_id, c.id, 1, 'S', 'final' from public.chapters c;
insert into public.section_versions (id, user_id, section_id, version_no, content, source)
select ('f' || substr(s.id::text, 2))::uuid, s.user_id, s.id, 1, 'Text.', 'manual' from public.sections s;
update public.sections set current_version_id = ('f' || substr(id::text, 2))::uuid;

-- The 08 rows as live has them: the old parts flags and the old column.
insert into public.book_formats (book_id, user_id) select b.id, b.user_id from public.books b;
update public.book_formats f set parts = f.parts || x.p, also_by = x.ids
  from (values (:K1::uuid, '{"about": false, "also_by": false}'::jsonb, '{}'::uuid[]),
               (:K2::uuid, '{"about": true,  "also_by": false}'::jsonb, '{}'::uuid[]),
               (:K3::uuid, '{"about": false, "also_by": true}'::jsonb,  '{}'::uuid[]),
               (:K4::uuid, '{"about": true,  "also_by": true}'::jsonb,  array[:K1]::uuid[]),
               (:K5::uuid, '{"about": false, "also_by": true}'::jsonb,  array[:K1, :K6]::uuid[]),
               (:K6::uuid, '{"about": true,  "also_by": false}'::jsonb, array[:K2]::uuid[])) x(b, p, ids)
 where f.book_id = x.b;
update public.book_formats set style = 'warm', drop_cap = true where book_id = :K4;
update public.book_formats set parts = parts || '{"intro": false}', isbn = '9780306406157' where book_id = :K5;

-- book_parts as the app keeps them since 0035 (enabled to match the old flags).
:ASA
update public.book_parts set enabled = true where kind = 'about_author' and book_id in (:K2, :K4, :K6);
update public.book_parts set enabled = true where kind = 'also_by' and book_id in (:K3, :K4, :K5);
select pg_temp.about(:K2, 'About two.');
select pg_temp.about(:K4, 'About four.');
select pg_temp.about(:K6, 'About six.');
select pg_temp.ticks(:K4, array[:K1]::uuid[]);
select pg_temp.ticks(:K5, array[:K1, :K6]::uuid[]);
:OWNER

-- One export of each kind per book.
insert into public.book_exports (user_id, book_id, format, include, parts, versions, page_count, settings_key, engine, created_at)
select f.user_id, f.book_id, 'pdf', 'final', f.parts - 'also_by', public.pdf_version_ids(f.book_id), 40,
       public.format_key(f.book_id), 'typst 0.14.2 · t1', '2026-11-20 10:00+00'
  from public.book_formats f;
insert into public.book_exports (user_id, book_id, format, include, parts, versions, settings_key, engine, created_at)
select f.user_id, f.book_id, 'epub', 'final', (f.parts - 'also_by') || '{"contents": true}', public.pdf_version_ids(f.book_id),
       public.epub_key(f.book_id), 'epub3 · e1', '2026-11-20 11:00+00'
  from public.book_formats f;
insert into public.book_exports (user_id, book_id, format, include, parts, versions, created_at)
select b.user_id, b.id, 'docx', 'final',
       '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": true}',
       public.pdf_version_ids(b.id), '2026-11-20 12:00+00'
  from public.books b;

-- Then K6 gets another pen name: its id in K5's lists is no longer valid, and
-- K5 and K6 read as changed (so the marks hold true values too).
update public.books set pen_name_id = :P2 where id = :K6;

-- Same session, before the apply: an export as the user (the guard's plan, with
-- book_formats%rowtype, is cached in this session).
:ASA
select pg_temp.expect('before: A records a PDF of K1 in this session', format($q$insert into public.book_exports (book_id, format, include, parts, versions, page_count, settings_key, engine, created_at) values (%L, 'pdf', 'final', '{"title": false, "copyright": false, "contents": false, "intro": false, "conclusion": false, "about": false}', public.pdf_version_ids(%L), 44, public.format_key(%L), 'typst 0.14.2 · t1', '2026-11-21 10:00+00')$q$, :K1, :K1, :K1), 'OK 1');
select pg_temp.chk('before: that PDF got the old row''s parts less also_by (6 keys)',
  (select parts = '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}'::jsonb
     from public.book_exports where book_id = :K1 and page_count = 44),
  (select parts::text from public.book_exports where book_id = :K1 and page_count = 44));
:OWNER

-- ── Snapshot ──
create temp table names (id uuid primary key, n text);
insert into names values (:K1, 'K1 about off, also_by off'), (:K2, 'K2 about on, also_by off'), (:K3, 'K3 also_by on, empty'),
  (:K4, 'K4 both on, 1 valid id'), (:K5, 'K5 also_by on, valid+invalid'), (:K6, 'K6 about on, list off, pen moved');
create temp table snap as
select b.id,
       public.format_key(b.id) as fk,
       public.epub_key(b.id) as ek,
       (select changed from public.pdf_marks(b.id)) as pdf,
       (select changed from public.epub_marks(b.id)) as epub,
       (select e.changed from public.export_badges() e where e.book_id = b.id) as docx,
       public.qc_inputs_key(b.id) as qk,
       public.pdf_version_ids(b.id) as vers,
       public.format_json(b.id) as fj,
       b.updated_at as b_upd,
       f.updated_at as f_upd,
       f.parts as parts,
       f.also_by as col
  from public.books b join public.book_formats f on f.book_id = b.id;
create temp table rows_before as
select (select md5(string_agg(t::text, ',' order by t::text)) from public.book_exports t) as exports,
       (select md5(string_agg(t::text, ',' order by t::text)) from public.book_parts t) as parts,
       (select md5(string_agg(t::text, ',' order by t::text)) from public.book_also_by t) as also_by,
       (select md5(string_agg(t::text, ',' order by t::text)) from public.books t) as books;
grant select on names, snap, rows_before to public;

select pg_temp.chk('before: 6 rows with the old 7 keys', (select count(*) = 6 and bool_and((select count(*) from jsonb_object_keys(parts)) = 7) from snap));
select pg_temp.chk('before: the column has 0, 1 and 2 ids', (select array_agg(cardinality(col) order by id) from snap) = array[0, 0, 0, 1, 2, 1]);
select pg_temp.chk('before: K5 and K6 read as changed (pdf and epub), the rest not',
  (select bool_and(pdf = (id in (:K5, :K6)) and epub = (id in (:K5, :K6))) from snap),
  (select string_agg(n.n || ' ' || concat_ws('/', s.pdf, s.epub, s.docx), '; ') from snap s join names n using (id)));
select pg_temp.chk('before: format_json has also_by_valid and candidates',
  (select bool_and(fj ?& array['also_by_valid', 'candidates']) from snap));
select pg_temp.chk('before: K5''s also_by_valid drops the moved book', (select fj -> 'also_by_valid' from snap where id = :K5) = to_jsonb(array[:K1]::uuid[]));

-- ── Apply 0038, in one transaction as the live apply does ──
begin;
\ir ../../migrations/0038_drop_old_format_about_also_by.sql
commit;

select pg_temp.chk('after: the column is gone', not exists (
  select 1 from pg_attribute where attrelid = 'public.book_formats'::regclass and attname = 'also_by' and not attisdropped));

-- ── The table (not counted: one line per book) ──
select 'ROW ' || rpad(n.n, 33)
       || ' | format ' || s.fk || ' -> ' || coalesce(public.format_key(s.id), 'null')
       || ' | epub ' || s.ek || ' -> ' || coalesce(public.epub_key(s.id), 'null')
       || ' | pdf_mark ' || s.pdf || '->' || (select changed from public.pdf_marks(s.id))
       || ' epub_mark ' || s.epub || '->' || (select changed from public.epub_marks(s.id))
       || ' badge ' || s.docx || '->' || (select e.changed from public.export_badges() e where e.book_id = s.id)
       || ' | books.updated_at ' || s.b_upd || ' -> ' || b.updated_at
       || ' | book_formats.updated_at ' || s.f_upd || ' -> ' || f.updated_at
  from snap s join names n using (id) join public.books b on b.id = s.id join public.book_formats f on f.book_id = s.id
 order by s.id;

-- ── Byte-identical ──
select pg_temp.chk(n.n || ': format_key unchanged', public.format_key(s.id) = s.fk, public.format_key(s.id))
  from snap s join names n using (id) order by s.id;
select pg_temp.chk(n.n || ': epub_key unchanged', public.epub_key(s.id) = s.ek, public.epub_key(s.id))
  from snap s join names n using (id) order by s.id;
select pg_temp.chk(n.n || ': pdf_marks, epub_marks, export_badges unchanged',
         (select changed from public.pdf_marks(s.id)) is not distinct from s.pdf
         and (select changed from public.epub_marks(s.id)) is not distinct from s.epub
         and (select e.changed from public.export_badges() e where e.book_id = s.id) is not distinct from s.docx)
  from snap s join names n using (id) order by s.id;
select pg_temp.chk(n.n || ': qc_inputs_key and pdf_version_ids unchanged', public.qc_inputs_key(s.id) = s.qk and public.pdf_version_ids(s.id) = s.vers)
  from snap s join names n using (id) order by s.id;
select pg_temp.chk(n.n || ': books.updated_at and book_formats.updated_at unchanged (no touch, no set_updated_at)',
         b.updated_at = s.b_upd and f.updated_at = s.f_upd, b.updated_at || ' / ' || f.updated_at)
  from snap s join names n using (id) join public.books b on b.id = s.id join public.book_formats f on f.book_id = s.id order by s.id;
select pg_temp.chk(n.n || ': parts is the old parts less about and also_by', f.parts = s.parts - 'about' - 'also_by', f.parts::text)
  from snap s join names n using (id) join public.book_formats f on f.book_id = s.id order by s.id;
-- format_json: before less also_by_valid, candidates and now, and its settings
-- less the dropped column and the 2 dropped parts keys = after less now.
select pg_temp.chk(n.n || ': format_json the same less the dropped keys',
         (s.fj - 'also_by_valid' - 'candidates' - 'now')
           || jsonb_build_object('settings', ((s.fj -> 'settings') - 'also_by')
                || jsonb_build_object('parts', ((s.fj -> 'settings') -> 'parts') - 'about' - 'also_by'))
         = public.format_json(s.id) - 'now')
  from snap s join names n using (id) order by s.id;
select pg_temp.chk('after: format_json has no also_by_valid or candidates',
  not exists (select 1 from snap s where public.format_json(s.id) ?| array['also_by_valid', 'candidates']));
select pg_temp.chk('rows untouched: book_exports, book_parts, book_also_by, books',
  (select (select md5(string_agg(t::text, ',' order by t::text)) from public.book_exports t) = r.exports
      and (select md5(string_agg(t::text, ',' order by t::text)) from public.book_parts t) = r.parts
      and (select md5(string_agg(t::text, ',' order by t::text)) from public.book_also_by t) = r.also_by
      and (select md5(string_agg(t::text, ',' order by t::text)) from public.books t) = r.books from rows_before r));
select pg_temp.chk('the user triggers are on again', (select bool_and(tgenabled = 'O') from pg_trigger where tgrelid = 'public.book_formats'::regclass and not tgisinternal));

-- ── Same session, after the apply: exports still pass (R2) ──
:ASA
select pg_temp.expect('after: A records a PDF of K1 in this session', format($q$insert into public.book_exports (book_id, format, include, parts, versions, page_count, settings_key, engine, created_at) values (%L, 'pdf', 'final', '{"title": false, "copyright": false, "contents": false, "intro": false, "conclusion": false, "about": false}', public.pdf_version_ids(%L), 46, public.format_key(%L), 'typst 0.14.2 · t1', '2026-12-01 10:00+00')$q$, :K1, :K1, :K1), 'OK 1');
select pg_temp.chk('after: the same 6 parts as before the apply',
  (select a.parts = b.parts and a.snapshot -> 'parts' = b.parts
     from public.book_exports a, public.book_exports b where a.book_id = :K1 and a.page_count = 46 and b.book_id = :K1 and b.page_count = 44));
select pg_temp.expect('after: A records a PDF of K4 (About on)', format($q$insert into public.book_exports (book_id, format, include, parts, versions, page_count, settings_key, engine, created_at) values (%L, 'pdf', 'final', '{"title": false, "copyright": false, "contents": false, "intro": false, "conclusion": false, "about": false}', public.pdf_version_ids(%L), 48, public.format_key(%L), 'typst 0.14.2 · t1', '2026-12-01 10:01+00')$q$, :K4, :K4, :K4), 'OK 1');
select pg_temp.chk('after: K4''s PDF parts are the 5 row keys and about on',
  (select e.parts = f.parts || '{"about": true}' and (select count(*) from jsonb_object_keys(e.parts)) = 6
     from public.book_exports e join public.book_formats f on f.book_id = e.book_id where e.page_count = 48));
select pg_temp.expect('after: A records an EPUB of K5', format($q$insert into public.book_exports (book_id, format, include, parts, versions, settings_key, engine, created_at) values (%L, 'epub', 'final', '{"title": false, "copyright": false, "contents": false, "intro": false, "conclusion": false, "about": false}', public.pdf_version_ids(%L), public.epub_key(%L), 'epub3 · e1', '2026-12-01 10:02+00')$q$, :K5, :K5, :K5), 'OK 1');
select pg_temp.chk('after: K5''s EPUB parts: intro off kept, contents on, about off',
  (select e.parts = '{"title": true, "copyright": true, "contents": true, "intro": false, "conclusion": true, "about": false}'::jsonb
     from public.book_exports e where e.book_id = :K5 and e.format = 'epub' and e.created_at = '2026-12-01 10:02+00'));
select pg_temp.chk('after: the new exports read as current', not (select changed from public.pdf_marks(:K1)) and not (select changed from public.pdf_marks(:K4))
  and not (select changed from public.epub_marks(:K5)));
select pg_temp.expect('after: A turns Intro off in 08 (5 keys save)', format($q$update public.book_formats set parts = parts || '{"intro": false}' where book_id = %L$q$, :K1), 'OK 1');
select pg_temp.chk('after: that edit reads as changed', (select changed from public.pdf_marks(:K1)));
