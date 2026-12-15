-- 0042 grants (v3 stage 1, Part 1): 10 Metadata works on the grants 0042
-- writes itself, never on Supabase's default privileges. run.sh builds this
-- file's database without the default EXECUTE on new functions for anon,
-- authenticated and service_role (KDP_PG_NO_FN_DEFAULTS=1).
-- As A: every save, RPC, check and trigger of 10. As anon: all of it refused.
-- Run: supabase/tests/sql/run.sh t0042_f8_nofn.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''

select pg_temp.chk('no default function grants in public (KDP_PG_NO_FN_DEFAULTS)', not exists (
  select 1 from pg_default_acl d where d.defaclobjtype = 'f' and d.defaclnamespace = 'public'::regnamespace
     and exists (select 1 from aclexplode(d.defaclacl) a where a.grantee in ('anon'::regrole, 'authenticated'::regrole) and a.privilege_type = 'EXECUTE')));

insert into auth.users values (:A);
insert into public.pen_names (id, user_id, name) values (:P1, :A, 'Nora Hale');
insert into public.books (id, user_id, pen_name_id, title) values (:K1, :A, :P1, 'Chair Yoga');

:ASA
select pg_temp.expect('A opens 10 (the guard runs)', format('insert into public.book_metadata (book_id) values (%L)', :K1), 'OK 1');
select pg_temp.expect('A fills 10 (every check function and the touch trigger run)', format($q$update public.book_metadata set description = '<p>Good text.</p>', unsourced = '{9}',
  keywords = array['chair yoga', ''], categories = array['Books › Health'], contributors = '[{"role":"editor","first":"A","last":"B"}]', explicit = false, rights = 'own',
  ai_used = 'yes', ai_text = 'some_minimal', ai_images = 'none', ai_translations = 'none', ai_tools = 'Claude', isbn_choice = 'kdp' where book_id = %L$q$, :K1), 'OK 1');
select pg_temp.expect('A keeps 21 versions (guard, trim and the delete policy run)', format($q$insert into public.book_description_versions (book_id, body, source) select %L, 'v' || i, 'manual' from generate_series(1, 21) i$q$, :K1), 'OK 21');
select pg_temp.chk('…20 are kept', (select count(*) = 20 from public.book_description_versions));
select pg_temp.chk('A reads metadata_json and metadata_missing', public.metadata_json(:K1) #>> '{book,title}' = 'Chair Yoga' and public.metadata_missing(:K1) = '{}', public.metadata_missing(:K1)::text);
select pg_temp.chk('A finishes 10', public.finish_metadata(:K1) ->> 'locked_at' is not null);
select pg_temp.expect('A: the title lock runs', format('update public.books set title = ''X'' where id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('A: the pen name lock runs', format('update public.pen_names set name = ''X'' where id = %L', :P1), 'P0001 metadata_locked%');
select pg_temp.expect('A: the KDP name lock runs', format('update public.book_metadata set author_last = ''X'' where book_id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.chk('A unlocks 10', public.unlock_metadata(:K1) -> 'locked_at' = 'null');
select pg_temp.expect('A: a new title asks for a review (the trigger runs)', format('update public.books set title = ''Chair Yoga Again'' where id = %L', :K1), 'OK 1');
select pg_temp.expect('A: a renamed pen name too', format('update public.pen_names set name = ''Nora Vale'' where id = %L', :P1), 'OK 1');
select pg_temp.chk('…both reasons are there', (select review_reasons = array['title', 'pen_name_renamed'] from public.book_metadata where book_id = :K1));
select pg_temp.chk('A marks it as reviewed', public.mark_metadata_reviewed(:K1) -> 'needs_review' = 'false');
select pg_temp.expect('A cannot call ' || f || ' by hand', format('select public.%s()', f), '42501%')
  from unnest(array['book_metadata_guard', 'book_metadata_touch_book', 'book_description_versions_guard', 'book_description_versions_trim',
                    'books_metadata_lock', 'books_metadata_review', 'pen_names_metadata_lock', 'pen_names_metadata_review']) f;
:ANON
select pg_temp.expect('anon cannot run ' || f, format('select public.%s(%L)', f, :K1), '42501%')
  from unnest(array['metadata_json', 'metadata_missing', 'finish_metadata', 'unlock_metadata', 'mark_metadata_reviewed']) f;
select pg_temp.expect('anon cannot run ' || f, 'select public.' || f, '42501%')
  from unnest(array['metadata_html_ok(''x'')', 'metadata_plain(''x'')', 'metadata_has_text(''x'', ''{}'')', 'metadata_keywords_ok(''{}'')', 'metadata_contributors_ok(''[]'')',
                    'description_version_spent(gen_random_uuid(), now(), gen_random_uuid())']) f;
reset role;
