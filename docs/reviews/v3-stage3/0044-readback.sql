-- Readback for 0044_aplus_fixes.sql (v3 stage 3, before Part 9). READ-ONLY: SELECT only.
-- For Claude chat's apply, after the owner says apply. Run BEFORE, look at each
-- "Expect BEFORE", apply the file, run AFTER, look at each "Expect AFTER".
-- It prints names, counts, hashes and grants. It prints no book id, no user id,
-- no title and no text.
--
-- The file: supabase/migrations/0044_aplus_fixes.sql, 169 lines, sha256
-- 3e55fc27e2f1e8cce077d51fd1b405de0d1bfe165d689a979f3945534be59cb8
-- It has no begin and no commit: wrap it, with its schema_migrations insert, in
-- one transaction. It gives 3 functions of 0043 a new body and a new comment.
-- It touches no table, no row and no right.

-- ═══════════════════════════ BEFORE ═══════════════════════════

-- B1. The last migration, and 0044 is not there.
select version, name from supabase_migrations.schema_migrations order by version desc limit 2;
-- Expect BEFORE: the top row is 0043 book_aplus.

-- B2. The counts of public.
select (select count(*) from pg_tables where schemaname = 'public') as tables,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f') as functions,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef) as definers,
       (select count(*) from pg_policies where schemaname = 'public') as policies,
       (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal) as triggers;
-- Expect BEFORE: 43, 174, 10, 124, 89. A2 must give the same 5 numbers.

-- B3. The 3 functions are 0043's.
select p.proname, md5(p.prosrc) as body_md5, length(p.prosrc) as body_length from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.proname in ('aplus_picture_ok', 'aplus_modules_ok', 'aplus_stamp') order by 1;
-- Expect BEFORE: aplus_modules_ok 6ea1ca6c4683d0f0363acc77084f0824 1994
--                aplus_picture_ok c4b4358956c744b1b57a5dd0bba7ee79 2758
--                aplus_stamp      55d0fd6bac4c3a0072fa41b34639d594 1299
-- IF A HASH DIFFERS, STOP: the live function is not 0043's, and 0044 would replace something unknown.

-- B4. Every other function of public, as one hash.
select count(*) as n, md5(string_agg(p.oid::regprocedure::text || md5(p.prosrc), ',' order by p.oid::regprocedure::text)) as others_md5 from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.proname not in ('aplus_picture_ok', 'aplus_modules_ok', 'aplus_stamp');
-- Expect BEFORE: n 171. Keep the hash: A4 must give the same.

-- B5. No page is stored.
select (select count(*) from public.book_aplus) as pages, (select count(*) from public.book_aplus_history) as snapshots,
       (select count(*) from public.book_aplus a, jsonb_array_elements(a.modules) m where m ->> 'type' = 'image_overlay')
       + (select count(*) from public.book_aplus_history h, jsonb_array_elements(h.modules) m where m ->> 'type' = 'image_overlay') as overlays;
-- Expect BEFORE: 0, 0, 0.
-- IF overlays IS NOT 0, STOP. Such a page has no look: it can still be read, but no change to it can be saved until it has one.

-- ═══════════════════════════ AFTER ═══════════════════════════

-- A1. The last migration.
select version, name from supabase_migrations.schema_migrations order by version desc limit 2;
-- Expect AFTER: 0044 aplus_fixes, then 0043 book_aplus.

-- A2. The counts of public.
select (select count(*) from pg_tables where schemaname = 'public') as tables,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f') as functions,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef) as definers,
       (select count(*) from pg_policies where schemaname = 'public') as policies,
       (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal) as triggers;
-- Expect AFTER: 43, 174, 10, 124, 89 (all +0).

-- A3. The 3 functions are 0044's, still invoker with an empty search_path, and the same people can run them.
select p.proname, md5(p.prosrc) as body_md5, length(p.prosrc) as body_length, not p.prosecdef as invoker, p.proconfig as config, p.provolatile as volatility,
       has_function_privilege('anon', p.oid, 'execute') as anon, has_function_privilege('authenticated', p.oid, 'execute') as signed_in,
       exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) as everyone,
       left(obj_description(p.oid, 'pg_proc'), 14) as comment_starts
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('aplus_picture_ok', 'aplus_modules_ok', 'aplus_stamp') order by 1;
-- Expect AFTER: aplus_modules_ok 5bda5f6e6bc780ac71c4b5941754da72 2481, volatility i
--               aplus_picture_ok d5c7a8b92d6e0f5bef4dee0bba6a1bac 3650, volatility i
--               aplus_stamp      f9f5e3081af51a69796f284d9a9f032e 2511, volatility s
-- On each: invoker true, config {"search_path=\"\""}, anon false, signed_in true, everyone false, comment_starts "v3 0043, 0044:".

-- A4. No other function changed.
select count(*) as n, md5(string_agg(p.oid::regprocedure::text || md5(p.prosrc), ',' order by p.oid::regprocedure::text)) as others_md5 from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.proname not in ('aplus_picture_ok', 'aplus_modules_ok', 'aplus_stamp');
-- Expect AFTER: the same row as B4.

-- A5. No row was added, and no stored page breaks the new check.
select (select count(*) from public.book_aplus) as pages, (select count(*) from public.book_aplus_history) as snapshots,
       (select count(*) from public.book_aplus where public.aplus_modules_ok(modules) is not true)
       + (select count(*) from public.book_aplus_history where public.aplus_modules_ok(modules) is not true) as refused;
-- Expect AFTER: 0, 0, 0.

-- A6. The two table checks still call aplus_modules_ok.
select conrelid::regclass as tbl, conname, convalidated from pg_constraint
 where contype = 'c' and connamespace = 'public'::regnamespace and pg_get_constraintdef(oid) like '%aplus_modules_ok(modules)%' order by 2;
-- Expect AFTER: 2 rows, true on each: book_aplus book_aplus_modules_check, book_aplus_history book_aplus_history_modules_check.

-- A7. The new rules answer (they read no table). m is one module, p one picture.
with s as (select '{"id": "m1", "role": null, "text": {"heading": "", "body": ""}, "pics": []}'::jsonb as m,
                  '{"id": "p1", "bg": "#FFFFFF", "layers": [], "made": null, "own": null, "alt": "", "prompt": "", "text": {"heading": "h", "body": "b"}}'::jsonb as p,
                  '{"id": "l1", "type": "image", "asset": null, "no_words_at": "1999-01-01T00:00:00Z"}'::jsonb as l),
     t as (select m, p, jsonb_build_array(m || '{"type": "single_left"}' || jsonb_build_object('pics', jsonb_build_array((p - 'text') || jsonb_build_object('layers', jsonb_build_array(l))))) as ticked from s)
select public.aplus_modules_ok('[]') as empty_page,
       public.aplus_modules_ok(jsonb_build_array(m || '{"type": "image_overlay", "look": "dark"}')) as dark,
       public.aplus_modules_ok(jsonb_build_array(m || '{"type": "image_overlay", "look": "light"}')) as light,
       public.aplus_modules_ok(jsonb_build_array(m || '{"type": "image_overlay"}')) as no_look,
       public.aplus_modules_ok(jsonb_build_array(m || '{"type": "standard_text", "look": "dark"}')) as look_elsewhere,
       public.aplus_modules_ok(jsonb_build_array(m || '{"type": "three_images"}' || jsonb_build_object('pics', jsonb_build_array(p)))) as three_text,
       public.aplus_modules_ok(jsonb_build_array(m || '{"type": "single_left"}' || jsonb_build_object('pics', jsonb_build_array(p)))) as text_elsewhere,
       public.aplus_stamp(ticked, null) #>> '{0,pics,0,layers,0,no_words_at}' like '20__-__-__T%Z' as tick_gets_now,
       public.aplus_stamp(ticked, ticked) = ticked as tick_keeps_first
  from t;
-- Expect AFTER: true, true, true, false, false, true, false, true, true.
