-- 0041 (PRODUCE gate 2, G3 Part 2).
-- K2: save_version and save_part_version delete the draft row only when it is
-- blank or equal to the saved text. Text typed in another tab stays, on every
-- path: a new version, the same text again (no new version), and a version
-- that is not made current. Restore still waits for that draft (unchanged).
-- K1: qc_inputs_key reads the pen name's name, so a rename makes a 07 run out
-- of date. The bio and the voice do not.
-- Names that start with "K1:" or "K2:" fail on 0040 (the bug); the rest pass
-- on both. Run: supabase/tests/sql/run.sh t0041.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set P2 '''e0000000-0000-4000-8000-000000000002'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set BOOK1 '''b0000000-0000-4000-8000-000000000001'''
\set BOOK2 '''b0000000-0000-4000-8000-000000000002'''
\set BOOKB '''b0000000-0000-4000-8000-00000000000b'''
\set C1 '''c0000000-0000-4000-8000-000000000001'''
\set CB '''c0000000-0000-4000-8000-00000000000b'''
\set S1 '''d0000000-0000-4000-8000-000000000001'''
\set SB '''d0000000-0000-4000-8000-00000000000b'''

-- ── Helpers: t is 'section' or 'part' (A's section S1, A's book 1 foreword) ──
create function pg_temp.tid(t text) returns uuid language sql stable security definer as $$
  select case t when 'section' then 'd0000000-0000-4000-8000-000000000001'::uuid
         else (select id from public.book_parts where book_id = 'b0000000-0000-4000-8000-000000000001' and kind = 'foreword') end $$;
create function pg_temp.cur(t text) returns uuid language sql stable security definer as $$
  select case t when 'section' then (select current_version_id from public.sections where id = pg_temp.tid(t))
         else (select current_version_id from public.book_parts where id = pg_temp.tid(t)) end $$;
create function pg_temp.cur_text(t text) returns text language sql stable security definer as $$
  select case t when 'section' then (select content from public.section_versions where id = pg_temp.cur(t))
         else (select content from public.book_part_versions where id = pg_temp.cur(t)) end $$;
create function pg_temp.nver(t text) returns int language sql stable security definer as $$
  select case t when 'section' then (select count(*)::int from public.section_versions where section_id = pg_temp.tid(t))
         else (select count(*)::int from public.book_part_versions where part_id = pg_temp.tid(t)) end $$;
-- The draft row: '<text> @<base version id>', or '<no row>'.
create function pg_temp.row_now(t text) returns text language sql stable security definer as $$
  select coalesce(case t when 'section' then (select content || ' @' || coalesce(base_version_id::text, '-') from public.section_drafts where section_id = pg_temp.tid(t))
         else (select content || ' @' || coalesce(base_version_id::text, '-') from public.book_part_drafts where part_id = pg_temp.tid(t)) end, '<no row>') $$;
-- Tab B's autosave: an upsert, as the browser writes it (runs as the caller).
create function pg_temp.type_in_b(t text, txt text) returns void language plpgsql as $$
begin
  if t = 'section' then
    insert into public.section_drafts (section_id, content, base_version_id) values (pg_temp.tid(t), txt, pg_temp.cur(t))
    on conflict (section_id) do update set content = excluded.content, base_version_id = excluded.base_version_id;
  else
    insert into public.book_part_drafts (part_id, content, base_version_id) values (pg_temp.tid(t), txt, pg_temp.cur(t))
    on conflict (part_id) do update set content = excluded.content, base_version_id = excluded.base_version_id;
  end if;
end $$;
create function pg_temp.no_draft(t text) returns void language sql security definer as $$
  delete from public.section_drafts where t = 'section' and section_id = pg_temp.tid(t);
  delete from public.book_part_drafts where t = 'part' and part_id = pg_temp.tid(t) $$;
-- Tab A's save (runs as the caller).
create function pg_temp.save(t text, txt text, make_cur boolean default true) returns jsonb language plpgsql as $$
begin
  if t = 'section' then return public.save_version(pg_temp.tid(t), txt, pg_temp.cur(t), make_cur); end if;
  return public.save_part_version(pg_temp.tid(t), txt, pg_temp.cur(t), make_cur);
end $$;
create function pg_temp.restore(t text, v uuid) returns jsonb language plpgsql as $$
begin
  if t = 'section' then return public.restore_version(pg_temp.tid(t), v, pg_temp.cur(t)); end if;
  return public.restore_part_version(pg_temp.tid(t), v, pg_temp.cur(t));
end $$;
create function pg_temp.first_version(t text) returns uuid language sql stable security definer as $$
  select case t when 'section' then (select id from public.section_versions where section_id = pg_temp.tid(t) and version_no = 1)
         else (select id from public.book_part_versions where part_id = pg_temp.tid(t) and version_no = 1) end $$;
create function pg_temp.key(b uuid default 'b0000000-0000-4000-8000-000000000001') returns text language sql stable as $$
  select public.qc_inputs_key(b) $$;

-- The K2 cases, the same for a section and a part. One line per case.
create function pg_temp.k2(t text) returns setof text language plpgsql as $$
declare v jsonb; n0 int; base0 text; e text;
begin
  -- 1. A new version while tab B holds other text.
  perform pg_temp.save(t, 'One.');
  perform pg_temp.type_in_b(t, 'One. Typed in tab B');
  base0 := pg_temp.cur(t)::text; n0 := pg_temp.nver(t);
  v := pg_temp.save(t, 'One. Saved in tab A');
  return next pg_temp.chk(t || ': a save over tab B''s draft makes the new version, current',
    v ->> 'created' = 'true' and pg_temp.nver(t) = n0 + 1 and pg_temp.cur(t)::text = v ->> 'id' and pg_temp.cur_text(t) = 'One. Saved in tab A', v::text);
  return next pg_temp.chk('K2: ' || t || ': a new version keeps tab B''s draft, text and base unchanged',
    pg_temp.row_now(t) = 'One. Typed in tab B @' || base0, pg_temp.row_now(t));

  -- 2. The same text again: no new version.
  perform pg_temp.type_in_b(t, 'Typed in tab B, again');
  base0 := pg_temp.cur(t)::text; n0 := pg_temp.nver(t);
  v := pg_temp.save(t, 'One. Saved in tab A');
  return next pg_temp.chk(t || ': the same text again makes no version', v ->> 'created' = 'false' and pg_temp.nver(t) = n0, v::text);
  return next pg_temp.chk('K2: ' || t || ': the same text again keeps tab B''s draft',
    pg_temp.row_now(t) = 'Typed in tab B, again @' || base0, pg_temp.row_now(t));

  -- 3. A version that is not made current.
  perform pg_temp.type_in_b(t, 'Typed in tab B, third');
  v := pg_temp.save(t, 'A side copy.', false);
  return next pg_temp.chk(t || ': a side copy is saved and is not current', v ->> 'created' = 'true' and pg_temp.cur_text(t) = 'One. Saved in tab A', v::text);
  return next pg_temp.chk('K2: ' || t || ': a version that is not current keeps tab B''s draft',
    pg_temp.row_now(t) = 'Typed in tab B, third @' || pg_temp.cur(t), pg_temp.row_now(t));

  -- 4. Equal means equal: one more space is other text.
  perform pg_temp.type_in_b(t, 'Two. ');
  base0 := pg_temp.cur(t)::text;
  perform pg_temp.save(t, 'Two.');
  return next pg_temp.chk('K2: ' || t || ': a draft with one more space at the end stays (no trim)',
    pg_temp.row_now(t) = 'Two.  @' || base0, pg_temp.row_now(t));

  -- 5. Restore still waits for the draft that stayed.
  perform pg_temp.type_in_b(t, 'Typed in tab B, fourth');
  perform pg_temp.save(t, 'Three.');
  n0 := pg_temp.nver(t);
  e := pg_temp.err(format('select pg_temp.restore(%L, %L)', t, pg_temp.first_version(t)));
  return next pg_temp.chk('K2: ' || t || ': restore waits for the draft that stayed after a save', e like 'P0001 unsaved_draft%' and pg_temp.nver(t) = n0, e);

  -- 6. Still deleted: the equal draft, on all 3 paths.
  perform pg_temp.type_in_b(t, 'Four.');
  perform pg_temp.save(t, 'Four.');
  return next pg_temp.chk(t || ': a draft equal to the new version is deleted', pg_temp.row_now(t) = '<no row>' and pg_temp.cur_text(t) = 'Four.', pg_temp.row_now(t));
  perform pg_temp.type_in_b(t, 'Four.');
  v := pg_temp.save(t, 'Four.');
  return next pg_temp.chk(t || ': a draft equal to the current text is deleted, no version', pg_temp.row_now(t) = '<no row>' and v ->> 'created' = 'false', pg_temp.row_now(t));
  perform pg_temp.type_in_b(t, 'Keep this one.');
  v := pg_temp.save(t, 'Keep this one.', false);
  return next pg_temp.chk(t || ': "Keep saved version" (the draft saved, not current) deletes it', pg_temp.row_now(t) = '<no row>' and pg_temp.cur_text(t) = 'Four.', pg_temp.row_now(t));
  perform pg_temp.type_in_b(t, 'Use my draft.');
  v := pg_temp.save(t, 'Use my draft.');
  return next pg_temp.chk(t || ': "Use my draft" (the draft saved, current) deletes it', pg_temp.row_now(t) = '<no row>' and pg_temp.cur_text(t) = 'Use my draft.', pg_temp.row_now(t));

  -- 7. Still deleted: a blank draft, on both delete lines.
  perform pg_temp.type_in_b(t, E' \n\t');
  perform pg_temp.save(t, 'Five.');
  return next pg_temp.chk(t || ': a blank draft is deleted by a new version', pg_temp.row_now(t) = '<no row>', pg_temp.row_now(t));
  perform pg_temp.type_in_b(t, '');
  perform pg_temp.save(t, 'Five.');
  return next pg_temp.chk(t || ': an empty draft is deleted by the same text again', pg_temp.row_now(t) = '<no row>', pg_temp.row_now(t));
  perform pg_temp.save(t, 'Six.');
  return next pg_temp.chk(t || ': a save with no draft row is fine', pg_temp.row_now(t) = '<no row>' and pg_temp.cur_text(t) = 'Six.');

  -- 8. Restore, unchanged: refused over typed text, fine over the same text.
  perform pg_temp.type_in_b(t, 'Typed, then Restore');
  e := pg_temp.err(format('select pg_temp.restore(%L, %L)', t, pg_temp.first_version(t)));
  return next pg_temp.chk(t || ': restore is refused over typed text and the row stays', e like 'P0001 unsaved_draft%' and pg_temp.row_now(t) like 'Typed, then Restore @%', e);
  perform pg_temp.type_in_b(t, 'Six.');
  v := pg_temp.restore(t, pg_temp.first_version(t));
  return next pg_temp.chk(t || ': restore over a draft equal to the current text works and deletes it', pg_temp.row_now(t) = '<no row>' and pg_temp.cur_text(t) = 'One.', v::text);

  -- 9. A refused save (an old base) touches no draft.
  perform pg_temp.type_in_b(t, 'Seven.');
  e := pg_temp.err(format('select public.%s(%L, %L, %L)', case t when 'section' then 'save_version' else 'save_part_version' end, pg_temp.tid(t), 'Seven.', pg_temp.first_version(t)));
  return next pg_temp.chk(t || ': a version_conflict keeps the draft row', e like 'P0001 version_conflict%' and pg_temp.row_now(t) like 'Seven. @%', e);
  perform pg_temp.no_draft(t);
end $$;
grant execute on all functions in schema pg_temp to public;

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.'), (:P2, :A, 'Second Pen', null), (:PB, :B, 'Pen B', null);
insert into public.books (id, user_id, pen_name_id, title) values
  (:BOOK1, :A, :P1, 'One'), (:BOOK2, :A, null, 'Two'), (:BOOKB, :B, :PB, 'B Book');
insert into public.chapters (id, user_id, book_id, position, kind, title) values
  (:C1, :A, :BOOK1, 1, 'chapter', 'One'), (:CB, :B, :BOOKB, 1, 'chapter', 'B one');
insert into public.sections (id, user_id, chapter_id, position, title) values
  (:S1, :A, :C1, 1, 'Start'), (:SB, :B, :CB, 1, 'B start');
update public.book_parts set enabled = true where book_id = :BOOK1 and kind = 'foreword';

-- ── 1. The three functions: invoker, search_path, grants, arguments ──
select pg_temp.chk(f.n || ': SECURITY INVOKER, search_path empty',
  (select not p.prosecdef and p.proconfig = array['search_path=""'] from pg_proc p where p.oid = to_regprocedure(f.n)))
  from unnest(array['public.save_version(uuid,text,uuid,boolean)', 'public.save_part_version(uuid,text,uuid,boolean)', 'public.qc_inputs_key(uuid)']) f(n);
select pg_temp.chk(f.n || ': authenticated may run it, anon may not, PUBLIC has no grant',
  has_function_privilege('authenticated', f.n, 'execute') and not has_function_privilege('anon', f.n, 'execute')
  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a where p.oid = to_regprocedure(f.n) and a.grantee = 0))
  from unnest(array['public.save_version(uuid,text,uuid,boolean)', 'public.save_part_version(uuid,text,uuid,boolean)', 'public.qc_inputs_key(uuid)']) f(n);
select pg_temp.chk('one function per name, the same arguments as before (no limit is an input)',
  (select string_agg(proname || '(' || pg_get_function_identity_arguments(oid) || ')', '; ' order by proname) from pg_proc
    where pronamespace = 'public'::regnamespace and proname in ('save_version', 'save_part_version', 'qc_inputs_key'))
  = 'qc_inputs_key(p_book_id uuid); save_part_version(p_part_id uuid, p_content text, p_base_version_id uuid, p_make_current boolean); save_version(p_section_id uuid, p_content text, p_base_version_id uuid, p_make_current boolean)');

-- ── 2. K2, a section and a part ──
:ASA
select * from pg_temp.k2('section');
select * from pg_temp.k2('part');

-- ── 3. K1: the pen name in qc_inputs_key ──
create temp table k (n text primary key, v text);
insert into k values ('0', pg_temp.key()), ('book2', pg_temp.key(:BOOK2));
select pg_temp.expect('a 07 run on book 1', format($q$insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style) values (%L, public.qc_versions(%L), public.qc_inputs_key(%L), '{"items": [], "more": {}, "sources": [], "notes": {"unsaved": 0, "running": 0}}', 1, 1, 'classic')$q$, :BOOK1, :BOOK1, :BOOK1), 'OK 1');
select pg_temp.chk('07 is current after the run', (select current from public.qc_mark(:BOOK1)));
select pg_temp.expect('rename the pen name', format($q$update public.pen_names set name = 'Nora Vale' where id = %L$q$, :P1), 'OK 1');
select pg_temp.chk('K1: a pen name rename changes the key', pg_temp.key() <> (select v from k where n = '0'), pg_temp.key());
select pg_temp.chk('K1: 07 reads out of date after the rename', (select current is false from public.qc_mark(:BOOK1)));
select pg_temp.expect('K1: a run made before the rename is refused as stale', format($q$insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style) values (%L, public.qc_versions(%L), %L, '{"items": [], "more": {}, "sources": [], "notes": {"unsaved": 0, "running": 0}}', 1, 1, 'classic')$q$, :BOOK1, :BOOK1, (select v from k where n = '0')), 'P0001 qc_stale%');
select pg_temp.chk('a rename does not move a book with no pen name', pg_temp.key(:BOOK2) = (select v from k where n = 'book2'));
select pg_temp.expect('the old name again', format($q$update public.pen_names set name = 'Nora Hale' where id = %L$q$, :P1), 'OK 1');
select pg_temp.chk('the old name gives the old key, and 07 is current again', pg_temp.key() = (select v from k where n = '0') and (select current from public.qc_mark(:BOOK1)));
select pg_temp.expect('a new bio and voice', format($q$update public.pen_names set bio_text = 'A new bio.', voice = '{}' where id = %L$q$, :P1), 'OK 1');
select pg_temp.chk('the bio and the voice do not change the key', pg_temp.key() = (select v from k where n = '0'));
select pg_temp.expect('rename a pen name the book does not use', format($q$update public.pen_names set name = 'Other Pen' where id = %L$q$, :P2), 'OK 1');
select pg_temp.chk('another pen name does not change the key', pg_temp.key() = (select v from k where n = '0'));
select pg_temp.expect('the book takes another pen name', format($q$update public.books set pen_name_id = %L where id = %L$q$, :P2, :BOOK1), 'OK 1');
select pg_temp.chk('K1: another pen name on the book changes the key', pg_temp.key() <> (select v from k where n = '0'));
select pg_temp.expect('the book has no pen name', format($q$update public.books set pen_name_id = null where id = %L$q$, :BOOK1), 'OK 1');
select pg_temp.chk('K1: no pen name changes the key, and the key is still an md5', pg_temp.key() <> (select v from k where n = '0') and pg_temp.key() ~ '^[0-9a-f]{32}$', pg_temp.key());
update public.books set pen_name_id = :P1 where id = :BOOK1;
select pg_temp.chk('the first pen name again: the first key', pg_temp.key() = (select v from k where n = '0'));

-- ── 4. Another account ──
select pg_temp.type_in_b('section', 'A is typing'), pg_temp.type_in_b('part', 'A is typing') \g /dev/null
:ASB
select pg_temp.expect('B: save_version on A''s section reads as missing', format($q$select public.save_version(%L, 'A is typing', null)$q$, :S1), 'P0002 section_not_found%');
select pg_temp.expect('B: save_part_version on A''s part reads as missing', format($q$select public.save_part_version(%L, 'A is typing', null)$q$, pg_temp.tid('part')), 'P0002 part_not_found%');
select pg_temp.chk('B: A''s drafts are still there', pg_temp.row_now('section') like 'A is typing @%' and pg_temp.row_now('part') like 'A is typing @%');
select pg_temp.chk('B: qc_inputs_key of A''s book is null, of B''s own book an md5', pg_temp.key() is null and pg_temp.key(:BOOKB) ~ '^[0-9a-f]{32}$');
select pg_temp.expect('B: renames 0 of A''s pen names', format($q$update public.pen_names set name = 'X' where id = %L$q$, :P1), 'OK 0');
select pg_temp.expect('B: saves B''s own section', format($q$select public.save_version(%L, 'B text', null)$q$, :SB), 'OK 1');
:OWNER
select pg_temp.chk('B''s save left A''s drafts and key alone', pg_temp.row_now('section') like 'A is typing @%' and pg_temp.row_now('part') like 'A is typing @%' and pg_temp.key() = (select v from k where n = '0'));
set role anon;
select pg_temp.expect('anon: save_version refused', format($q$select public.save_version(%L, 'x', null)$q$, :S1), '42501%');
select pg_temp.expect('anon: save_part_version refused', format($q$select public.save_part_version(%L, 'x', null)$q$, :S1), '42501%');
select pg_temp.expect('anon: qc_inputs_key refused', format($q$select public.qc_inputs_key(%L)$q$, :BOOK1), '42501%');
:OWNER
