-- 0037 part draft delete (E18.1 Part 2, L3): apply_part_suggestion and
-- apply_part_draft delete the draft row only when their own check would have
-- let it through, read at delete time. Blank rows (and, for an Improve, a row
-- equal to the base) still go. A tab-2 write between the check and the delete
-- stays (race, via a test trigger). Grants, comments, SECURITY INVOKER and
-- search_path are unchanged; the live bodies equal the file.
-- Run from the repo root: supabase/tests/sql/run.sh t0037.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set SERVICE 'reset request.jwt.claim.sub; set role service_role;'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set BOOK1 '''b0000000-0000-4000-8000-000000000001'''
\set BOOK2 '''b0000000-0000-4000-8000-000000000002'''
\set BOOK3 '''b0000000-0000-4000-8000-000000000003'''
\set S1 '''99000000-0000-4000-8000-000000000001'''
\set S2 '''99000000-0000-4000-8000-000000000002'''
\set S3 '''99000000-0000-4000-8000-000000000003'''
\set S4 '''99000000-0000-4000-8000-000000000004'''
\set S5 '''99000000-0000-4000-8000-000000000005'''
\set S6 '''99000000-0000-4000-8000-000000000006'''
\set S7 '''99000000-0000-4000-8000-000000000007'''
\set S8 '''99000000-0000-4000-8000-000000000008'''

create function pg_temp.part(b uuid, k text) returns uuid language sql stable as $$
  select id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.cur(b uuid, k text) returns uuid language sql stable as $$
  select current_version_id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.save(b uuid, k text, t text) returns jsonb language sql as $$
  select public.save_part_version(pg_temp.part(b, k), t, pg_temp.cur(b, k)) $$;
-- A first-draft suggestion, as the server writes it.
create function pg_temp.draft(sid uuid, b uuid, k text, o text) returns void language sql as $$
  insert into public.part_suggestions (id, user_id, book_id, part_id, action, selection, output)
  select sid, p.user_id, p.book_id, p.id, 'ai_draft', '', o from public.book_parts p where p.book_id = b and p.kind = k $$;
-- An Improve suggestion on the current version, as the server writes it.
create function pg_temp.imp(sid uuid, b uuid, k text, sel text, o text) returns void language sql as $$
  insert into public.part_suggestions (id, user_id, book_id, part_id, action, base_version_id, selection, output)
  select sid, p.user_id, p.book_id, p.id, 'improve', p.current_version_id, sel, o from public.book_parts p where p.book_id = b and p.kind = k $$;
-- Accepts an Improve suggestion the way the browser does.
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

-- The race (test only, as the owner). It fires inside each function on the
-- "made current" update, after the typed-text check and before the delete
-- (0036:287 then :290, 0036:406 then :413). It plays tab 2 saving a draft
-- (book_part_drafts takes no part lock). Mode from t0037.race: on = typed
-- text, blank = only spaces, base = the text of the version being replaced.
create table public.t0037_log (part_id uuid, mode text);
create function public.t0037_race() returns trigger language plpgsql security definer set search_path = '' as $$
declare m text := current_setting('t0037.race', true); t text;
begin
  if m = 'on' then t := 'Typed in tab 2';
  elsif m = 'blank' then t := E' \n\t';
  elsif m = 'base' then select v.content into t from public.book_part_versions v where v.id = old.current_version_id;
  else return null;
  end if;
  insert into public.book_part_drafts (part_id, user_id, content, base_version_id)
  values (new.id, new.user_id, t, old.current_version_id)
  on conflict (part_id) do update set content = excluded.content;
  insert into public.t0037_log values (new.id, m);
  return null;
end $$;
create trigger t0037_race after update of current_version_id on public.book_parts
for each row execute function public.t0037_race();

insert into auth.users values (:A);
insert into public.pen_names (id, user_id, name, bio_text) values (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.');
:ASA
insert into public.books (id, pen_name_id, title) values (:BOOK1, :P1, 'One'), (:BOOK2, :P1, 'Two'), (:BOOK3, :P1, 'Three');
update public.book_parts set enabled = true where kind in ('preface', 'acknowledgments', 'foreword');
select pg_temp.chk('setup: book 1 foreword text', (pg_temp.save(:BOOK1, 'foreword', 'Hello there.') ->> 'created') = 'true');
select pg_temp.chk('setup: book 1 acknowledgments text', (pg_temp.save(:BOOK1, 'acknowledgments', 'Thanks all.') ->> 'created') = 'true');
select pg_temp.chk('setup: book 2 foreword text', (pg_temp.save(:BOOK2, 'foreword', 'Hello there.') ->> 'created') = 'true');
select pg_temp.chk('setup: book 3 foreword text', (pg_temp.save(:BOOK3, 'foreword', 'Hello there.') ->> 'created') = 'true');
select pg_temp.chk('setup: book 3 acknowledgments text', (pg_temp.save(:BOOK3, 'acknowledgments', 'Thanks all.') ->> 'created') = 'true');
-- Draft rows that each check lets through.
insert into public.book_part_drafts (part_id, content) values (pg_temp.part(:BOOK1, 'preface'), E' \t');
insert into public.book_part_drafts (part_id, content, base_version_id) values
  (pg_temp.part(:BOOK1, 'foreword'), E'  \n', pg_temp.cur(:BOOK1, 'foreword')),
  (pg_temp.part(:BOOK1, 'acknowledgments'), 'Thanks all.', pg_temp.cur(:BOOK1, 'acknowledgments'));
:SERVICE
select pg_temp.draft(:S1, :BOOK1, 'preface', 'Preface draft.'),
       pg_temp.draft(:S2, :BOOK2, 'preface', 'Preface draft.'),
       pg_temp.draft(:S3, :BOOK2, 'acknowledgments', 'Thanks to [name].'),
       pg_temp.draft(:S8, :BOOK1, 'acknowledgments', 'unused'),
       pg_temp.imp(:S4, :BOOK1, 'foreword', 'Hello there.', 'Hello.'),
       pg_temp.imp(:S5, :BOOK1, 'acknowledgments', 'Thanks all.', 'Thank you all.'),
       pg_temp.imp(:S6, :BOOK2, 'foreword', 'Hello there.', 'Hello.'),
       pg_temp.imp(:S7, :BOOK3, 'foreword', 'Hello there.', 'Hello.') \g /dev/null
insert into public.part_suggestions (id, user_id, book_id, part_id, action, base_version_id, selection, output)
select '99000000-0000-4000-8000-000000000009', p.user_id, p.book_id, p.id, 'improve', p.current_version_id, 'Thanks all.', 'Thank you all.'
  from public.book_parts p where p.book_id = :BOOK3 and p.kind = 'acknowledgments';
:ASA

-- ── 1. No race: the rows each check lets through are still deleted ──
select pg_temp.expect('draft: accepted over a blank draft row', format($q$select public.apply_part_draft(%L)$q$, :S1), 'OK 1');
select pg_temp.chk('draft: the blank row is deleted', pg_temp.row_text(:BOOK1, 'preface') = '<no row>', pg_temp.row_text(:BOOK1, 'preface'));
select pg_temp.expect('draft: accepted with no draft row', format($q$select public.apply_part_draft(%L)$q$, :S2), 'OK 1');
select pg_temp.chk('draft: still no row', pg_temp.row_text(:BOOK2, 'preface') = '<no row>', pg_temp.row_text(:BOOK2, 'preface'));
select pg_temp.expect('improve: accepted over a blank draft row', format($q$select pg_temp.apply_sug(%L)$q$, :S4), 'OK 1');
select pg_temp.chk('improve: the blank row is deleted', pg_temp.row_text(:BOOK1, 'foreword') = '<no row>', pg_temp.row_text(:BOOK1, 'foreword'));
select pg_temp.expect('improve: accepted over a row equal to the base', format($q$select pg_temp.apply_sug(%L)$q$, :S5), 'OK 1');
select pg_temp.chk('improve: the row equal to the base is deleted', pg_temp.row_text(:BOOK1, 'acknowledgments') = '<no row>', pg_temp.row_text(:BOOK1, 'acknowledgments'));
select pg_temp.chk('improve: the new versions are current', pg_temp.cur_text(:BOOK1, 'foreword') = 'Hello.' and pg_temp.cur_text(:BOOK1, 'acknowledgments') = 'Thank you all.');
-- The checks still refuse typed text (0036 behaviour, unchanged).
insert into public.book_part_drafts (part_id, content) values (pg_temp.part(:BOOK1, 'acknowledgments'), 'Thank you all. More');
select pg_temp.expect('draft: still refuses a part with typed text', format($q$select public.apply_part_draft(%L)$q$, :S8), 'P0001 part_not_empty%');

-- ── 2. The race: tab 2 writes between the check and the delete ──
-- apply_part_draft, typed text: the row stays.
select set_config('t0037.race', 'on', false) \g /dev/null
select pg_temp.expect('race draft: accepted', format($q$select public.apply_part_draft(%L)$q$, :S3), 'OK 1');
select set_config('t0037.race', '', false) \g /dev/null
select pg_temp.chk('race draft: the trigger fired inside the function', exists (select 1 from public.t0037_log where part_id = pg_temp.part(:BOOK2, 'acknowledgments') and mode = 'on'));
select pg_temp.chk('race draft: the tab 2 row stays with its text', pg_temp.row_text(:BOOK2, 'acknowledgments') = 'Typed in tab 2', pg_temp.row_text(:BOOK2, 'acknowledgments'));
select pg_temp.chk('race draft: the new version is current', pg_temp.cur_text(:BOOK2, 'acknowledgments') = 'Thanks to [name].', pg_temp.cur_text(:BOOK2, 'acknowledgments'));
select pg_temp.chk('race draft: the suggestion is used', (select used_at is not null and version_id = pg_temp.cur(:BOOK2, 'acknowledgments') from public.part_suggestions where id = :S3));
-- apply_part_suggestion, typed text: the row stays.
select set_config('t0037.race', 'on', false) \g /dev/null
select pg_temp.expect('race improve: accepted', format($q$select pg_temp.apply_sug(%L)$q$, :S6), 'OK 1');
select set_config('t0037.race', '', false) \g /dev/null
select pg_temp.chk('race improve: the trigger fired inside the function', exists (select 1 from public.t0037_log where part_id = pg_temp.part(:BOOK2, 'foreword') and mode = 'on'));
select pg_temp.chk('race improve: the tab 2 row stays with its text', pg_temp.row_text(:BOOK2, 'foreword') = 'Typed in tab 2', pg_temp.row_text(:BOOK2, 'foreword'));
select pg_temp.chk('race improve: the new version is current', pg_temp.cur_text(:BOOK2, 'foreword') = 'Hello.', pg_temp.cur_text(:BOOK2, 'foreword'));
select pg_temp.chk('race improve: the suggestion is used', (select used_at is not null and version_id = pg_temp.cur(:BOOK2, 'foreword') from public.part_suggestions where id = :S6));
-- A late write the check would have let through still goes.
select set_config('t0037.race', 'blank', false) \g /dev/null
select pg_temp.expect('race improve, blank: accepted', format($q$select pg_temp.apply_sug(%L)$q$, :S7), 'OK 1');
select set_config('t0037.race', 'base', false) \g /dev/null
select pg_temp.expect('race improve, equal to base: accepted', format($q$select pg_temp.apply_sug(%L)$q$, '99000000-0000-4000-8000-000000000009'), 'OK 1');
select set_config('t0037.race', '', false) \g /dev/null
select pg_temp.chk('race improve, blank and equal to base: the trigger fired both times',
  (select count(*) = 2 from public.t0037_log where (part_id, mode) in ((pg_temp.part(:BOOK3, 'foreword'), 'blank'), (pg_temp.part(:BOOK3, 'acknowledgments'), 'base'))));
select pg_temp.chk('race improve, blank: the row is deleted', pg_temp.row_text(:BOOK3, 'foreword') = '<no row>', pg_temp.row_text(:BOOK3, 'foreword'));
select pg_temp.chk('race improve, equal to base: the row is deleted', pg_temp.row_text(:BOOK3, 'acknowledgments') = '<no row>', pg_temp.row_text(:BOOK3, 'acknowledgments'));
:OWNER

-- ── 3. Unchanged: SECURITY INVOKER, search_path, signature, grants, comments ──
select pg_temp.chk('both: SECURITY INVOKER, search_path="", returns jsonb',
  (select count(*) = 2 and bool_and(not prosecdef and proconfig = array['search_path=""'] and prorettype = 'jsonb'::regtype)
     from pg_proc where pronamespace = 'public'::regnamespace and proname in ('apply_part_draft', 'apply_part_suggestion')));
select pg_temp.chk('apply_part_suggestion: the same arguments',
  pg_get_function_arguments('public.apply_part_suggestion(uuid,uuid,text)'::regprocedure) = 'p_suggestion_id uuid, p_base_version_id uuid, p_full_text text');
select pg_temp.chk('apply_part_draft: the same arguments (p_pick default null)',
  pg_get_function_arguments('public.apply_part_draft(uuid,int)'::regprocedure) = 'p_suggestion_id uuid, p_pick integer DEFAULT NULL::integer');
select pg_temp.chk('grants: authenticated can run both, anon cannot',
  has_function_privilege('authenticated', 'public.apply_part_draft(uuid,int)', 'execute')
  and has_function_privilege('authenticated', 'public.apply_part_suggestion(uuid,uuid,text)', 'execute')
  and not has_function_privilege('anon', 'public.apply_part_draft(uuid,int)', 'execute')
  and not has_function_privilege('anon', 'public.apply_part_suggestion(uuid,uuid,text)', 'execute'));
select pg_temp.chk('apply_part_suggestion: the 0036 comment',
  obj_description('public.apply_part_suggestion(uuid,uuid,text)'::regprocedure, 'pg_proc')
  = 'E17: accept an Improve suggestion on a part: a new current version with source = the action, the draft deleted, the suggestion used. Raises P0002 suggestion_not_found, part_not_found; P0001 suggestion_used, suggestion_expired, version_conflict, unsaved_draft, suggestion_mismatch, part_too_long. E18: an ai_draft suggestion raises suggestion_mismatch (use apply_part_draft).');
select pg_temp.chk('apply_part_draft: the 0036 comment',
  obj_description('public.apply_part_draft(uuid,int)'::regprocedure, 'pg_proc')
  = 'E18: accept an AI first draft on an empty part (no current version or a blank one, and no typed text): a new current version with source ai_draft, the draft row deleted, the suggestion used; an empty Final part goes back to Draft. p_pick 1 to 3 for a dedication only. Raises P0002 suggestion_not_found, part_not_found; P0001 suggestion_mismatch, suggestion_used, suggestion_expired, part_off, part_not_empty, part_too_long; 22023 bad_pick.');

-- ── 4. The bodies in the database equal the file (md5 + length, as the live query) ──
-- The file is read from the repo root (run.sh is run from there); body 1 is
-- apply_part_suggestion, body 3 apply_part_draft (the text between the $$ marks).
\set f_sug `cd "$(git rev-parse --show-toplevel)" && python3 -I -c 'import hashlib,sys; p=open(sys.argv[1],encoding="utf-8").read().split(chr(36)*2); assert len(p)==5; b=p[int(sys.argv[2])]; print(hashlib.md5(b.encode()).hexdigest(), len(b))' supabase/migrations/0037_part_draft_delete.sql 1`
\set f_drf `cd "$(git rev-parse --show-toplevel)" && python3 -I -c 'import hashlib,sys; p=open(sys.argv[1],encoding="utf-8").read().split(chr(36)*2); assert len(p)==5; b=p[int(sys.argv[2])]; print(hashlib.md5(b.encode()).hexdigest(), len(b))' supabase/migrations/0037_part_draft_delete.sql 3`
select pg_temp.chk('apply_part_suggestion: md5 + length = the 0037 file',
  (select md5(prosrc) || ' ' || length(prosrc) from pg_proc where oid = 'public.apply_part_suggestion(uuid,uuid,text)'::regprocedure) = :'f_sug',
  (select md5(prosrc) || ' ' || length(prosrc) || ' vs file ' || :'f_sug' from pg_proc where oid = 'public.apply_part_suggestion(uuid,uuid,text)'::regprocedure));
select pg_temp.chk('apply_part_draft: md5 + length = the 0037 file',
  (select md5(prosrc) || ' ' || length(prosrc) from pg_proc where oid = 'public.apply_part_draft(uuid,int)'::regprocedure) = :'f_drf',
  (select md5(prosrc) || ' ' || length(prosrc) || ' vs file ' || :'f_drf' from pg_proc where oid = 'public.apply_part_draft(uuid,int)'::regprocedure));
select pg_temp.chk('each body has exactly one E18.1 line, and it is the delete',
  (select bool_and((select count(*) from regexp_split_to_table(prosrc, E'\n') l where l like '%E18.1%') = 1
                   and (select count(*) from regexp_split_to_table(prosrc, E'\n') l where l like '%delete from public.book_part_drafts%E18.1') = 1)
     from pg_proc where pronamespace = 'public'::regnamespace and proname in ('apply_part_draft', 'apply_part_suggestion')));
-- For the STOP report: the values the live query will show.
select 'INFO ' || proname || ' ' || md5(prosrc) || ' ' || length(prosrc) || ' ' || prosecdef || ' ' || proconfig::text
  from pg_proc where pronamespace = 'public'::regnamespace and proname in ('apply_part_draft', 'apply_part_suggestion') order by proname;
