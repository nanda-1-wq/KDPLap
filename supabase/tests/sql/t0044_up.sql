-- 0044 upgrade (v3 stage 3, before Part 9): pages and snapshots are saved on a database with 0001 to 0043,
-- through the real guards, then 0044 is applied in the same session, in one transaction as the live apply does.
-- K1: the page NicheInk makes today (5 header pictures, the cover marker, an own picture with its tick) and
-- 2 snapshots. K2: the 5 module types that keep their shape. K3: an empty page. K4: an overlay as 0043 took it.
-- After: every row, date and grant is byte-equal, 3 functions have a new body, and the old pages still save.
-- K4 shows what 0044 asks of an old overlay: it stays readable and needs its look on the next save. The live
-- database has 0 rows in both tables (Dec 22), and the app cannot make an overlay before Part 9.
-- Run: supabase/tests/sql/run.sh t0044_up.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set K4 '''b0000000-0000-4000-8000-000000000004'''
\set PIC '''ac000000-0000-4000-8000-000000000001'''

select pg_temp.chk('before: the database stops at 0043 (an overlay needs no look)', to_regclass('public.book_aplus') is not null
  and public.aplus_modules_ok('[{"id": "m1", "type": "image_overlay", "role": null, "text": {"heading": "", "body": ""}, "pics": []}]'));

insert into auth.users values (:A);
insert into public.books (id, user_id, title) values (:K1, :A, 'Chair Yoga'), (:K2, :A, 'Second'), (:K3, :A, 'Third'), (:K4, :A, 'Fourth');

create function pg_temp.mod(i text, t text, pics jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_object('id', i, 'type', t, 'role', null, 'text', jsonb_build_object('heading', 'H ' || i, 'body', 'Body é'), 'pics', pics) $$;
create function pg_temp.pic(i text, more jsonb default '{}') returns jsonb language sql immutable as $$
  select '{"bg": "#1F3A5F", "layers": [{"id": 1, "type": "text", "text": "Words"}, {"id": 2, "type": "image", "asset": "ac000000-0000-4000-8000-000000000001"}], "made": {"template": "promise", "key": "k1"}, "own": null, "alt": "Alt", "prompt": "P"}'::jsonb
         || jsonb_build_object('id', i) || more $$;
create function pg_temp.save(b uuid, m jsonb) returns text language sql as $$ select pg_temp.err(format('update public.book_aplus set modules = %L where book_id = %L', m, b)) $$;
create function pg_temp.page(b uuid) returns jsonb language sql stable as $$ select modules from public.book_aplus where book_id = b $$;
create function pg_temp.rows_md5(t text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select count(*) || %L || coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x', ' ', chr(10), '-', t) into r;
  return r;
end $$;
-- The schema as text: functions with their body, grants, volatility and comment; policies, triggers, constraints, tables.
create function pg_temp.schema_lines() returns table (line text) language sql stable as $$
  select 'function ' || p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce(obj_description(p.oid, 'pg_proc'), '-') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  union all select 'facts ' || p.oid::regprocedure || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(p.proconfig::text, '-') || ' ' || p.proowner::regrole || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '-')
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  union all select 'policy ' || p.tablename || ' ' || p.policyname || ' ' || md5(p::text) from pg_policies p where p.schemaname in ('public', 'storage')
  union all select 'trigger ' || pg_get_triggerdef(g.oid) || ' ' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = 'public'::regnamespace and not g.tgisinternal
  union all select 'column ' || a.attrelid::regclass || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull from pg_attribute a join pg_class c on c.oid = a.attrelid
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  union all select 'constraint ' || k.conrelid::regclass || ' ' || k.conname || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated from pg_constraint k where k.connamespace = 'public'::regnamespace and k.conrelid <> 0
  union all select 'table ' || c.relname || ' ' || c.relrowsecurity || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '-') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' $$;
grant execute on all functions in schema pg_temp to public;

:ASA
select pg_temp.expect('setup: 4 pages', format('insert into public.book_aplus (book_id) values (%L), (%L), (%L), (%L)', :K1, :K2, :K3, :K4), 'OK 4');
select pg_temp.chk('setup: K1, today''s page with an own picture', pg_temp.save(:K1, jsonb_build_array(
  pg_temp.mod('m1', 'image_header', jsonb_build_array(pg_temp.pic('p1', '{"layers": [{"id": 1, "type": "image", "part": "cover", "look": "standing", "asset": null}]}'))),
  pg_temp.mod('m2', 'image_header', jsonb_build_array(pg_temp.pic('p2'))), pg_temp.mod('m3', 'image_header', jsonb_build_array(pg_temp.pic('p3', jsonb_build_object('layers', '[]'::jsonb, 'made', null, 'own', jsonb_build_object('asset', :PIC, 'no_words_at', 'x'))))),
  pg_temp.mod('m4', 'image_header', '[]'), pg_temp.mod('m5', 'image_header', jsonb_build_array(pg_temp.pic('p5'))))) = 'OK 1');
select pg_temp.chk('setup: K2, the 5 types that keep their shape', pg_temp.save(:K2, jsonb_build_array(pg_temp.mod('m1', 'image_header', jsonb_build_array(pg_temp.pic('p1'))), pg_temp.mod('m2', 'single_left', jsonb_build_array(pg_temp.pic('p2'))),
  pg_temp.mod('m3', 'single_right', jsonb_build_array(pg_temp.pic('p3'))), pg_temp.mod('m4', 'three_images', jsonb_build_array(pg_temp.pic('p4'), pg_temp.pic('p5'), pg_temp.pic('p6'))), pg_temp.mod('m5', 'standard_text', '[]'))) = 'OK 1');
select pg_temp.chk('setup: K4, an overlay without a look', pg_temp.save(:K4, jsonb_build_array(pg_temp.mod('m1', 'image_overlay', jsonb_build_array(pg_temp.pic('p1'))))) = 'OK 1');
select pg_temp.expect('setup: marks on K1', format('update public.book_aplus set marks = ''[{"rule": "price", "module": "m1", "hash": "h1"}]'' where book_id = %L', :K1), 'OK 1');
select pg_temp.expect('setup: 2 snapshots of each page', 'insert into public.book_aplus_history (book_id, reason, modules) select book_id, r, modules from public.book_aplus, unnest(array[''visit'', ''remake'']) r', 'OK 8');
:OWNER
select pg_temp.page(:K1) #>> '{2,pics,0,own,no_words_at}' as own_at \gset

create temp table snap as select c.relname::text as t, pg_temp.rows_md5(c.relname::text) as v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
create temp table schema0 as select line from pg_temp.schema_lines();
create temp table json0 as select b.id, public.aplus_json(b.id) - 'now' as j from public.books b;

-- ── Apply 0044, in one transaction ──
begin;
\ir ../../migrations/0044_aplus_fixes.sql
commit;

-- ── After: the rows ──
select pg_temp.chk('after: every row of the 43 tables is byte-equal, dates too', (select count(*) = 43 and bool_and(v = pg_temp.rows_md5(t)) from snap), (select string_agg(t, ', ') from snap where v <> pg_temp.rows_md5(t)));
select pg_temp.chk('after: 4 pages and 8 snapshots are there', (select count(*) = 4 from public.book_aplus) and (select count(*) = 8 from public.book_aplus_history));
select pg_temp.chk('after: aplus_json of each book is equal', (select count(*) = 4 and bool_and(j = public.aplus_json(id) - 'now') from json0));
select pg_temp.chk('after: today''s pages and their snapshots pass the new check', (select count(*) = 3 and bool_and(public.aplus_modules_ok(modules)) from public.book_aplus where book_id <> :K4)
  and (select count(*) = 6 and bool_and(public.aplus_modules_ok(modules)) from public.book_aplus_history where book_id <> :K4));

-- ── After: the schema ──
select pg_temp.chk('after: of the old schema only the 3 function bodies and comments moved', (select string_agg(substring(line from '^function [a-z_]+'), ', ' order by line) = 'function aplus_modules_ok, function aplus_picture_ok, function aplus_stamp'
  from (select line from schema0 except select line from pg_temp.schema_lines()) x), (select string_agg(line, E'\n') from (select line from schema0 except select line from pg_temp.schema_lines()) x));
select pg_temp.chk('after: the same 3 are all that is new: no table, function, policy, trigger, check or grant', (select string_agg(substring(line from '^function [a-z_]+'), ', ' order by line) = 'function aplus_modules_ok, function aplus_picture_ok, function aplus_stamp' and count(*) = 3
  from (select line from pg_temp.schema_lines() except select line from schema0) x), (select string_agg(line, E'\n') from (select line from pg_temp.schema_lines() except select line from schema0) x));
select pg_temp.chk('after: the owner, grants, volatility and search_path of the 3 are as 0043 left them', (select count(*) = 3 from schema0 s join pg_temp.schema_lines() n using (line) where line ~ '^facts aplus_(picture_ok|modules_ok|stamp)\('));

-- ── The old pages still save ──
:ASA
select pg_temp.chk('K' || right(book_id::text, 1) || ' saves the page it read', pg_temp.save(book_id, modules) = 'OK 1') from public.book_aplus where book_id <> :K4 order by book_id;
select pg_temp.chk('…the own tick of K1 keeps the time from before 0044', pg_temp.page(:K1) #>> '{2,pics,0,own,no_words_at}' = :'own_at', pg_temp.page(:K1) #>> '{2,pics,0,own,no_words_at}');
select pg_temp.chk('K2 gives its three pictures texts', pg_temp.save(:K2, jsonb_set(pg_temp.page(:K2), '{3,pics,1,text}', '{"heading": "Two", "body": "Second"}')) = 'OK 1');
select pg_temp.chk('K2 ticks an old picture layer', pg_temp.save(:K2, jsonb_set(pg_temp.page(:K2), '{0,pics,0,layers,1,no_words_at}', '"x"')) = 'OK 1');
select pg_temp.chk('…it has the server''s time, and the texts are there', pg_temp.page(:K2) #>> '{0,pics,0,layers,1,no_words_at}' like '20__-__-__T%Z' and pg_temp.page(:K2) #>> '{3,pics,1,text,heading}' = 'Two', pg_temp.page(:K2)::text);
select pg_temp.expect('a snapshot of before 0044 is still read and copied', format('insert into public.book_aplus_history (book_id, reason, modules) select book_id, ''restore'', modules from public.book_aplus_history where book_id = %L and reason = ''visit''', :K1), 'OK 1');

-- ── An overlay of before 0044 ──
select pg_temp.chk('K4 is still read, as it was', public.aplus_json(:K4) #>> '{aplus,modules,0,type}' = 'image_overlay');
select pg_temp.expect('K4: any save of the old page is refused, also of its marks', format('update public.book_aplus set marks = ''[]'' where book_id = %L', :K4), '23514%book_aplus_modules_check%');
select pg_temp.chk('K4: with a look it saves', pg_temp.save(:K4, jsonb_set(pg_temp.page(:K4), '{0,look}', '"light"')) = 'OK 1');
:OWNER
