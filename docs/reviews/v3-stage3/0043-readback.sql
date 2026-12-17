-- Readback for 0043_book_aplus.sql (v3 stage 3, Part 1). READ-ONLY: SELECT only.
-- For Claude chat's apply, after the owner says apply. Run BEFORE, look at each
-- "Expect BEFORE", apply the file, run AFTER, look at each "Expect AFTER".
-- It prints names, counts and grants. It prints no book id, no user id, no
-- title and no text. B6 reads one number: the most pictures any one user has.
--
-- The file: supabase/migrations/0043_book_aplus.sql, 536 lines, sha256
-- 32a9d0668623ac75b8ff2e5e7e05f50ffc4b020612c009cb52fda83a3ce210dd
-- It has no begin and no commit: wrap it, with its schema_migrations insert, in
-- one transaction. It changes one old table (cover_assets: one check and one
-- trigger) and takes a short lock on it.

-- ═══════════════════════════ BEFORE ═══════════════════════════

-- B1. The last migration, and 0043 is not there.
select version, name from supabase_migrations.schema_migrations order by version desc limit 3;
-- Expect BEFORE: the top row is 0042 book_metadata.

-- B2. The counts of public.
select (select count(*) from pg_tables where schemaname = 'public') as tables,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f') as functions,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef) as definers,
       (select count(*) from pg_policies where schemaname = 'public') as policies,
       (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal) as triggers;
-- Expect BEFORE: tables 41, functions 163, definers 10, policies 118, triggers 83 (the local copy with 0001 to 0042).
-- Write the 5 numbers down: A2 compares with them. If functions, policies or triggers differ from these, go on only if you know why.

-- B3. No object of 0043 is there yet.
select to_regclass('public.book_aplus') as page, to_regclass('public.book_aplus_history') as history, to_regprocedure('public.aplus_json(uuid)') as json,
       (select count(*) from pg_trigger where tgname = 'cover_assets_cap') as cap;
-- Expect BEFORE: null, null, null, 0.

-- B4. What 0043 builds on is there.
select to_regprocedure('public.cover_layers_ok(jsonb)') is not null as layers_ok, to_regprocedure('public.cover_hex_ok(text)') is not null as hex_ok,
       to_regprocedure('public.cover_key(uuid)') is not null as cover_key, to_regprocedure('public.set_updated_at()') is not null as set_updated_at;
-- Expect BEFORE: true, true, true, true.

-- B5. The picture source check of today.
select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.cover_assets'::regclass and conname = 'cover_assets_source_check';
-- Expect BEFORE: CHECK ((source = ANY (ARRAY['upload'::text, 'pdf'::text, 'pixabay'::text, 'unsplash'::text])))

-- B6. The largest number of pictures of any one user. A number, no user id.
select coalesce(max(n), 0) as most_pictures_of_one_user from (select count(*) as n from public.cover_assets group by user_id) x;
-- Expect BEFORE: under 600.
-- IF THIS NUMBER IS 600 OR MORE, STOP BEFORE APPLYING. Tell the owner first: that user could add no new picture from the moment of the apply.

-- B7. A fingerprint of the rows that must not change (counts and hashes only).
select 'cover_assets' as t, count(*) as n, md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) as rows_md5 from public.cover_assets x
union all select 'cover_designs', count(*), md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public.cover_designs x
union all select 'cover_exports', count(*), md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public.cover_exports x
union all select 'books', count(*), md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public.books x
union all select 'cover keys', count(*), md5(coalesce(string_agg(public.cover_key(b.id), ',' order by b.id), '')) from public.books b
order by 1;
-- Expect BEFORE: 5 rows. Keep them: A7 must give the same. (If a user saves between B7 and A7, a hash moves for that reason: run B7 right before the apply.)

-- ═══════════════════════════ AFTER ═══════════════════════════

-- A1. The last migration.
select version, name from supabase_migrations.schema_migrations order by version desc limit 2;
-- Expect AFTER: 0043 book_aplus, then 0042 book_metadata.

-- A2. The counts of public.
select (select count(*) from pg_tables where schemaname = 'public') as tables,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f') as functions,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef) as definers,
       (select count(*) from pg_policies where schemaname = 'public') as policies,
       (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal) as triggers;
-- Expect AFTER: tables 43 (+2), functions +11, definers 10 (+0), policies +6, triggers +6. On the local copy: 43, 174, 10, 124, 89.

-- A3. RLS is on, the policies are for signed-in users only.
select c.relname, c.relrowsecurity as rls,
       (select string_agg(p.policyname || ' ' || lower(p.cmd) || ' ' || p.roles::text, ', ' order by p.policyname) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
  from pg_class c where c.oid in ('public.book_aplus'::regclass, 'public.book_aplus_history'::regclass) order by 1;
-- Expect AFTER: book_aplus true: insert_own insert, select_own select, update_own update.
--               book_aplus_history true: delete_spent delete, insert_own insert, select_own select. Every role list is {authenticated}.

-- A4. The table grants: authenticated gets what the page needs, anon and public nothing.
select c.relname, coalesce(r.rolname, 'public') as who, string_agg(lower(a.privilege_type), ', ' order by a.privilege_type) as can
  from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
 where c.oid in ('public.book_aplus'::regclass, 'public.book_aplus_history'::regclass) and (a.grantee = 0 or r.rolname in ('anon', 'authenticated'))
 group by 1, 2 order by 1, 2;
-- Expect AFTER: 2 rows. book_aplus authenticated: insert, select, update. book_aplus_history authenticated: delete, insert, select.

-- A5. The 11 new functions: invoker, empty search_path, who can run them.
select p.oid::regprocedure as fn, not p.prosecdef as invoker, p.proconfig as config,
       has_function_privilege('anon', p.oid, 'execute') as anon, has_function_privilege('authenticated', p.oid, 'execute') as signed_in,
       exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) as everyone
  from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'aplus\_%' or p.proname like 'book\_aplus\_%' or p.proname = 'cover_assets_cap') order by 1;
-- Expect AFTER: 11 rows. invoker true and config {"search_path=\"\""} on each; anon false and everyone false on each.
--   signed_in true on 6: aplus_json, aplus_marks_ok, aplus_modules_ok, aplus_picture_ok, aplus_stamp, book_aplus_history_spent.
--   signed_in false on the 5 trigger functions: book_aplus_guard, book_aplus_history_guard, book_aplus_history_trim, book_aplus_touch_book, cover_assets_cap.

-- A6. The triggers, and the wider source check.
select c.relname, t.tgname, t.tgenabled from pg_trigger t join pg_class c on c.oid = t.tgrelid
 where not t.tgisinternal and (c.relname in ('book_aplus', 'book_aplus_history') or t.tgname = 'cover_assets_cap') and c.relnamespace = 'public'::regnamespace order by 1, 2;
-- Expect AFTER: 6 rows, each enabled (O): book_aplus: guard, set_updated_at, touch_book. book_aplus_history: guard, trim. cover_assets: cover_assets_cap.
select pg_get_constraintdef(oid), convalidated from pg_constraint where conrelid = 'public.cover_assets'::regclass and conname = 'cover_assets_source_check';
-- Expect AFTER: CHECK ((source = ANY (ARRAY['upload'::text, 'pdf'::text, 'pixabay'::text, 'unsplash'::text, 'book'::text]))), true

-- A7. No row changed, and the new tables are empty.
select 'cover_assets' as t, count(*) as n, md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) as rows_md5 from public.cover_assets x
union all select 'cover_designs', count(*), md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public.cover_designs x
union all select 'cover_exports', count(*), md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public.cover_exports x
union all select 'books', count(*), md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public.books x
union all select 'cover keys', count(*), md5(coalesce(string_agg(public.cover_key(b.id), ',' order by b.id), '')) from public.books b
order by 1;
-- Expect AFTER: the same 5 rows as B7.
select (select count(*) from public.book_aplus) as pages, (select count(*) from public.book_aplus_history) as snapshots;
-- Expect AFTER: 0, 0.

-- A8. The shape checks answer (they read no table).
select public.aplus_modules_ok('[]') as empty_page, public.aplus_modules_ok('{}') as not_a_list, public.aplus_marks_ok('[]') as no_marks,
       public.aplus_json('00000000-0000-0000-0000-000000000000') is null as no_book;
-- Expect AFTER: true, false, true, true.
