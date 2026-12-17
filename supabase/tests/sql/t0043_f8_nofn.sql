-- 0043 grants (v3 stage 3, Part 1): A+ works on the grants 0043 writes itself,
-- never on Supabase's default privileges. run.sh builds this file's database
-- without the default EXECUTE on new functions for anon, authenticated and
-- service_role (KDP_PG_NO_FN_DEFAULTS=1).
-- As A: every save, check, trigger and the read of A+. As anon: all of it refused.
-- Run: supabase/tests/sql/run.sh t0043_f8_nofn.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set PIC '''ac000000-0000-4000-8000-000000000001'''

select pg_temp.chk('no default function grants in public (KDP_PG_NO_FN_DEFAULTS)', not exists (
  select 1 from pg_default_acl d where d.defaclobjtype = 'f' and d.defaclnamespace = 'public'::regnamespace
     and exists (select 1 from aclexplode(d.defaclacl) a where a.grantee in ('anon'::regrole, 'authenticated'::regrole) and a.privilege_type = 'EXECUTE')));

insert into auth.users values (:A);
insert into public.books (id, user_id, title) values (:K1, :A, 'Chair Yoga');

:ASA
select pg_temp.expect('A adds a page picture (the cap runs)', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes, origin_book_id) values (%L, 'book', 'image/png', %L, 970, 600, 1000, %L)$q$,
  :PIC, :A || '/assets/' || :PIC || '.png', :K1), 'OK 1');
select pg_temp.expect('A opens A+ (the guard runs)', format('insert into public.book_aplus (book_id) values (%L)', :K1), 'OK 1');
select pg_temp.expect('A saves a page with a tick and a mark (both checks, the clock and the touch run)', format($q$update public.book_aplus set marks = '[{"rule": "price", "module": "m1", "hash": "h1"}]',
  modules = '[{"id": "m1", "type": "single_left", "role": null, "text": {"heading": "H", "body": "B"}, "pics": [{"id": "p1", "bg": "#FFFFFF", "layers": [{"id": 1, "type": "text", "text": "x"}], "made": null,
    "own": {"asset": "ac000000-0000-4000-8000-000000000001", "no_words_at": "x"}, "alt": "Alt", "prompt": ""}]}]' where book_id = %L and rev = 1$q$, :K1), 'OK 1');
select pg_temp.expect('A keeps 11 snapshots (guard, trim and the delete policy run)', format('insert into public.book_aplus_history (book_id, reason, modules) select book_id, ''visit'', modules from public.book_aplus, generate_series(1, 11) where book_id = %L', :K1), 'OK 11');
select pg_temp.chk('…10 are kept', (select count(*) = 10 from public.book_aplus_history));
select pg_temp.chk('A reads aplus_json', public.aplus_json(:K1) #>> '{book,title}' = 'Chair Yoga' and public.aplus_json(:K1) #>> '{assets,0,id}' = :PIC, public.aplus_json(:K1)::text);
select pg_temp.expect('A cannot call ' || f || ' by hand', format('select public.%s()', f), '42501%')
  from unnest(array['book_aplus_guard', 'book_aplus_touch_book', 'book_aplus_history_guard', 'book_aplus_history_trim', 'cover_assets_cap']) f;
:ANON
select pg_temp.expect('anon cannot run ' || f, 'select public.' || f, '42501%')
  from unnest(array['aplus_json(gen_random_uuid())', 'aplus_picture_ok(''{}'')', 'aplus_modules_ok(''[]'')', 'aplus_marks_ok(''[]'')', 'aplus_stamp(''[]'', ''[]'')',
                    'book_aplus_history_spent(gen_random_uuid(), now(), gen_random_uuid())']) f;
reset role;
