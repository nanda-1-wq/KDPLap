-- 0039 upgrade (PACKAGE G3 Part 2b, K8): rows shaped like live are made on a
-- database with 0001 to 0038, then 0039 is applied in the same session.
-- Five books with a design: A's K1 (pen, subtitle; print, image and Kindle
-- exports), K2 (no pen, no subtitle; a print export), K3 (a design, no
-- export), B's KB (a print export); and K4 (no design: key null). After:
-- every key differs and is the 0039 formula, K4 stays null; row counts and
-- the rows of cover_designs, cover_exports, books and pen_names are
-- byte-identical; cover_key keeps its grants, owner, search_path and invoker
-- rights; every book with an export reads "changed" for each kind it has
-- (Out of date once), nothing else in cover_marks moves. An export spanning
-- the apply (key read before, rows sent after) is refused once with
-- cover_stale; the retry with today's key passes and clears the mark.
-- Run: supabase/tests/sql/run.sh t0039_up.sql
-- The table: KDP_PG_BEFORE=0039 supabase/tests/sql/reset.sh, then psql -f this file.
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
\set K4 '''b0000000-0000-4000-8000-000000000004'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''

select pg_temp.chk('before: cover_key is the 0030 formula (the database stops before 0039)',
  pg_get_functiondef('public.cover_key(uuid)'::regprocedure) not like '%words%');

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.'), (:PB, :B, 'Pen B', null);
insert into public.books (id, user_id, pen_name_id, title, subtitle) values
  (:K1, :A, :P1, 'Chair Yoga for Seniors', 'Gentle moves'),
  (:K2, :A, null, 'No Pen Book', null),
  (:K3, :A, :P1, 'Design Only', 'Not exported'),
  (:K4, :A, :P1, 'No Design', null),
  (:KB, :B, :PB, 'B Book', 'B sub');
insert into public.book_briefs (book_id, user_id, trim_size)
  select id, user_id, '6x9' from public.books;
insert into public.book_formats (book_id, user_id)
  select id, user_id from public.books;

create function pg_temp.is(name text, got text, want text) returns text language sql as $$
  select pg_temp.chk(name, got like want, got) $$;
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
create function pg_temp.pdf(b uuid) returns text language plpgsql as $$
begin
  return pg_temp.err(format($f$insert into public.book_exports (user_id, book_id, format, include, parts, versions, page_count, settings_key, engine)
    values (%L, %L, 'pdf', 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}',
            public.pdf_version_ids(%L), 54, public.format_key(%L), 'typst 0.14.2 · t1')$f$,
    (select user_id from public.books where id = b), b, b, b));
end $$;
create function pg_temp.design(b uuid) returns text language plpgsql as $$
begin
  return pg_temp.err(format($f$insert into public.cover_designs (book_id, fmt, layers, bg) values (%L, public.cover_fmt(%L), '[{"id": 1, "type": "text", "text": "Words"}]', '#FFFFFF')$f$, b, b));
end $$;
-- The browser's rows (recordCoverExports) in one statement: 6 x 9, 54 pages, white.
create function pg_temp.record(b uuid, k text, kinds text[]) returns text language plpgsql as $$
begin
  return pg_temp.err(format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_in, height_in, spine_in, width_px, height_px)
    select %L, x.kind, %L, 'e', case when x.kind = 'print' then 12.3716 end, case when x.kind = 'print' then 9.25 end,
           case when x.kind = 'print' then 0.1216 end, case x.kind when 'image' then 3712 when 'kindle' then 1600 end,
           case x.kind when 'image' then 2775 when 'kindle' then 2560 end
      from unnest(%L::text[]) with ordinality x(kind, o) order by x.o$f$, b, k, kinds));
end $$;
-- Rows as text, for byte-identical before / after.
create function pg_temp.rows_md5(t text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x', chr(10), '-', t) into r;
  return r;
end $$;
create function pg_temp.cnt(t text) returns text language plpgsql as $$
declare r bigint;
begin
  execute format('select count(*) from public.%I', t) into r;
  return r::text;
end $$;
-- cover_marks as text: every column, or (flags false) every column but the three "changed" flags.
create function pg_temp.marks_text(flags boolean default true) returns text language sql as $$
  select string_agg(concat_ws('|', book_id, pdf_current, print_at, case when flags then coalesce(print_changed::text, '-') end, image_at,
                              case when flags then coalesce(image_changed::text, '-') end, kindle_at,
                              case when flags then coalesce(kindle_changed::text, '-') end, md5(coalesce(thumb, ''))), chr(10) order by book_id)
    from public.cover_marks() $$;
create function pg_temp.fn() returns text language sql as $$
  select concat_ws('|', p.proacl::text, p.proowner::regrole::text, p.proconfig::text, p.prosecdef, p.provolatile, p.prorettype::regtype::text,
                   pg_get_function_identity_arguments(p.oid))
    from pg_proc p where p.oid = 'public.cover_key(uuid)'::regprocedure $$;
grant execute on all functions in schema pg_temp to public;

:ASA
select pg_temp.is('A: Print PDFs (K1, K2, K3, K4)', concat_ws(' ', pg_temp.pdf(:K1), pg_temp.pdf(:K2), pg_temp.pdf(:K3), pg_temp.pdf(:K4)), 'OK 1 OK 1 OK 1 OK 1');
select pg_temp.is('A: designs (K1, K2, K3)', concat_ws(' ', pg_temp.design(:K1), pg_temp.design(:K2), pg_temp.design(:K3)), 'OK 1 OK 1 OK 1');
select pg_temp.is('A: K1 print, image, Kindle in one insert', pg_temp.record(:K1, public.cover_key(:K1), array['print', 'image', 'kindle']), 'OK 3');
select pg_temp.is('A: K2 print', pg_temp.record(:K2, public.cover_key(:K2), array['print']), 'OK 1');
:ASB
select pg_temp.is('B: KB Print PDF and design', concat_ws(' ', pg_temp.pdf(:KB), pg_temp.design(:KB)), 'OK 1 OK 1');
select pg_temp.is('B: KB print', pg_temp.record(:KB, public.cover_key(:KB), array['print']), 'OK 1');
:OWNER

-- ── Before ──
create temp table snap (n text primary key, v text);
grant all on snap to public;
insert into snap select 'key ' || b.id, public.cover_key(b.id) from public.books b;
insert into snap select 'count ' || t, pg_temp.cnt(t)
  from unnest(array['books', 'pen_names', 'cover_designs', 'cover_exports', 'cover_design_history', 'book_exports']) t;
insert into snap select 'rows ' || t, pg_temp.rows_md5(t)
  from unnest(array['books', 'pen_names', 'cover_designs', 'cover_exports', 'book_exports']) t;
insert into snap values ('fn', pg_temp.fn());
:ASA
insert into snap values ('marks A', pg_temp.marks_text(false));
-- An export spanning the apply: the browser reads the key now (export-dialog.js:317, :352-354) ...
insert into snap values ('span', public.cover_json(:K1) ->> 'key');
:ASB
insert into snap values ('marks B', pg_temp.marks_text(false));
:ASA
select pg_temp.chk('before: no book reads changed',
  not exists (select 1 from public.cover_marks() where print_changed or image_changed or kindle_changed));
select pg_temp.chk('before: the span key equals cover_key', (select v from snap where n = 'span') = public.cover_key(:K1));
:OWNER

-- ── Apply 0039 ──
\ir ../../migrations/0039_cover_key_words.sql

-- ── After ──
select pg_temp.chk('after: one cover_key, still (uuid)',
  (select count(*) from pg_proc where proname = 'cover_key' and pronamespace = 'public'::regnamespace) = 1);
select pg_temp.chk('after: grants, owner, search_path, invoker, stable, return type, arguments equal',
  pg_temp.fn() = (select v from snap where n = 'fn'), pg_temp.fn() || ' vs ' || (select v from snap where n = 'fn'));
select pg_temp.chk('after: security invoker (prosecdef false) and search_path ''''',
  (select not prosecdef and proconfig = array['search_path=""'] from pg_proc where oid = 'public.cover_key(uuid)'::regprocedure));
select pg_temp.chk('after: every key of a book with a design differs (4 books)',
  (select count(*) from snap s join public.cover_designs d on 'key ' || d.book_id = s.n
    where s.v is not null and public.cover_key(d.book_id) is not null and public.cover_key(d.book_id) <> s.v) = 4);
select pg_temp.chk('after: every key is md5 of layers, bg, fmt and words {title, subtitle, pen}',
  (select bool_and(public.cover_key(d.book_id) = md5(jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt,
     'words', jsonb_build_object('title', b.title, 'subtitle', b.subtitle, 'pen', p.name))::text))
     from public.cover_designs d join public.books b on b.id = d.book_id left join public.pen_names p on p.id = b.pen_name_id));
select pg_temp.chk('after: the book without a design still has no key',
  public.cover_key(:K4) is null and (select v from snap where n = 'key ' || :K4) is null);
select pg_temp.chk('after: row counts equal (books, pen_names, cover_designs, cover_exports, cover_design_history, book_exports)',
  (select bool_and(s.v = pg_temp.cnt(substr(s.n, 7))) from snap s where s.n like 'count %'),
  (select string_agg(s.n || ' ' || s.v || '->' || pg_temp.cnt(substr(s.n, 7)), ', ') from snap s where s.n like 'count %'));
select pg_temp.chk('after: rows byte-identical (books, pen_names, cover_designs, cover_exports, book_exports)',
  (select bool_and(s.v = pg_temp.rows_md5(substr(s.n, 6))) from snap s where s.n like 'rows %'),
  (select string_agg(substr(s.n, 6), ',') from snap s where s.n like 'rows %' and s.v <> pg_temp.rows_md5(substr(s.n, 6))));
:ASA
select pg_temp.chk('after: A''s books with an export read changed for each kind they have (Out of date once)',
  (select bool_and(case book_id
     when :K1 then print_changed and image_changed and kindle_changed
     when :K2 then print_changed and image_changed is null and kindle_changed is null
     else print_changed is null and image_changed is null and kindle_changed is null end) from public.cover_marks())
  and (select count(*) from public.cover_marks()) = 4,
  pg_temp.marks_text());
select pg_temp.chk('after: A''s marks differ from before only in the changed flags',
  pg_temp.marks_text(false) = (select v from snap where n = 'marks A'));
select pg_temp.chk('after: cover_json key equals cover_key', public.cover_json(:K1) ->> 'key' = public.cover_key(:K1));
-- ... and sends the rows after the apply: refused once, the retry passes.
select pg_temp.is('after: the export spanning the apply is refused (cover_stale)',
  pg_temp.record(:K1, (select v from snap where n = 'span'), array['print', 'image']), 'P0001 cover_stale%');
select pg_temp.is('after: the retry with today''s key passes', pg_temp.record(:K1, public.cover_json(:K1) ->> 'key', array['print', 'image']), 'OK 2');
select pg_temp.chk('after: K1 print and image fresh again, Kindle still changed (not made again)',
  (select not print_changed and not image_changed and kindle_changed from public.cover_marks(:K1)));
:ASB
select pg_temp.chk('after: B''s book reads changed (print)',
  (select print_changed from public.cover_marks(:KB)) and (select count(*) from public.cover_marks()) = 1);
select pg_temp.chk('after: B''s marks differ from before only in the changed flag',
  pg_temp.marks_text(false) = (select v from snap where n = 'marks B'));
select pg_temp.chk('after: B still cannot read A''s key', public.cover_key(:K1) is null);
:OWNER
