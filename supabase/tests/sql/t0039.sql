-- 0039 cover_key with the book's words (PACKAGE G3 Part 2b, K8): the function
-- (one cover_key(uuid), sql, stable, security invoker, search_path '', the
-- 0030 grants), the formula (md5 of layers, bg, fmt and words {title,
-- subtitle, pen}), what moves the key (title, subtitle, pen name, pen switch,
-- no pen) and what does not (an unrelated book field, another book's words),
-- another user's book (null), the last export reading stale after a title
-- change, the guard refusing an export with the old key, and the "5969dba
-- path" (plan D1): the browser on main 5969dba never computes a key; it reads
-- cover_json.key, reads cover_key again before saving, and records print and
-- image in one insert with that string. On 0039 that path works: fresh after
-- the export, stale after a title change, and fresh again after one export.
-- Every word edit is followed by a Print PDF of the same 54 pages, so the
-- design stays laid out for today's size: "stale" then comes from the key
-- alone, never from cover_marks' "resized".
-- Run: supabase/tests/sql/run.sh t0039.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set P2 '''e0000000-0000-4000-8000-000000000002'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set BOOK1 '''b0000000-0000-4000-8000-000000000001'''
\set BOOK2 '''b0000000-0000-4000-8000-000000000002'''
\set BOOKB '''b0000000-0000-4000-8000-00000000000b'''

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches adults.'), (:P2, :A, 'Mia Stone', null), (:PB, :B, 'Pen B', null);
insert into public.books (id, user_id, pen_name_id, title, subtitle) values
  (:BOOK1, :A, :P1, 'Chair Yoga for Seniors', 'Gentle moves'),
  (:BOOK2, :A, :P1, 'Second Book', null),
  (:BOOKB, :B, :PB, 'B Book', null);
insert into public.book_briefs (book_id, user_id, trim_size) values (:BOOK1, :A, '6x9'), (:BOOK2, :A, '6x9'), (:BOOKB, :B, '6x9');
insert into public.book_formats (book_id, user_id) values (:BOOK1, :A), (:BOOK2, :A), (:BOOKB, :B);

create function pg_temp.is(name text, got text, want text) returns text language sql as $$
  select pg_temp.chk(name, got like want, got) $$;

-- One Final section with text per book (a Print PDF needs one).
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

-- A Print PDF of a book, as the current role (today's format_key and Final list).
create function pg_temp.pdf(b uuid, pages int default 54) returns text language plpgsql as $$
begin
  return pg_temp.err(format($f$insert into public.book_exports (user_id, book_id, format, include, parts, versions, page_count, settings_key, engine)
    values (%L, %L, 'pdf', 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}',
            public.pdf_version_ids(%L), %s, public.format_key(%L), 'typst 0.14.2 · t1')$f$,
    (select user_id from public.books where id = b), b, b, pages, b));
end $$;
create function pg_temp.design(b uuid) returns text language plpgsql as $$
begin
  return pg_temp.err(format($f$insert into public.cover_designs (book_id, fmt, layers, bg) values (%L, public.cover_fmt(%L), '[{"id": 1, "type": "text", "text": "Chair Yoga"}]', '#FFFFFF')$f$, b, b));
end $$;
-- The browser's rows (recordCoverExports) as the one statement PostgREST runs: print and image of a 6 x 9,
-- 54-page, white book (12.3716 x 9.25 in, spine 0.1216; 3712 x 2775 px), both with the key k.
create function pg_temp.record(b uuid, k text, kinds text[] default array['print', 'image']) returns text language plpgsql as $$
begin
  return pg_temp.err(format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_in, height_in, spine_in, width_px, height_px)
    select %L, x.kind, %L, 'e', case when x.kind = 'print' then 12.3716 end, case when x.kind = 'print' then 9.25 end,
           case when x.kind = 'print' then 0.1216 end, case when x.kind = 'image' then 3712 end, case when x.kind = 'image' then 2775 end
      from unnest(%L::text[]) with ordinality x(kind, o) order by x.o$f$, b, k, kinds));
end $$;
-- What the key should be (0039): md5 of layers, bg, fmt and the book's words.
create function pg_temp.want(b uuid) returns text language sql as $$
  select md5(jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt,
           'words', jsonb_build_object('title', bk.title, 'subtitle', bk.subtitle, 'pen', p.name))::text)
    from public.cover_designs d join public.books bk on bk.id = d.book_id left join public.pen_names p on p.id = bk.pen_name_id
   where d.book_id = b $$;
-- The size is today's: the design is laid out for cover_fmt (cover_marks' "resized" is false).
create function pg_temp.sized(b uuid) returns boolean language sql as $$
  select (select d.fmt from public.cover_designs d where d.book_id = b) = public.cover_fmt(b) $$;

create temp table k (step text primary key, key text);
grant all on k to public;
create function pg_temp.keys(s text) returns void language sql as $$
  insert into k values (s, public.cover_key('b0000000-0000-4000-8000-000000000001')) $$;
create function pg_temp.same(a text, b text) returns boolean language sql as $$
  select x.key is not distinct from y.key from k x, k y where x.step = a and y.step = b $$;
grant execute on all functions in schema pg_temp to public;

:ASA
select pg_temp.is('A: a Print PDF of 54 pages (BOOK1)', pg_temp.pdf(:BOOK1), 'OK 1');
select pg_temp.is('A: a design laid out for today''s size (BOOK1)', pg_temp.design(:BOOK1), 'OK 1');
select pg_temp.is('A: a Print PDF and a design (BOOK2)', pg_temp.pdf(:BOOK2) || ' ' || pg_temp.design(:BOOK2), 'OK 1 OK 1');
:ASB
select pg_temp.is('B: a Print PDF and a design (BOOKB)', pg_temp.pdf(:BOOKB) || ' ' || pg_temp.design(:BOOKB), 'OK 1 OK 1');
:OWNER

-- ── 1. The function: signature, kind, grants (as 0030) ──
select pg_temp.chk('one cover_key in public, and it takes (uuid)',
  (select count(*) from pg_proc where proname = 'cover_key' and pronamespace = 'public'::regnamespace) = 1
  and to_regprocedure('public.cover_key(uuid)') is not null);
select pg_temp.chk('cover_key: returns text, sql, stable, security invoker, search_path ''''',
  (select prorettype = 'text'::regtype and l.lanname = 'sql' and provolatile = 's' and not prosecdef
          and proconfig = array['search_path=""']
     from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.cover_key(uuid)'::regprocedure));
select pg_temp.chk('cover_key: takes one argument only (no limit or budget input)',
  (select pronargs = 1 and proargnames = array['p_book_id'] from pg_proc where oid = 'public.cover_key(uuid)'::regprocedure));
select pg_temp.chk('cover_key: execute for postgres, authenticated, service_role only (as 0030)',
  (select array_agg(a.grantee::regrole::text order by a.grantee::regrole::text)
     from pg_proc p cross join lateral aclexplode(p.proacl) a
    where p.oid = 'public.cover_key(uuid)'::regprocedure and a.privilege_type = 'EXECUTE') = array['authenticated', 'postgres', 'service_role'],
  (select proacl::text from pg_proc where oid = 'public.cover_key(uuid)'::regprocedure));
select pg_temp.chk('cover_key: anon cannot execute, no grant to PUBLIC',
  not has_function_privilege('anon', 'public.cover_key(uuid)', 'execute')
  and not exists (select 1 from pg_proc p cross join lateral aclexplode(p.proacl) a
                   where p.oid = 'public.cover_key(uuid)'::regprocedure and a.grantee = 0));

-- ── 2. The formula ──
:ASA
select pg_temp.chk('key: md5 of layers, bg, fmt and words {title, subtitle, pen}',
  public.cover_key(:BOOK1) = pg_temp.want(:BOOK1), public.cover_key(:BOOK1) || ' vs ' || pg_temp.want(:BOOK1));
select pg_temp.chk('key: a book without a pen name and subtitle (words null) is the formula too',
  public.cover_key(:BOOK2) = (select md5(jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt,
     'words', jsonb_build_object('title', 'Second Book', 'subtitle', null, 'pen', 'Nora Hale'))::text)
     from public.cover_designs d where d.book_id = :BOOK2));
select pg_temp.chk('cover_json: key equals cover_key', public.cover_json(:BOOK1) ->> 'key' = public.cover_key(:BOOK1));

-- ── 3. What moves the key, and what does not ──
select pg_temp.keys('0');
:OWNER
update public.books set title = 'Chair Yoga for Older Adults' where id = :BOOK1;
:ASA
select pg_temp.keys('title');
select pg_temp.chk('key changes on a title change', not pg_temp.same('0', 'title'));
:OWNER
update public.books set subtitle = 'Gentle moves, seated' where id = :BOOK1;
:ASA
select pg_temp.keys('subtitle');
select pg_temp.chk('key changes on a subtitle change', not pg_temp.same('title', 'subtitle'));
:OWNER
update public.books set subtitle = null where id = :BOOK1;
:ASA
select pg_temp.keys('nosub');
select pg_temp.chk('key changes when the subtitle goes', not pg_temp.same('subtitle', 'nosub'));
:OWNER
update public.pen_names set name = 'Nora B. Hale' where id = :P1;
:ASA
select pg_temp.keys('pen');
select pg_temp.chk('key changes on a pen name change', not pg_temp.same('nosub', 'pen'));
:OWNER
update public.books set pen_name_id = :P2 where id = :BOOK1;
:ASA
select pg_temp.keys('switch');
select pg_temp.chk('key changes on a pen switch', not pg_temp.same('pen', 'switch'));
:OWNER
update public.books set pen_name_id = null where id = :BOOK1;
:ASA
select pg_temp.keys('nopen');
select pg_temp.chk('key changes when the pen name goes', not pg_temp.same('switch', 'nopen'));
:OWNER
update public.books set series_name = 'Move Well', series_number = 2, current_step = 9 where id = :BOOK1;
:ASA
select pg_temp.keys('series');
select pg_temp.chk('key equal on an unrelated book field (series, step)', pg_temp.same('nopen', 'series'));
:OWNER
update public.books set title = 'Second Book, New' where id = :BOOK2;
update public.pen_names set name = 'Mia R. Stone' where id = :P2;
:ASA
select pg_temp.keys('other');
select pg_temp.chk('key equal on another book''s words and another pen name', pg_temp.same('series', 'other'));
:OWNER
update public.books set title = 'Chair Yoga for Seniors', subtitle = 'Gentle moves', pen_name_id = :P1 where id = :BOOK1;
update public.pen_names set name = 'Nora Hale' where id = :P1;
:ASA
select pg_temp.keys('back');
select pg_temp.chk('the same words again: the key comes back', pg_temp.same('0', 'back'));

-- ── 4. Another user's book ──
select pg_temp.chk('A: cover_key of B''s book is null', public.cover_key(:BOOKB) is null);
:ASB
select pg_temp.chk('B: cover_key of A''s book is null', public.cover_key(:BOOK1) is null);
select pg_temp.chk('B: its own book has a key', public.cover_key(:BOOKB) ~ '^[0-9a-f]{32}$');
:ANON
select pg_temp.expect('anon: cover_key refused', $q$select public.cover_key('b0000000-0000-4000-8000-000000000001')$q$, '42501%');
:ASA

-- ── 5. The 5969dba path (D1): the old browser, on 0039 ──
create temp table s (n text primary key, v text);
grant all on s to public;
select pg_temp.is('a Print PDF of the same 54 pages (today''s words)', pg_temp.pdf(:BOOK1), 'OK 1');
select pg_temp.chk('the design is laid out for today''s size', pg_temp.sized(:BOOK1));
-- export-dialog.js:315-317 reads cover_json.key; :352-354 reads cover_key again and compares.
insert into s values ('k1', public.cover_json(:BOOK1) ->> 'key'), ('k2', public.cover_key(:BOOK1));
select pg_temp.chk('5969dba path: cover_json.key equals cover_key read again', (select v from s where n = 'k1') = (select v from s where n = 'k2'));
select pg_temp.is('5969dba path: print and image in one insert with that key', pg_temp.record(:BOOK1, (select v from s where n = 'k1')), 'OK 2');
select pg_temp.chk('5969dba path: marks fresh (print and image not changed)',
  (select not print_changed and not image_changed and kindle_changed is null from public.cover_marks(:BOOK1)));
-- editor.js:227 compares cover_json.last.print.settings_key with cover_json.key (both server values).
select pg_temp.chk('5969dba path: cover_json last print key equals today''s key',
  public.cover_json(:BOOK1) -> 'last' -> 'print' ->> 'settings_key' = public.cover_json(:BOOK1) ->> 'key');
:OWNER
update public.books set title = 'Chair Yoga for Older Adults' where id = :BOOK1;
:ASA
select pg_temp.is('after the title change: a Print PDF of the same 54 pages', pg_temp.pdf(:BOOK1), 'OK 1');
select pg_temp.chk('after the title change: the size is still today''s (not "resized")', pg_temp.sized(:BOOK1));
select pg_temp.chk('last export reads stale after a title change (print and image changed)',
  (select print_changed and image_changed from public.cover_marks(:BOOK1)),
  (select concat_ws(',', print_changed, image_changed) from public.cover_marks(:BOOK1)));
select pg_temp.chk('5969dba path: cover_json last print key is not today''s key (no Done mark)',
  public.cover_json(:BOOK1) -> 'last' -> 'print' ->> 'settings_key' is distinct from public.cover_json(:BOOK1) ->> 'key');
select pg_temp.is('guard refuses an export with the old key (cover_stale)', pg_temp.record(:BOOK1, (select v from s where n = 'k1')), 'P0001 cover_stale%');
select pg_temp.is('guard refuses the old key on print alone too', pg_temp.record(:BOOK1, (select v from s where n = 'k1'), array['print']), 'P0001 cover_stale%');
select pg_temp.is('5969dba path: the retry with today''s key passes', pg_temp.record(:BOOK1, public.cover_json(:BOOK1) ->> 'key'), 'OK 2');
select pg_temp.chk('…and the marks are fresh again (Out of date once)',
  (select not print_changed and not image_changed from public.cover_marks(:BOOK1)));
select pg_temp.chk('the snapshot of the new print row holds the new title',
  (select e.snapshot ->> 'title' = 'Chair Yoga for Older Adults' from public.cover_exports e
    where e.book_id = :BOOK1 and e.kind = 'print' order by e.created_at desc, e.id desc limit 1));
:OWNER
update public.pen_names set name = 'Nora B. Hale' where id = :P1;
:ASA
select pg_temp.is('after a pen name change: a Print PDF of the same 54 pages', pg_temp.pdf(:BOOK1), 'OK 1');
select pg_temp.chk('last export reads stale after a pen name change, size still today''s',
  pg_temp.sized(:BOOK1) and (select print_changed and image_changed from public.cover_marks(:BOOK1)));
:OWNER
