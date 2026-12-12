-- 0041 upgrade (PRODUCE gate 2, G3 Part 2): rows shaped like live on a database
-- with 0001 to 0040. First the two bugs, proved on 0040: a save in tab A
-- deletes the text typed in tab B (K2), and a pen name rename leaves the 07 key
-- equal (K1). Then 0041 is applied in the same session: no row changes, only
-- the planned lines of the 3 bodies change, the grants stay, and the same steps
-- keep the text and move the key.
-- Run: supabase/tests/sql/run.sh t0041_up.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''

select pg_temp.chk('before: the database stops before 0041 (no G3 line in the 3 bodies)',
  (select count(*) = 3 and bool_and(prosrc not like '%-- G3 K%') from pg_proc
    where pronamespace = 'public'::regnamespace and proname in ('save_version', 'save_part_version', 'qc_inputs_key')));

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.'), (:PB, :B, 'Pen B', null);
insert into public.books (id, user_id, pen_name_id, title) values
  (:K1, :A, :P1, 'Chair Yoga for Seniors'), (:K2, :A, null, 'No Pen Name'), (:KB, :B, :PB, 'B Book');
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;
insert into public.book_formats (book_id, user_id) select id, user_id from public.books;
insert into public.chapters (user_id, book_id, position, kind, title) select user_id, id, 1, 'chapter', 'One' from public.books;
insert into public.sections (user_id, chapter_id, position, title) select user_id, id, 1, 'Start' from public.chapters;
update public.book_parts set enabled = true where book_id = :K1 and kind = 'foreword';

create function pg_temp.sec(b uuid) returns uuid language sql stable security definer as $$
  select s.id from public.sections s join public.chapters c on c.id = s.chapter_id where c.book_id = b $$;
create function pg_temp.part(b uuid) returns uuid language sql stable security definer as $$
  select id from public.book_parts where book_id = b and kind = 'foreword' $$;
create function pg_temp.scur(b uuid) returns uuid language sql stable security definer as $$
  select current_version_id from public.sections where id = pg_temp.sec(b) $$;
create function pg_temp.pcur(b uuid) returns uuid language sql stable security definer as $$
  select current_version_id from public.book_parts where id = pg_temp.part(b) $$;
create function pg_temp.sdraft(b uuid) returns text language sql stable security definer as $$
  select coalesce((select content from public.section_drafts where section_id = pg_temp.sec(b)), '<no row>') $$;
create function pg_temp.pdraft(b uuid) returns text language sql stable security definer as $$
  select coalesce((select content from public.book_part_drafts where part_id = pg_temp.part(b)), '<no row>') $$;
-- Tab B types in the section and in the part (book K1), over any row there.
create function pg_temp.tab_b(txt text) returns void language plpgsql as $$
declare b uuid := 'b0000000-0000-4000-8000-000000000001';
begin
  insert into public.section_drafts (section_id, content, base_version_id) values (pg_temp.sec(b), txt, pg_temp.scur(b))
    on conflict (section_id) do update set content = excluded.content, base_version_id = excluded.base_version_id;
  insert into public.book_part_drafts (part_id, content, base_version_id) values (pg_temp.part(b), txt, pg_temp.pcur(b))
    on conflict (part_id) do update set content = excluded.content, base_version_id = excluded.base_version_id;
end $$;
-- Tab A saves the section and the part.
create function pg_temp.tab_a(txt text) returns text language plpgsql as $$
declare b uuid := 'b0000000-0000-4000-8000-000000000001';
begin
  return (public.save_version(pg_temp.sec(b), txt, pg_temp.scur(b)) ->> 'created') || ' '
      || (public.save_part_version(pg_temp.part(b), txt, pg_temp.pcur(b)) ->> 'created');
end $$;
create function pg_temp.run07(b uuid) returns text language sql as $$
  select pg_temp.err(format($q$insert into public.qc_runs (user_id, book_id, versions, inputs_key, results, sections, words, style)
    select user_id, id, public.qc_versions(id), public.qc_inputs_key(id), '{"items": [], "more": {}, "sources": [], "notes": {"unsaved": 0, "running": 0}}', 1, 1, 'classic'
      from public.books where id = %L$q$, b)) $$;
create function pg_temp.rows_md5(t text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select count(*) || %L || coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x', ' ', chr(10), '-', t) into r;
  return r;
end $$;
grant execute on all functions in schema pg_temp to public;

-- 07 for a book: 'current', 'out of date', or 'no run' (never null).
create function pg_temp.mark(b uuid) returns text language sql stable as $$
  select coalesce((select case current when true then 'current' when false then 'out of date' end from public.qc_mark(b)), 'no run') $$;
grant execute on all functions in schema pg_temp to public;

-- Text in the two other books, so a 07 run is possible there.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000a', false) \g /dev/null
select pg_temp.chk('setup: book 2 has text', public.save_version(pg_temp.sec(:K2), 'Two.', null) ->> 'created' = 'true');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000b', false) \g /dev/null
select pg_temp.chk('setup: the B book has text', public.save_version(pg_temp.sec(:KB), 'B text.', null) ->> 'created' = 'true');
:OWNER

-- ── 1. On 0040: the two bugs ──
:ASA
select pg_temp.chk('setup: first versions', pg_temp.tab_a('One.') = 'true true');
select pg_temp.tab_b('Typed in tab B') \g /dev/null
select pg_temp.chk('0040: tab A saves other text', pg_temp.tab_a('One. Tab A') = 'true true');
select pg_temp.chk('0040 bug K2: the section draft of tab B is DELETED', pg_temp.sdraft(:K1) = '<no row>', pg_temp.sdraft(:K1));
select pg_temp.chk('0040 bug K2: the part draft of tab B is DELETED', pg_temp.pdraft(:K1) = '<no row>', pg_temp.pdraft(:K1));
select pg_temp.tab_b('Typed in tab B') \g /dev/null
select pg_temp.chk('0040: tab A saves the same text again', pg_temp.tab_a('One. Tab A') = 'false false');
select pg_temp.chk('0040 bug K2: both drafts are DELETED on the no-new-version path too', pg_temp.sdraft(:K1) = '<no row>' and pg_temp.pdraft(:K1) = '<no row>');
:OWNER
select public.qc_inputs_key(:K1) as k_old \gset
update public.pen_names set name = 'Nora Vale' where id = :P1;
select pg_temp.chk('0040 bug K1: a pen name rename leaves the key EQUAL', public.qc_inputs_key(:K1) = :'k_old');
update public.pen_names set name = 'Nora Hale' where id = :P1;
-- Rows that must not move: a draft in each table, a 07 run on every book.
:ASA
select pg_temp.tab_b('Still typing in tab B') \g /dev/null
:OWNER
select pg_temp.chk('0040: a 07 run on each of the 3 books', (select count(*) = 3 and bool_and(x = 'OK 1') from (select pg_temp.run07(id) as x from public.books) y));
select pg_temp.chk('0040: the 3 runs read as current', (select string_agg(pg_temp.mark(id), ', ') from public.books) = 'current, current, current');

-- ── Before ──
create temp table fn0 as
  select p.oid::regprocedure::text as sig, p.prosrc, p.proacl::text as acl, p.prosecdef, p.proconfig::text as cfg, p.proowner, p.provolatile, p.proretset,
         md5(pg_get_functiondef(p.oid)) as def
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f';
create temp table snap as
  select c.relname::text as t, pg_temp.rows_md5(c.relname::text) as v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
create temp table keys0 as
  select b.id, public.qc_inputs_key(b.id) as qk, public.qc_versions(b.id) as qv,
         concat_ws(' ', public.format_key(b.id), public.epub_key(b.id), public.cover_key(b.id)) as other_keys from public.books b;
create temp table pol0 as select md5(string_agg(p::text, E'\n' order by p::text)) as v from pg_policies p where schemaname = 'public';

-- ── 2. Apply 0041 ──
\ir ../../migrations/0041_g3_draft_keep_qc_pen.sql

-- ── 3. Nothing but the planned lines changed ──
select pg_temp.chk('rows: every public table is byte-identical', (select bool_and(s.v = pg_temp.rows_md5(s.t)) and count(*) > 30 from snap s),
  (select string_agg(s.t, ', ') from snap s where s.v <> pg_temp.rows_md5(s.t)));
select pg_temp.chk('functions: exactly the 3 are different, none is new or gone',
  (select string_agg(coalesce(a.sig, b.sig), '; ' order by coalesce(a.sig, b.sig) collate "C")
     from fn0 a full join (select p.oid::regprocedure::text as sig, md5(pg_get_functiondef(p.oid)) as def from pg_proc p
                            where p.pronamespace = 'public'::regnamespace and p.prokind = 'f') b on b.sig = a.sig
    where a.def is distinct from b.def) = 'qc_inputs_key(uuid); save_part_version(uuid,text,uuid,boolean); save_version(uuid,text,uuid,boolean)');
select pg_temp.chk('save_version: the new body = the old body with only the 2 delete lines changed',
  (select p.prosrc = replace(a.prosrc, 'delete from public.section_drafts d where d.section_id = p_section_id;',
            'delete from public.section_drafts d where d.section_id = p_section_id and (public.text_is_blank(d.content) or d.content is not distinct from p_content); -- G3 K2')
          and (select count(*) from regexp_matches(p.prosrc, '-- G3 K', 'g')) = 2
     from fn0 a, pg_proc p where a.sig = 'save_version(uuid,text,uuid,boolean)' and p.oid = a.sig::regprocedure));
select pg_temp.chk('save_part_version: the new body = the old body with only the 2 delete lines changed',
  (select p.prosrc = replace(a.prosrc, 'delete from public.book_part_drafts d where d.part_id = p_part_id;',
            'delete from public.book_part_drafts d where d.part_id = p_part_id and (public.text_is_blank(d.content) or d.content is not distinct from p_content); -- G3 K2')
          and (select count(*) from regexp_matches(p.prosrc, '-- G3 K', 'g')) = 2
     from fn0 a, pg_proc p where a.sig = 'save_part_version(uuid,text,uuid,boolean)' and p.oid = a.sig::regprocedure));
select pg_temp.chk('qc_inputs_key: the new body = the old body plus the 2 pen name lines',
  (select a.prosrc = regexp_replace(p.prosrc, '[^\n]*-- G3 K1\n', '', 'g') and (select count(*) from regexp_matches(p.prosrc, '-- G3 K', 'g')) = 2
     from fn0 a, pg_proc p where a.sig = 'qc_inputs_key(uuid)' and p.oid = a.sig::regprocedure));
select pg_temp.chk('the 3: grants, SECURITY INVOKER, search_path, owner and volatility are the same as 0040',
  (select count(*) = 3 and bool_and((select array_agg(x::text order by x::text) from unnest(p.proacl) x) = (select array_agg(x::text order by x::text) from unnest(a.acl::aclitem[]) x)
                                    and not p.prosecdef and not a.prosecdef and p.proconfig::text = a.cfg and p.proowner = a.proowner and p.provolatile = a.provolatile)
     from fn0 a join pg_proc p on p.oid = a.sig::regprocedure where a.sig ~ '^(save_version|save_part_version|qc_inputs_key)\('));
select pg_temp.chk('the 3: the comments name 0041', (select count(*) = 3 and bool_and(obj_description(oid, 'pg_proc') like '%0041%') from pg_proc
  where pronamespace = 'public'::regnamespace and proname in ('save_version', 'save_part_version', 'qc_inputs_key')));
select pg_temp.chk('policies are the same', (select md5(string_agg(p::text, E'\n' order by p::text)) from pg_policies p where schemaname = 'public') = (select v from pol0));

-- ── 4. The one-time effect: 07 is out of date once, every book; nothing else is ──
select pg_temp.chk('every 07 key changes once, with a pen name or not (owner Q3)', (select count(*) = 3 and bool_and(public.qc_inputs_key(k.id) <> k.qk) from keys0 k));
select pg_temp.chk('the 3 saved runs read out of date, and their rows are unchanged', (select string_agg(pg_temp.mark(id), ', ') from public.books) = 'out of date, out of date, out of date');
select pg_temp.chk('the version lists and the 08 and 09 keys are equal', (select bool_and(public.qc_versions(k.id) = k.qv
  and concat_ws(' ', public.format_key(k.id), public.epub_key(k.id), public.cover_key(k.id)) = k.other_keys) from keys0 k));
select pg_temp.chk('run the checks again: 3 new runs', (select count(*) = 3 and bool_and(x = 'OK 1') from (select pg_temp.run07(id) as x from public.books) y));
select pg_temp.chk('run the checks again: the 3 marks are current', (select string_agg(pg_temp.mark(id), ', ') from public.books) = 'current, current, current');

-- ── 5. On 0041: the same steps keep the text and move the key ──
:ASA
select pg_temp.chk('0041: tab A saves over the drafts that were there before 0041', pg_temp.tab_a('One. Tab A again') = 'true true');
select pg_temp.chk('0041 K2: the section draft of tab B is KEPT', pg_temp.sdraft(:K1) = 'Still typing in tab B', pg_temp.sdraft(:K1));
select pg_temp.chk('0041 K2: the part draft of tab B is KEPT', pg_temp.pdraft(:K1) = 'Still typing in tab B', pg_temp.pdraft(:K1));
select pg_temp.chk('0041: tab A saves the same text again', pg_temp.tab_a('One. Tab A again') = 'false false');
select pg_temp.chk('0041 K2: both drafts are KEPT on the no-new-version path too', pg_temp.sdraft(:K1) = 'Still typing in tab B' and pg_temp.pdraft(:K1) = 'Still typing in tab B');
select pg_temp.chk('0041: tab B saves its own text (Use my draft)', pg_temp.tab_a('Still typing in tab B') = 'true true');
select pg_temp.chk('0041: both drafts are gone then (equal to the saved text)', pg_temp.sdraft(:K1) = '<no row>' and pg_temp.pdraft(:K1) = '<no row>');
:OWNER
select public.qc_inputs_key(:K1) as k_new \gset
update public.pen_names set name = 'Nora Vale' where id = :P1;
select pg_temp.chk('0041 K1: a pen name rename CHANGES the key', public.qc_inputs_key(:K1) <> :'k_new');
