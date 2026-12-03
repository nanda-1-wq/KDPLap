-- 0039 readback (PACKAGE G3 Part 2b, K8). READ-ONLY: every block is one SELECT.
-- Claude chat runs R1 to R5 on the live project BEFORE and AFTER applying
-- supabase/migrations/0039_cover_key_words.sql, and copies both outputs into
-- docs/reviews/package-gate-g3/live.md (Part 14).
-- Output: ids, counts, md5 hashes and flags only (plan D5): no title, subtitle,
-- pen name or account value. The test account is found through its test book
-- a5224e83 (never 919ca117, which only shows in the totals of R1 and R3).
--
-- Expect AFTER (vs BEFORE):
--   R1 counts equal; row hashes equal (no row changes).
--   R2 one cover_key(uuid); prosecdef false, search_path "", stable, sql, same
--      owner, args and acl; body hash differs, and the body holds 'words'.
--   R3 every design: formula 0030 -> 0039 (n_0030 = 0, n_0039 = all designs);
--      changed exports: every book with a cover export now reads changed.
--   R4 test account: every key with a design differs from BEFORE; formula 0039;
--      each kind with an export reads changed = true (Out of date once).
--   R5 the newest migration row is 0039 (before: 0038).

-- R1 · row counts and row hashes (byte-identical rows before and after)
select t.name, t.n, t.rows_md5
  from (
    select 'books' as name, (select count(*) from public.books) as n,
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.books x) as rows_md5
    union all
    select 'pen_names', (select count(*) from public.pen_names),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.pen_names x)
    union all
    select 'cover_designs', (select count(*) from public.cover_designs),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.book_id), '')) from public.cover_designs x)
    union all
    select 'cover_exports', (select count(*) from public.cover_exports),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.cover_exports x)
    union all
    select 'cover_design_history', (select count(*) from public.cover_design_history), null
    union all
    select 'book_exports', (select count(*) from public.book_exports),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.book_exports x)
  ) t
 order by t.name;

-- R2 · the function: kind, rights, grants, body hash
select p.oid::regprocedure::text as fn, (select count(*) from pg_proc q
         where q.proname = 'cover_key' and q.pronamespace = 'public'::regnamespace) as n_cover_key,
       l.lanname as lang, p.provolatile as volatile, p.prosecdef as security_definer, p.proconfig::text as config,
       p.proowner::regrole::text as owner, p.proacl::text as acl, pg_get_function_identity_arguments(p.oid) as args,
       p.prorettype::regtype::text as returns, md5(p.prosrc) as body_md5, p.prosrc like '%''words''%' as body_has_words
  from pg_proc p join pg_language l on l.oid = p.prolang
 where p.oid = 'public.cover_key(uuid)'::regprocedure;

-- R3 · every design: which formula the live key is; books with a changed export (all users, totals only)
with d as (
  select d.book_id, public.cover_key(d.book_id) as k,
         md5(jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt)::text) as k30,
         md5(jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt,
             'words', jsonb_build_object('title', b.title, 'subtitle', b.subtitle, 'pen', p.name))::text) as k39
    from public.cover_designs d
    join public.books b on b.id = d.book_id
    left join public.pen_names p on p.id = b.pen_name_id
), m as (
  select * from public.cover_marks()
)
select (select count(*) from d) as designs,
       (select count(*) from d where k = k30) as n_0030,
       (select count(*) from d where k = k39) as n_0039,
       (select count(*) from d where k is distinct from k30 and k is distinct from k39) as n_other,
       (select count(distinct book_id) from public.cover_exports) as books_with_cover_export,
       (select count(*) from m where print_changed or image_changed or kindle_changed) as books_changed;

-- R4 · the test account's books (ids, keys, formula, marks)
with t as (
  select b.user_id from public.books b where b.id::text like 'a5224e83%'
), d as (
  select b.id as book_id, public.cover_key(b.id) as k,
         case when public.cover_key(b.id) is null then null
              when public.cover_key(b.id) = md5(jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt)::text) then '0030'
              when public.cover_key(b.id) = md5(jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt,
                     'words', jsonb_build_object('title', b.title, 'subtitle', b.subtitle, 'pen', p.name))::text) then '0039'
              else 'other' end as formula
    from public.books b
    left join public.cover_designs d on d.book_id = b.id
    left join public.pen_names p on p.id = b.pen_name_id
   where b.user_id in (select user_id from t)
)
select left(d.book_id::text, 8) as book, d.k as cover_key, d.formula,
       (select count(*) from public.cover_exports e where e.book_id = d.book_id) as cover_exports,
       m.pdf_current, m.print_changed, m.image_changed, m.kindle_changed
  from d
  left join lateral (select * from public.cover_marks(d.book_id)) m on true
 order by d.book_id;

-- R5 · the newest migrations recorded
select version, name
  from supabase_migrations.schema_migrations
 order by version desc
 limit 2;
