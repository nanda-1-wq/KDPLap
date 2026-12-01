-- 0038 drop the old 0027 About / Also by fields (E18.2 Part 2), on a fresh
-- database: the column also_by, also_by_shape_ok, also_by_valid and the
-- guard's Also by block are gone; parts has exactly 5 boolean keys (a 7-key,
-- 6-key, missing-key or non-boolean value is refused, 23514); the default is
-- the 5 keys; the guard still raises format_fixed and format_owner; RLS across
-- users; format_json has no also_by_valid or candidates; PDF and EPUB export
-- rows still get 6-key parts; the user triggers are on; comments, grants,
-- proconfig and security of the rebuilt functions.
-- Run: supabase/tests/sql/run.sh t0038.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set BOOK1 '''b0000000-0000-4000-8000-000000000001'''
\set BOOK2 '''b0000000-0000-4000-8000-000000000002'''
\set BOOKB '''b0000000-0000-4000-8000-00000000000b'''
\set PARTS5 '''{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true}'''
\set PARTS6 '''{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}'''

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Bio one.'), (:PB, :B, 'Pen B', null);
insert into public.books (id, user_id, pen_name_id, title, created_at) values
  (:BOOK1, :A, :P1, 'Chair Yoga', '2026-10-01 10:00+00'),
  (:BOOK2, :A, :P1, 'Second Book', '2026-10-02 10:00+00'),
  (:BOOKB, :B, :PB, 'B Book', '2026-10-03 10:00+00');
insert into public.chapters (id, user_id, book_id, position, kind, title)
select ('c' || substr(b.id::text, 2))::uuid, b.user_id, b.id, 1, 'chapter', 'One' from public.books b;
insert into public.sections (id, user_id, chapter_id, position, title, status)
select ('d' || substr(c.book_id::text, 2))::uuid, c.user_id, c.id, 1, 'S', 'final' from public.chapters c;
insert into public.section_versions (id, user_id, section_id, version_no, content, source)
select ('f' || substr(s.id::text, 2))::uuid, s.user_id, s.id, 1, 'Text.', 'manual' from public.sections s;
update public.sections set current_version_id = ('f' || substr(id::text, 2))::uuid;
update public.book_parts set enabled = true where book_id = :BOOK1 and kind = 'about_author';

-- ── 1. Gone ──
select pg_temp.chk('the column book_formats.also_by is gone',
  not exists (select 1 from pg_attribute where attrelid = 'public.book_formats'::regclass and attname = 'also_by' and not attisdropped));
select pg_temp.chk('also_by_valid(uuid) is gone', to_regprocedure('public.also_by_valid(uuid)') is null);
select pg_temp.chk('also_by_shape_ok(uuid[]) is gone', to_regprocedure('public.also_by_shape_ok(uuid[])') is null);
select pg_temp.chk('the check book_formats_also_by_check is gone',
  not exists (select 1 from pg_constraint where conrelid = 'public.book_formats'::regclass and conname = 'book_formats_also_by_check'));
select pg_temp.chk('the check book_formats_parts_check is back, on format_parts_ok(parts)',
  (select pg_get_constraintdef(oid) = 'CHECK (format_parts_ok(parts))' from pg_constraint
    where conrelid = 'public.book_formats'::regclass and conname = 'book_formats_parts_check'),
  (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.book_formats'::regclass and conname = 'book_formats_parts_check'));
select pg_temp.chk('no function in public reads also_by_valid or also_by_shape_ok',
  not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
               and (p.prosrc like '%also_by_valid%' or p.prosrc like '%also_by_shape_ok%')),
  (select string_agg(p.proname, ', ') from pg_proc p where p.pronamespace = 'public'::regnamespace
     and (p.prosrc like '%also_by_valid%' or p.prosrc like '%also_by_shape_ok%')));
select pg_temp.chk('the guard reads no also_by', (select prosrc not like '%also_by%' from pg_proc where oid = 'public.book_formats_guard()'::regprocedure));
select pg_temp.chk('every user trigger on book_formats is on (the strip turned them back on)',
  (select count(*) = 3 and bool_and(tgenabled = 'O') from pg_trigger where tgrelid = 'public.book_formats'::regclass and not tgisinternal),
  (select string_agg(tgname || '=' || tgenabled::text, ', ' order by tgname) from pg_trigger where tgrelid = 'public.book_formats'::regclass and not tgisinternal));

-- ── 2. Default and shape ──
:ASA
select pg_temp.expect('A makes the row with defaults', format($q$insert into public.book_formats (book_id) values (%L)$q$, :BOOK1), 'OK 1');
select pg_temp.chk('default parts: the five keys, all on',
  (select parts = :PARTS5::jsonb from public.book_formats where book_id = :BOOK1),
  (select parts::text from public.book_formats where book_id = :BOOK1));
select pg_temp.expect('the old column cannot be written', format($q$update public.book_formats set also_by = '{}' where book_id = %L$q$, :BOOK1), '42703%');
select pg_temp.expect('parts: the old 7 keys refused', $q$update public.book_formats set parts = parts || '{"about": false, "also_by": false}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: 6 keys with about refused', $q$update public.book_formats set parts = parts || '{"about": false}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: 6 keys with also_by refused', $q$update public.book_formats set parts = parts || '{"also_by": true}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: 6 keys with another key refused', $q$update public.book_formats set parts = parts || '{"dedication": true}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: 4 keys refused', $q$update public.book_formats set parts = parts - 'intro'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: a string value refused', $q$update public.book_formats set parts = parts || '{"title": "yes"}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: a null value refused', $q$update public.book_formats set parts = parts || '{"title": null}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: a number refused', $q$update public.book_formats set parts = parts || '{"title": 1}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: an array refused', $q$update public.book_formats set parts = '[]'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: an empty object refused', $q$update public.book_formats set parts = '{}'$q$, '23514%book_formats_parts_check%');
select pg_temp.expect('parts: 5 keys with some off pass', $q$update public.book_formats set parts = parts || '{"intro": false, "contents": false}'$q$, 'OK 1');
select pg_temp.expect('parts: back to all on', format($q$update public.book_formats set parts = %L$q$, :PARTS5), 'OK 1');
select pg_temp.chk('format_parts_ok: 5 booleans true', public.format_parts_ok(:PARTS5::jsonb));
select pg_temp.chk('format_parts_ok: the old 7 keys false', not public.format_parts_ok(:PARTS5::jsonb || '{"about": false, "also_by": false}'));
select pg_temp.chk('format_parts_ok: null false', not public.format_parts_ok(null));
select pg_temp.chk('format_parts_ok: a string false', not public.format_parts_ok('"x"'));
:OWNER
select pg_temp.expect('the owner role: 7 keys refused too', format($q$insert into public.book_formats (book_id, user_id, parts) values (%L, %L, %L)$q$,
  :BOOK2, :A, :PARTS5::jsonb || '{"about": false, "also_by": false}'), '23514%book_formats_parts_check%');

-- ── 3. The guard: a and b still raise ──
:ASA
select pg_temp.expect('book_id cannot change', format($q$update public.book_formats set book_id = %L where book_id = %L$q$, :BOOK2, :BOOK1), 'P0001 format_fixed%');
select pg_temp.expect('user_id cannot change', format($q$update public.book_formats set user_id = %L where book_id = %L$q$, :B, :BOOK1), 'P0001 format_fixed%');
select pg_temp.expect('A cannot make a row in B''s name', format($q$insert into public.book_formats (book_id, user_id) values (%L, %L)$q$, :BOOK2, :B), 'P0001 format_owner%');
select pg_temp.expect('A cannot make a row for B''s book', format($q$insert into public.book_formats (book_id) values (%L)$q$, :BOOKB), '42501%');
:OWNER
select pg_temp.expect('the owner role: owner checked', format($q$insert into public.book_formats (book_id, user_id) values (%L, %L)$q$, :BOOK2, :B), 'P0001 format_owner%');
select pg_temp.expect('the owner role: book_id fixed', format($q$update public.book_formats set book_id = %L where book_id = %L$q$, :BOOK2, :BOOK1), 'P0001 format_fixed%');
set role service_role;
select pg_temp.expect('the service role: owner checked', format($q$insert into public.book_formats (book_id, user_id) values (%L, %L)$q$, :BOOK2, :B), 'P0001 format_owner%');
select pg_temp.expect('the service role: user_id fixed', format($q$update public.book_formats set user_id = %L where book_id = %L$q$, :B, :BOOK1), 'P0001 format_fixed%');
:OWNER
select pg_temp.expect('a book that does not exist refused', $q$insert into public.book_formats (book_id, user_id) values ('b0000000-0000-4000-8000-0000000000ff', '00000000-0000-4000-8000-00000000000a')$q$, '23503%');
:ASA
select pg_temp.expect('A makes a second row (a book with a pen name, no Also by check now)', format($q$insert into public.book_formats (book_id) values (%L)$q$, :BOOK2), 'OK 1');

-- The touch still runs (the strip turned the triggers back on).
:OWNER
select updated_at as t0 from public.books where id = :BOOK1 \gset
select updated_at as f0 from public.book_formats where book_id = :BOOK1 \gset
:ASA
update public.book_formats set drop_cap = true where book_id = :BOOK1;
:OWNER
select pg_temp.chk('touch: an edit still moves the book', (select updated_at > :'t0' from public.books where id = :BOOK1));
select pg_temp.chk('set_updated_at: an edit still sets updated_at', (select updated_at > :'f0' from public.book_formats where book_id = :BOOK1));
update public.book_formats set drop_cap = false where book_id = :BOOK1;

-- ── 4. RLS across users ──
:ASB
select pg_temp.expect('B reads none of A''s rows', $q$select 1 from public.book_formats$q$, 'OK 0');
select pg_temp.expect('B updates none of A''s rows', $q$update public.book_formats set style = 'modern'$q$, 'OK 0');
select pg_temp.expect('B: format_json of A''s book is null', format($q$select 1 where public.format_json(%L) is null$q$, :BOOK1), 'OK 1');
select pg_temp.expect('B makes a row for B''s book', format($q$insert into public.book_formats (book_id) values (%L)$q$, :BOOKB), 'OK 1');
select pg_temp.chk('B''s row: 5 keys', (select parts = :PARTS5::jsonb from public.book_formats where book_id = :BOOKB));
set role anon;
select pg_temp.expect('anon reads no rows', $q$select 1 from public.book_formats$q$, 'OK 0');

-- ── 5. format_json ──
:ASA
select pg_temp.chk('format_json: top-level keys, no also_by_valid or candidates',
  (select array_agg(k order by k) from jsonb_object_keys(public.format_json(:BOOK1)) k)
    = array['book', 'book_parts', 'changed', 'epub_changed', 'epub_key', 'key', 'last_epub', 'last_pdf', 'now', 'settings'],
  (select array_agg(k order by k) from jsonb_object_keys(public.format_json(:BOOK1)) k)::text);
select pg_temp.chk('format_json: settings without user_id or also_by',
  not (public.format_json(:BOOK1) -> 'settings' ?| array['user_id', 'also_by']) and public.format_json(:BOOK1) -> 'settings' ->> 'style' = 'classic');
select pg_temp.chk('format_json: settings.parts has 5 keys', public.format_json(:BOOK1) -> 'settings' -> 'parts' = :PARTS5::jsonb);
select pg_temp.chk('format_json: key is format_key, epub_key is epub_key',
  public.format_json(:BOOK1) ->> 'key' = public.format_key(:BOOK1) and public.format_json(:BOOK1) ->> 'epub_key' = public.epub_key(:BOOK1));
select pg_temp.chk('format_json: book_parts is book_parts_files', public.format_json(:BOOK1) -> 'book_parts' = public.book_parts_files(:BOOK1));
select pg_temp.chk('format_json: book fields', (select j -> 'book' ->> 'pen_name' = 'Nora Hale' and (j -> 'book' ->> 'pen_name_id')::uuid = :P1 from (select public.format_json(:BOOK1) j) s));

-- ── 6. Export rows still get 6-key parts ──
select pg_temp.expect('A records a PDF (parts sent wrong on purpose)', format($q$insert into public.book_exports (book_id, format, include, parts, versions, page_count, settings_key, engine) values (%L, 'pdf', 'final', '{"title": false, "copyright": false, "contents": false, "intro": false, "conclusion": false, "about": false}', public.pdf_version_ids(%L), 36, public.format_key(%L), 'typst 0.14.2 · t1')$q$, :BOOK1, :BOOK1, :BOOK1), 'OK 1');
select pg_temp.chk('PDF parts: the 5 row keys and about from book_parts (6 keys)',
  (select e.parts = :PARTS5::jsonb || '{"about": true}' and e.snapshot -> 'parts' = e.parts from public.book_exports e where e.format = 'pdf'),
  (select parts::text from public.book_exports where format = 'pdf'));
select pg_temp.expect('A records an EPUB (parts sent wrong on purpose)', format($q$insert into public.book_exports (book_id, format, include, parts, versions, settings_key, engine) values (%L, 'epub', 'final', '{"title": false, "copyright": false, "contents": false, "intro": false, "conclusion": false, "about": false}', public.pdf_version_ids(%L), public.epub_key(%L), 'epub3 · e1')$q$, :BOOK1, :BOOK1, :BOOK1), 'OK 1');
select pg_temp.chk('EPUB parts: the 5 row keys, contents on, about from book_parts (6 keys)',
  (select e.parts = :PARTS5::jsonb || '{"about": true, "contents": true}' and (select count(*) from jsonb_object_keys(e.parts)) = 6 from public.book_exports e where e.format = 'epub'),
  (select parts::text from public.book_exports where format = 'epub'));
select pg_temp.chk('pdf_marks and epub_marks: not changed', not (select changed from public.pdf_marks(:BOOK1)) and not (select changed from public.epub_marks(:BOOK1)));
select pg_temp.expect('A records a DOCX (6 keys, the E11 About option)', format($q$insert into public.book_exports (book_id, format, include, parts, versions) values (%L, 'docx', 'final', %L, public.pdf_version_ids(%L))$q$, :BOOK1, :PARTS6, :BOOK1), 'OK 1');
select pg_temp.chk('export_badges: the DOCX is not changed', not (select changed from public.export_badges() where book_id = :BOOK1));

-- ── 7. Comments, grants, proconfig, security ──
:OWNER
select pg_temp.chk('comment: format_parts_ok names the 5 keys and E18.2',
  obj_description('public.format_parts_ok(jsonb)'::regprocedure, 'pg_proc') like 'E13.1, E18.2: book_formats.parts has exactly title, copyright, contents, intro and conclusion%');
select pg_temp.chk('comment: book_formats_guard has no Also by check now',
  obj_description('public.book_formats_guard()'::regprocedure, 'pg_proc') like 'Trigger (E13.1, E18.2):%format_owner%The Also by check went with the column (0038)%');
select pg_temp.chk('comment: format_json names 0038',
  obj_description('public.format_json(uuid)'::regprocedure, 'pg_proc') like '%0038 drops also_by_valid and candidates.');
select pg_temp.chk('comment: the table names 0038', obj_description('public.book_formats'::regclass, 'pg_class') like '%the also_by column is gone (0038).');
select pg_temp.chk('format_json: authenticated may execute, anon may not',
  has_function_privilege('authenticated', 'public.format_json(uuid)', 'execute') and not has_function_privilege('anon', 'public.format_json(uuid)', 'execute'));
select pg_temp.chk('book_formats_guard: no API role may execute',
  not has_function_privilege('authenticated', 'public.book_formats_guard()', 'execute') and not has_function_privilege('anon', 'public.book_formats_guard()', 'execute'));
select pg_temp.chk('format_parts_ok: the same grants as isbn_ok (both 0027, never revoked)',
  (select proacl from pg_proc where oid = 'public.format_parts_ok(jsonb)'::regprocedure)
    is not distinct from (select proacl from pg_proc where oid = 'public.isbn_ok(text)'::regprocedure),
  (select coalesce(proacl::text, 'default') from pg_proc where oid = 'public.format_parts_ok(jsonb)'::regprocedure));
select pg_temp.chk(p.oid::regprocedure::text || ': search_path is empty', p.proconfig = array['search_path=""'], p.proconfig::text)
  from pg_proc p where p.oid in ('public.format_parts_ok(jsonb)'::regprocedure, 'public.book_formats_guard()'::regprocedure, 'public.format_json(uuid)'::regprocedure)
  order by 1;
select pg_temp.chk(p.oid::regprocedure::text || ': SECURITY INVOKER', not p.prosecdef)
  from pg_proc p where p.oid in ('public.format_parts_ok(jsonb)'::regprocedure, 'public.book_formats_guard()'::regprocedure, 'public.format_json(uuid)'::regprocedure)
  order by 1;
select pg_temp.chk('volatility: format_parts_ok immutable, format_json stable, the guard volatile',
  (select string_agg(proname || '=' || provolatile::text, ',' order by proname) from pg_proc
    where oid in ('public.format_parts_ok(jsonb)'::regprocedure, 'public.book_formats_guard()'::regprocedure, 'public.format_json(uuid)'::regprocedure))
    = 'book_formats_guard=v,format_json=s,format_parts_ok=i');
select pg_temp.chk('the guard trigger: before insert or update, for each row',
  (select tgtype = 23 and tgfoid = 'public.book_formats_guard()'::regprocedure from pg_trigger
    where tgrelid = 'public.book_formats'::regclass and tgname = 'book_formats_guard'));
select pg_temp.chk('authenticated: no DELETE on book_formats (0027 kept)', not has_table_privilege('authenticated', 'public.book_formats', 'delete'));
