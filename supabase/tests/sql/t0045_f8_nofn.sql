-- 0045 grants (v4 Create image, Part 1): the figure counts work on the grants 0045 writes itself, never on Supabase's
-- default privileges. run.sh builds this file's database without the default EXECUTE on new functions
-- (KDP_PG_NO_FN_DEFAULTS=1).
-- Run: supabase/tests/sql/run.sh t0045_f8_nofn.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set S1 '''d0000000-0000-4000-8000-000000000001'''

select pg_temp.chk('no default function grants in public (KDP_PG_NO_FN_DEFAULTS)', not exists (
  select 1 from pg_default_acl d where d.defaclobjtype = 'f' and d.defaclnamespace = 'public'::regnamespace
     and exists (select 1 from aclexplode(d.defaclacl) a where a.grantee in ('anon'::regrole, 'authenticated'::regrole) and a.privilege_type = 'EXECUTE')));
insert into auth.users values (:A);
insert into public.books (id, user_id, title) values (:K1, :A, 'Chair Yoga');
insert into public.chapters (id, user_id, book_id, position, kind, title) values ('c0000000-0000-4000-8000-000000000001', :A, :K1, 1, 'chapter', 'One');
insert into public.sections (id, user_id, chapter_id, position, title) values (:S1, :A, 'c0000000-0000-4000-8000-000000000001', 1, 'S');

:ASA
select pg_temp.expect('A saves a text with a figure', format('select public.save_version(%L, %L, null)', :S1, E'Sit.\n\n{{figure:a.x}}'), 'OK 1');
select pg_temp.expect('A reads outline_json (it runs md_figure_count as A)', format('select public.outline_json(%L)', :K1), 'OK 1');
select pg_temp.expect('A reads metadata_json', format('select public.metadata_json(%L)', :K1), 'OK 1');
select pg_temp.chk('...and both have the figure', public.outline_json(:K1) #>> '{0,sections,0,figures}' = '1' and public.metadata_json(:K1) #>> '{ai,figures_ai}' = '1');
select pg_temp.expect('A may run md_figure_count', 'select public.md_figure_count(''x'')', 'OK 1');
select pg_temp.expect('A marks a figure row as OK (the check runs qc_rule_ok as A)', format('insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, ''figure_many'', ''k'', ''L'')', :K1), 'OK 1');
select pg_temp.expect('A still cannot run write_join', 'select public.write_join(''a'', ''b'')', '42501%');
:ANON
select pg_temp.expect('anon cannot run md_figure_count', 'select public.md_figure_count(''x'')', '42501%');
select pg_temp.expect('anon cannot run ' || f, format('select public.%s(%L)', f, :K1), '42501%') from unnest(array['outline_json', 'metadata_json']) f;
reset role;
