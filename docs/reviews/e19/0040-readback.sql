-- 0040 readback (E19 Part 1, F2). READ-ONLY: every block is one SELECT.
-- Claude chat runs R1 to R7 on the live project BEFORE and AFTER applying
-- supabase/migrations/0040_references.sql, and keeps both outputs for the
-- E19 live report (Part 4).
-- Output: ids, counts, md5 hashes and flags only: no title, subtitle, pen name,
-- citation or account value. The test account is found through its test book
-- a5224e83 (never 919ca117, which only shows inside the totals of R1 to R3).
--
-- Expect AFTER (vs BEFORE):
--   R1 one row per kind: the 8 old kinds equal (n, n_on, n_no_status,
--      n_version); a new row references with n = books, n_on = 0,
--      n_no_status = books, n_version = 0; (all) = before + books.
--   R2 row counts and row hashes equal (books with updated_at, the old
--      book_parts rows, research_sources, part versions, exports, 07 runs).
--   R3 all books: keys_md5, marks_md5, files_md5, updated_at_md5 and
--      books_order_md5 equal; the three changed counts equal.
--   R4 test account: every column equal; parts 8 -> 9, refs_on false.
--   R5 definers_public equal. reference_list(uuid) new: security_definer
--      false, config {"search_path=\"\""}, volatile s, acl without anon.
--      The 11 replaced: security_definer, config, volatile and acl equal;
--      body_md5 differs.
--   R6 the 4 constraints: def_md5 differs, has_references true (before:
--      false); part_no_sources_ok true (before: false).
--   R7 the newest migration row is 0040 (before: 0039).

-- R1 · book_parts per kind, and the books total
select coalesce(p.kind, '(all)') as kind, count(*) as n,
       count(*) filter (where p.enabled) as n_on,
       count(*) filter (where p.status is null) as n_no_status,
       count(*) filter (where p.current_version_id is not null) as n_version,
       (select count(*) from public.books) as books
  from public.book_parts p
 group by rollup (p.kind)
 order by p.kind nulls first;

-- R2 · row counts and row hashes (byte-identical rows before and after)
select t.name, t.n, t.rows_md5
  from (
    select 'books' as name, (select count(*) from public.books) as n,
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.books x) as rows_md5
    union all
    select 'book_parts (old kinds)', (select count(*) from public.book_parts where kind <> 'references'),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.book_parts x where x.kind <> 'references')
    union all
    select 'book_part_versions', (select count(*) from public.book_part_versions),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.book_part_versions x)
    union all
    select 'research_sources', (select count(*) from public.research_sources),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.research_sources x)
    union all
    select 'book_exports', (select count(*) from public.book_exports),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.book_exports x)
    union all
    select 'qc_runs', (select count(*) from public.qc_runs),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x.id), '')) from public.qc_runs x)
    union all
    select 'qc_dismissed', (select count(*) from public.qc_dismissed),
           (select md5(coalesce(string_agg(x::text, E'\n' order by x::text), '')) from public.qc_dismissed x)
  ) t
 order by t.name;

-- R3 · every book (all users, totals and hashes only): keys, marks, file lists, updated_at, Books order
with k as (
  select b.id, b.updated_at,
         public.format_key(b.id) as fk, public.epub_key(b.id) as ek,
         public.qc_inputs_key(b.id) as qk, public.cover_key(b.id) as ck,
         x.changed as docx_changed,
         (select m.changed from public.pdf_marks(b.id) m) as pdf_changed,
         (select m.changed from public.epub_marks(b.id) m) as epub_changed,
         public.export_part_list(b.id, true)::text || public.export_part_list(b.id, false)::text
           || public.book_parts_files(b.id)::text || public.part_key_extra(b.id)::text as files
    from public.books b
    left join public.export_badges() x on x.book_id = b.id
)
select count(*) as books,
       md5(string_agg(concat_ws('|', id, fk, ek, qk, ck), E'\n' order by id)) as keys_md5,
       md5(string_agg(concat_ws('|', id, docx_changed, pdf_changed, epub_changed), E'\n' order by id)) as marks_md5,
       md5(string_agg(concat_ws('|', id, md5(files)), E'\n' order by id)) as files_md5,
       md5(string_agg(concat_ws('|', id, updated_at), E'\n' order by id)) as updated_at_md5,
       md5(string_agg(id::text, ',' order by updated_at desc, id)) as books_order_md5,
       count(*) filter (where docx_changed) as n_docx_changed,
       count(*) filter (where pdf_changed) as n_pdf_changed,
       count(*) filter (where epub_changed) as n_epub_changed
  from k;

-- R4 · the test account's books (ids, keys, flags)
with t as (
  select b.user_id from public.books b where b.id::text like 'a5224e83%'
)
select left(b.id::text, 8) as book,
       public.format_key(b.id) as format_key, public.epub_key(b.id) as epub_key,
       public.qc_inputs_key(b.id) as qc_inputs_key, public.cover_key(b.id) as cover_key,
       x.changed as docx_changed,
       (select m.changed from public.pdf_marks(b.id) m) as pdf_changed,
       (select m.changed from public.epub_marks(b.id) m) as epub_changed,
       md5(b.updated_at::text) as updated_at_md5,
       (select count(*) from public.book_parts p where p.book_id = b.id) as parts,
       (select p.enabled from public.book_parts p where p.book_id = b.id and p.kind = 'references') as refs_on
  from public.books b
  left join public.export_badges() x on x.book_id = b.id
 where b.user_id in (select user_id from t)
 order by b.id;

-- R5 · functions: the definer count in public; each function 0040 creates or replaces
select (select count(*) from pg_proc q where q.pronamespace = 'public'::regnamespace and q.prosecdef) as definers_public,
       f.name as fn, p.oid is not null as exists, p.prosecdef as security_definer, p.proconfig::text as config,
       p.provolatile as volatile, p.proacl::text as acl, md5(p.prosrc) as body_md5
  from unnest(array['public.reference_list(uuid)', 'public.part_kind_ord(text)', 'public.books_create_parts()',
                    'public.part_lock(uuid)', 'public.book_part_drafts_guard()', 'public.book_part_versions_guard()',
                    'public.part_suggestions_guard()', 'public.part_file_list(uuid)', 'public.book_parts_files(uuid)',
                    'public.part_key_extra(uuid)', 'public.export_part_list(uuid,boolean)', 'public.qc_rule_ok(text)']) with ordinality f(name, o)
  left join pg_proc p on p.oid = to_regprocedure(f.name)
 order by f.o;

-- R6 · the 4 constraints 0040 writes again, and the 07 rule id
select c.conname, c.conrelid::regclass::text as tbl, md5(pg_get_constraintdef(c.oid)) as def_md5,
       pg_get_constraintdef(c.oid) like '%references%' or pg_get_constraintdef(c.oid) like '%part_no_sources%' as has_references,
       public.qc_rule_ok('part_no_sources') as part_no_sources_ok
  from pg_constraint c
 where c.conname in ('book_parts_kind_check', 'book_parts_status_kind_check', 'book_parts_version_kind_check', 'qc_dismissed_rule_check')
 order by c.conname;

-- R7 · the newest migrations recorded
select version, name
  from supabase_migrations.schema_migrations
 order by version desc
 limit 2;
