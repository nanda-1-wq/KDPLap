-- 0037 upgrade (E18.1 Part 2, L3): on a database with 0001 to 0036, the race
-- (tab 2 writes typed text between the check and the delete) loses the typed
-- text in both functions: the bug, proved. Then 0037 is applied: each body is
-- the 0036 body with only the delete line changed, the grants and comments
-- stay, and the same race keeps the typed text.
-- Run: supabase/tests/sql/run.sh t0037_up.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set SERVICE 'reset request.jwt.claim.sub; set role service_role;'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set BOOK1 '''b0000000-0000-4000-8000-000000000001'''
\set BOOK2 '''b0000000-0000-4000-8000-000000000002'''
\set S1 '''99000000-0000-4000-8000-000000000001'''
\set S2 '''99000000-0000-4000-8000-000000000002'''
\set S3 '''99000000-0000-4000-8000-000000000003'''
\set S4 '''99000000-0000-4000-8000-000000000004'''

create function pg_temp.part(b uuid, k text) returns uuid language sql stable as $$
  select id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.cur(b uuid, k text) returns uuid language sql stable as $$
  select current_version_id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.save(b uuid, k text, t text) returns jsonb language sql as $$
  select public.save_part_version(pg_temp.part(b, k), t, pg_temp.cur(b, k)) $$;
create function pg_temp.draft(sid uuid, b uuid, k text, o text) returns void language sql as $$
  insert into public.part_suggestions (id, user_id, book_id, part_id, action, selection, output)
  select sid, p.user_id, p.book_id, p.id, 'ai_draft', '', o from public.book_parts p where p.book_id = b and p.kind = k $$;
create function pg_temp.imp(sid uuid, b uuid, k text, sel text, o text) returns void language sql as $$
  insert into public.part_suggestions (id, user_id, book_id, part_id, action, base_version_id, selection, output)
  select sid, p.user_id, p.book_id, p.id, 'improve', p.current_version_id, sel, o from public.book_parts p where p.book_id = b and p.kind = k $$;
create function pg_temp.apply_sug(sid uuid) returns jsonb language plpgsql as $$
declare s public.part_suggestions; v public.book_part_versions;
begin
  select * into s from public.part_suggestions where id = sid;
  select x.* into v from public.book_parts p join public.book_part_versions x on x.id = p.current_version_id where p.id = s.part_id;
  return public.apply_part_suggestion(sid, v.id, replace(v.content, s.selection, s.output));
end $$;
create function pg_temp.row_text(b uuid, k text) returns text language sql stable as $$
  select coalesce((select d.content from public.book_part_drafts d where d.part_id = pg_temp.part(b, k)), '<no row>') $$;
create function pg_temp.cur_text(b uuid, k text) returns text language sql stable as $$
  select v.content from public.book_parts p join public.book_part_versions v on v.id = p.current_version_id where p.id = pg_temp.part(b, k) $$;
grant execute on all functions in schema pg_temp to public;

select pg_temp.chk('before: the database stops before 0037 (no E18.1 line in either body)',
  (select count(*) = 2 and bool_and(prosrc not like '%E18.1%') from pg_proc
    where pronamespace = 'public'::regnamespace and proname in ('apply_part_draft', 'apply_part_suggestion')));

-- The 0036 state, kept to compare after 0037.
create table public.t0037_before as
select proname, prosrc, proacl::text as acl, obj_description(oid, 'pg_proc') as cmt, prosecdef, proconfig::text as cfg, proowner
  from pg_proc where pronamespace = 'public'::regnamespace and proname in ('apply_part_draft', 'apply_part_suggestion');

-- The race (test only, as the owner): as in t0037.sql, mode 'on' only.
create table public.t0037_log (part_id uuid, mode text);
create function public.t0037_race() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('t0037.race', true) = 'on' then
    insert into public.book_part_drafts (part_id, user_id, content, base_version_id)
    values (new.id, new.user_id, 'Typed in tab 2', old.current_version_id)
    on conflict (part_id) do update set content = excluded.content;
    insert into public.t0037_log values (new.id, 'on');
  end if;
  return null;
end $$;
create trigger t0037_race after update of current_version_id on public.book_parts
for each row execute function public.t0037_race();

insert into auth.users values (:A);
insert into public.pen_names (id, user_id, name, bio_text) values (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.');
:ASA
insert into public.books (id, pen_name_id, title) values (:BOOK1, :P1, 'One'), (:BOOK2, :P1, 'Two');
update public.book_parts set enabled = true where kind in ('preface', 'foreword');
select pg_temp.chk('setup: book 1 foreword text', (pg_temp.save(:BOOK1, 'foreword', 'Hello there.') ->> 'created') = 'true');
select pg_temp.chk('setup: book 2 foreword text', (pg_temp.save(:BOOK2, 'foreword', 'Hello there.') ->> 'created') = 'true');
:SERVICE
select pg_temp.draft(:S1, :BOOK1, 'preface', 'Preface draft.'),
       pg_temp.imp(:S2, :BOOK1, 'foreword', 'Hello there.', 'Hello.'),
       pg_temp.draft(:S3, :BOOK2, 'preface', 'Preface draft.'),
       pg_temp.imp(:S4, :BOOK2, 'foreword', 'Hello there.', 'Hello.') \g /dev/null
:ASA

-- ── 1. On 0036: the race loses the typed text (the bug) ──
select set_config('t0037.race', 'on', false) \g /dev/null
select pg_temp.expect('0036 race draft: accepted', format($q$select public.apply_part_draft(%L)$q$, :S1), 'OK 1');
select pg_temp.expect('0036 race improve: accepted', format($q$select pg_temp.apply_sug(%L)$q$, :S2), 'OK 1');
select set_config('t0037.race', '', false) \g /dev/null
select pg_temp.chk('0036 race: the trigger fired inside both functions',
  (select count(*) = 2 from public.t0037_log where part_id in (pg_temp.part(:BOOK1, 'preface'), pg_temp.part(:BOOK1, 'foreword'))));
select pg_temp.chk('0036 race draft: the tab 2 row is DELETED (the bug)', pg_temp.row_text(:BOOK1, 'preface') = '<no row>', pg_temp.row_text(:BOOK1, 'preface'));
select pg_temp.chk('0036 race improve: the tab 2 row is DELETED (the bug)', pg_temp.row_text(:BOOK1, 'foreword') = '<no row>', pg_temp.row_text(:BOOK1, 'foreword'));
:OWNER

-- ── 2. Apply 0037 ──
\ir ../../migrations/0037_part_draft_delete.sql

-- ── 3. Only the delete line changed; everything else stays ──
select pg_temp.chk('apply_part_draft: the new body = the 0036 body with only the delete line changed',
  (select b.prosrc = replace(a.prosrc,
            '  delete from public.book_part_drafts d where d.part_id = s.part_id;',
            '  delete from public.book_part_drafts d where d.part_id = s.part_id and public.text_is_blank(d.content); -- E18.1')
          and (select count(*) from regexp_split_to_table(a.prosrc, E'\n') l where l = '  delete from public.book_part_drafts d where d.part_id = s.part_id;') = 1
     from public.t0037_before a, pg_proc b
    where a.proname = 'apply_part_draft' and b.oid = 'public.apply_part_draft(uuid,int)'::regprocedure));
select pg_temp.chk('apply_part_suggestion: the new body = the 0036 body with only the delete line changed',
  (select b.prosrc = replace(a.prosrc,
            '  delete from public.book_part_drafts d where d.part_id = s.part_id;',
            '  delete from public.book_part_drafts d where d.part_id = s.part_id and (public.text_is_blank(d.content) or d.content is not distinct from v_base.content); -- E18.1')
          and (select count(*) from regexp_split_to_table(a.prosrc, E'\n') l where l = '  delete from public.book_part_drafts d where d.part_id = s.part_id;') = 1
     from public.t0037_before a, pg_proc b
    where a.proname = 'apply_part_suggestion' and b.oid = 'public.apply_part_suggestion(uuid,uuid,text)'::regprocedure));
select pg_temp.chk('both: grants, comment, SECURITY INVOKER, search_path and owner are the same as 0036',
  (select count(*) = 2 and bool_and(b.proacl::text is not distinct from a.acl and obj_description(b.oid, 'pg_proc') is not distinct from a.cmt
                                    and b.prosecdef = a.prosecdef and not b.prosecdef and b.proconfig::text = a.cfg and b.proowner = a.proowner)
     from public.t0037_before a join pg_proc b on b.proname = a.proname and b.pronamespace = 'public'::regnamespace));
select pg_temp.chk('the 0036 race results are untouched by 0037 (rows still gone, versions current)',
  pg_temp.row_text(:BOOK1, 'preface') = '<no row>' and pg_temp.row_text(:BOOK1, 'foreword') = '<no row>'
  and pg_temp.cur_text(:BOOK1, 'preface') = 'Preface draft.' and pg_temp.cur_text(:BOOK1, 'foreword') = 'Hello.');

-- ── 4. On 0037: the same race keeps the typed text ──
:ASA
select set_config('t0037.race', 'on', false) \g /dev/null
select pg_temp.expect('0037 race draft: accepted', format($q$select public.apply_part_draft(%L)$q$, :S3), 'OK 1');
select pg_temp.expect('0037 race improve: accepted', format($q$select pg_temp.apply_sug(%L)$q$, :S4), 'OK 1');
select set_config('t0037.race', '', false) \g /dev/null
select pg_temp.chk('0037 race: the trigger fired inside both functions',
  (select count(*) = 2 from public.t0037_log where part_id in (pg_temp.part(:BOOK2, 'preface'), pg_temp.part(:BOOK2, 'foreword'))));
select pg_temp.chk('0037 race draft: the tab 2 row is KEPT', pg_temp.row_text(:BOOK2, 'preface') = 'Typed in tab 2', pg_temp.row_text(:BOOK2, 'preface'));
select pg_temp.chk('0037 race improve: the tab 2 row is KEPT', pg_temp.row_text(:BOOK2, 'foreword') = 'Typed in tab 2', pg_temp.row_text(:BOOK2, 'foreword'));
select pg_temp.chk('0037 race: the new versions are current and the suggestions used',
  pg_temp.cur_text(:BOOK2, 'preface') = 'Preface draft.' and pg_temp.cur_text(:BOOK2, 'foreword') = 'Hello.'
  and (select bool_and(used_at is not null) from public.part_suggestions where id in (:S3, :S4)));
:OWNER
