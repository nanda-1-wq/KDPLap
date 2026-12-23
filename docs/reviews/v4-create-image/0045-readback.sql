-- Readback for 0045_figures.sql (v4 Create image, Part 1). READ-ONLY: SELECT only.
-- For Claude chat's apply, after the owner says apply. Run BEFORE, look at each
-- "Expect BEFORE", apply the file, run AFTER, look at each "Expect AFTER".
-- It prints names, counts, hashes and grants. It prints no book id, no user id,
-- no title and no text.
--
-- The file: supabase/migrations/0045_figures.sql, 215 lines, sha256
-- 5bd62d9750a416feaa775a902717413f560ab23feb8d80aaf2051aa79637a145
-- It has no begin and no commit: wrap it, with its schema_migrations insert, in
-- one transaction. It gives 5 functions a new body, adds 1 function, and makes
-- one check on qc_dismissed again. It changes no row.
--
-- Run B and A close together, with no writing in the app between them: B6, B7,
-- B8 and B9 hash saved rows, so a new save moves them and looks like a change.

-- ═══════════════════════════ BEFORE ═══════════════════════════

-- B1. The last migration, and 0045 is not there.
select version, name from supabase_migrations.schema_migrations order by version desc limit 2;
-- Expect BEFORE: the top row is 0044 aplus_fixes.

-- B2. The counts of public.
select (select count(*) from pg_tables where schemaname = 'public') as tables,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f') as functions,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef) as definers,
       (select count(*) from pg_policies where schemaname = 'public') as policies,
       (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal) as triggers;
-- Expect BEFORE: 43, 174, 10, 124, 89.

-- B3. The 5 functions are the ones 0045 was written from, with their settings, rights and comments.
select p.proname, md5(p.prosrc) as body_md5, length(p.prosrc) as body_length, not p.prosecdef as invoker, p.proconfig as config, p.provolatile as volatility,
       has_function_privilege('anon', p.oid, 'execute') as anon, has_function_privilege('authenticated', p.oid, 'execute') as signed_in,
       has_function_privilege('service_role', p.oid, 'execute') as service,
       (p.proacl is null or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)) as everyone,
       md5(obj_description(p.oid, 'pg_proc')) as comment_md5
  from pg_proc p where p.pronamespace = 'public'::regnamespace
   and p.proname in ('md_word_count', 'md_figure_count', 'write_join', 'outline_json', 'metadata_json', 'qc_rule_ok') order by 1;
-- Expect BEFORE: 5 rows (md_figure_count is not there).
--   md_word_count  3559ebe24e0f5fb35acfd17340b091ff  293, volatility i, anon t, signed_in t, service t, everyone t, comment 24315502a9434b73d24dd1bb9a51b209
--   metadata_json  b0311b17dbaba51af0a1305b5e1e8757 2169, volatility s, anon f, signed_in t, service t, everyone f, comment 51de701f308ff132cd695eb9f14b63aa
--   outline_json   d6a62e333cd8da08b035ec70a86795a3 1593, volatility s, anon f, signed_in t, service t, everyone f, comment 6af28a81b5dcaf2e11ab150c42bc663f
--   qc_rule_ok     0d1b515b6b9092d6b960ca0dfdb6a83d  536, volatility i, anon f, signed_in t, service t, everyone f, comment 1f570ed08cd1a248f28f106950769337
--   write_join     a5f8728adb1fcca820e3702e72984bf4  639, volatility i, anon f, signed_in f, service t, everyone f, comment 86454e498b111da97befba1847066645
-- On each: invoker true, config {"search_path=\"\""}.
-- IF A BODY HASH DIFFERS, STOP: the live function is not the one 0045 copied, and 0045 would replace something unknown.

-- B4. Every other function of public, as one hash.
select count(*) as n, md5(string_agg(p.oid::regprocedure::text || md5(p.prosrc), ',' order by p.oid::regprocedure::text)) as others_md5 from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
   and p.proname not in ('md_word_count', 'md_figure_count', 'write_join', 'outline_json', 'metadata_json', 'qc_rule_ok');
-- Expect BEFORE: n 169. Keep the hash: A4 must give the same.

-- B5. The check on qc_dismissed.
select conname, convalidated, pg_get_constraintdef(oid) as definition from pg_constraint
 where conrelid = 'public.qc_dismissed'::regclass and conname = 'qc_dismissed_rule_check';
-- Expect BEFORE: 1 row, validated true. It refuses part_empty, part_not_final, part_blanks and part_no_sources, and no figure rule.

-- B6. The rows, and every saved word count as one hash.
select (select count(*) from public.section_versions) as versions, (select count(*) from public.section_drafts) as drafts,
       (select count(*) from public.book_part_versions) as part_versions, (select count(*) from public.qc_dismissed) as marks, (select count(*) from public.qc_runs) as runs,
       (select md5(string_agg(id::text || ':' || word_count, ',' order by id)) from public.section_versions) as version_words_md5,
       (select md5(string_agg(id::text || ':' || word_count, ',' order by id)) from public.book_part_versions) as part_words_md5,
       (select md5(string_agg(id::text || ':' || rule, ',' order by id)) from public.qc_dismissed) as marks_md5;
-- Expect BEFORE: keep the row. A6 must give the same.

-- B7. Every saved text: the live count and the count 0045 will give, side by side. The live function is on the left,
--     the new body, written out here, on the right.
with t as (select 'version' as kind, content from public.section_versions union all select 'draft', content from public.section_drafts
           union all select 'part version', content from public.book_part_versions union all select 'part draft', content from public.book_part_drafts),
     n as (select kind, content, public.md_word_count(content) as live,
                  (select count(*)::int from regexp_split_to_table(
                     replace(regexp_replace(replace(regexp_replace(coalesce(content, ''), '^[ \t]*\{\{figure:[a-z]\.[A-Za-z0-9_-]+\}\}[ \t]*$', '', 'gn'),
                                                    '[Verify: no source]', ' '),
                                            '^[ \t]*(#{1,6}|[-+]|[0-9]{1,9}[.)])[ \t]+', '', 'gn'), '*', ''),
                     '[ \t\n\r\f\v]+') w where w <> '') as new
             from t)
select kind, count(*) as texts, sum(live) as words, count(*) filter (where live <> new) as differ, count(*) filter (where content like '%{{figure:%') as with_a_token
  from n group by kind order by kind;
-- Expect BEFORE: differ 0 and with_a_token 0 on every row. Keep texts and words: A7 must give the same.
-- IF with_a_token IS NOT 0, STOP and look: a saved text already has a figure token, and no app writes one yet.

-- B8. What 05, 06 and 08 read (outline_json) for all books, without the 2 new keys, as one hash.
select count(*) as books, md5(string_agg(x.o, ',' order by x.id)) as outlines_md5
  from (select b.id, coalesce((select jsonb_agg(jsonb_set(c.c, '{sections}', coalesce((select jsonb_agg(s.s - 'figures' - 'draft_figures' order by s.n) from jsonb_array_elements(c.c -> 'sections') with ordinality s(s, n)), '[]'::jsonb)) order by c.n)
                                  from jsonb_array_elements(public.outline_json(b.id)) with ordinality c(c, n)), '[]'::jsonb)::text as o from public.books b) x;
-- Expect BEFORE: keep the row. A8 must give the same.

-- B9. What 10 reads (metadata_json) for all books, without figures_ai and the clock, as one hash.
select count(*) as books, md5(string_agg(((public.metadata_json(b.id) - 'now') #- '{ai,figures_ai}')::text, ',' order by b.id)) as metadata_md5 from public.books b;
-- Expect BEFORE: keep the row. A9 must give the same.

-- ═══════════════════════════ AFTER ═══════════════════════════

-- A1. The last migration.
select version, name from supabase_migrations.schema_migrations order by version desc limit 2;
-- Expect AFTER: 0045 figures, then 0044 aplus_fixes.

-- A2. The counts of public.
select (select count(*) from pg_tables where schemaname = 'public') as tables,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f') as functions,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef) as definers,
       (select count(*) from pg_policies where schemaname = 'public') as policies,
       (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal) as triggers;
-- Expect AFTER: 43, 175 (+1), 10, 124, 89.

-- A3. The 5 new bodies and md_figure_count. Settings, rights and comments of the 5 are as in B3.
select p.proname, md5(p.prosrc) as body_md5, length(p.prosrc) as body_length, not p.prosecdef as invoker, p.proconfig as config, p.provolatile as volatility,
       has_function_privilege('anon', p.oid, 'execute') as anon, has_function_privilege('authenticated', p.oid, 'execute') as signed_in,
       has_function_privilege('service_role', p.oid, 'execute') as service,
       (p.proacl is null or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)) as everyone,
       md5(obj_description(p.oid, 'pg_proc')) as comment_md5
  from pg_proc p where p.pronamespace = 'public'::regnamespace
   and p.proname in ('md_word_count', 'md_figure_count', 'write_join', 'outline_json', 'metadata_json', 'qc_rule_ok') order by 1;
-- Expect AFTER: 6 rows.
--   md_figure_count 71e8a59df0b9bf0865c703e5d01c9a09  175, volatility i, anon f, signed_in t, service t, everyone f, comment 182e9d24119f2a2108ed11fbc6e903ec
--   md_word_count   3ef9a9e3dc5c9522f417c50cb0a0eac0  426, the rest as B3
--   metadata_json   5c2c3c4bd8af85e8dc11cc7fd1ce04b7 2632, the rest as B3
--   outline_json    5498af6ecd33ae1700e9f5b7e7189848 1821, the rest as B3
--   qc_rule_ok      c184dcc156680111a178d52909068ec5  664, the rest as B3
--   write_join      0fce0eb7cd94da863dd45d92dc09c9fa  731, the rest as B3
-- On each: invoker true, config {"search_path=\"\""}.

-- A4. No other function changed.
select count(*) as n, md5(string_agg(p.oid::regprocedure::text || md5(p.prosrc), ',' order by p.oid::regprocedure::text)) as others_md5 from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
   and p.proname not in ('md_word_count', 'md_figure_count', 'write_join', 'outline_json', 'metadata_json', 'qc_rule_ok');
-- Expect AFTER: the same row as B4.

-- A5. The check on qc_dismissed.
select conname, convalidated, pg_get_constraintdef(oid) as definition from pg_constraint
 where conrelid = 'public.qc_dismissed'::regclass and conname = 'qc_dismissed_rule_check';
-- Expect AFTER: 1 row, validated true. The refused list is B5's, then figure_empty_label, figure_alt and figure_unreadable.

-- A6. The rows, and every saved word count as one hash.
select (select count(*) from public.section_versions) as versions, (select count(*) from public.section_drafts) as drafts,
       (select count(*) from public.book_part_versions) as part_versions, (select count(*) from public.qc_dismissed) as marks, (select count(*) from public.qc_runs) as runs,
       (select md5(string_agg(id::text || ':' || word_count, ',' order by id)) from public.section_versions) as version_words_md5,
       (select md5(string_agg(id::text || ':' || word_count, ',' order by id)) from public.book_part_versions) as part_words_md5,
       (select md5(string_agg(id::text || ':' || rule, ',' order by id)) from public.qc_dismissed) as marks_md5;
-- Expect AFTER: the same row as B6.

-- A7. Every saved text again: the live count is 0045's now, and the old body (0020) is written out on the right.
with t as (select 'version' as kind, content from public.section_versions union all select 'draft', content from public.section_drafts
           union all select 'part version', content from public.book_part_versions union all select 'part draft', content from public.book_part_drafts),
     n as (select kind, content, public.md_word_count(content) as live,
                  (select count(*)::int from regexp_split_to_table(
                     replace(regexp_replace(replace(coalesce(content, ''), '[Verify: no source]', ' '),
                                            '^[ \t]*(#{1,6}|[-+]|[0-9]{1,9}[.)])[ \t]+', '', 'gn'), '*', ''),
                     '[ \t\n\r\f\v]+') w where w <> '') as old
             from t)
select kind, count(*) as texts, sum(live) as words, count(*) filter (where live <> old) as differ, count(*) filter (where public.md_figure_count(content) > 0) as with_a_figure
  from n group by kind order by kind;
-- Expect AFTER: texts and words as in B7, differ 0 and with_a_figure 0 on every row.

-- A8. outline_json without the 2 new keys, and the new keys.
select count(*) as books, md5(string_agg(x.o, ',' order by x.id)) as outlines_md5
  from (select b.id, coalesce((select jsonb_agg(jsonb_set(c.c, '{sections}', coalesce((select jsonb_agg(s.s - 'figures' - 'draft_figures' order by s.n) from jsonb_array_elements(c.c -> 'sections') with ordinality s(s, n)), '[]'::jsonb)) order by c.n)
                                  from jsonb_array_elements(public.outline_json(b.id)) with ordinality c(c, n)), '[]'::jsonb)::text as o from public.books b) x;
-- Expect AFTER: the same row as B8.
select count(*) as sections, count(*) filter (where s ? 'figures' and s ? 'draft_figures') as with_both_keys, coalesce(sum((s ->> 'figures')::int), 0) as figures, coalesce(sum((s ->> 'draft_figures')::int), 0) as draft_figures
  from public.books b, jsonb_array_elements(public.outline_json(b.id)) c, jsonb_array_elements(c -> 'sections') s;
-- Expect AFTER: with_both_keys = sections, figures 0, draft_figures 0.

-- A9. metadata_json without figures_ai and the clock, and figures_ai.
select count(*) as books, md5(string_agg(((public.metadata_json(b.id) - 'now') #- '{ai,figures_ai}')::text, ',' order by b.id)) as metadata_md5 from public.books b;
-- Expect AFTER: the same row as B9.
select count(*) as books, count(*) filter (where public.metadata_json(b.id) #>> '{ai,figures_ai}' = '0') as with_zero from public.books b;
-- Expect AFTER: with_zero = books.

-- A10. The new rules answer (they read no table).
select public.md_word_count(E'Sit tall.\n\n{{figure:a.eyJ2IjoxfQ}}\n\nBreathe out.') as words,
       public.md_figure_count(E'{{figure:a.eyJ2IjoxfQ}}\n\n{{figure:m.eyJ2IjoxfQ}}') as figures,
       public.md_figure_count(E'{{figure:a.eyJ2IjoxfQ}}\n\n{{figure:m.eyJ2IjoxfQ}}', 'a') as from_ai,
       public.md_figure_count('See {{figure:a.eyJ2IjoxfQ}} here.') as in_a_sentence,
       public.write_join('{{figure:a.eyJ2IjoxfQ}}', 'Now breathe.') = E'{{figure:a.eyJ2IjoxfQ}}\n\nNow breathe.' as joined_apart,
       (select bool_and(public.qc_rule_ok(r)) from unnest(array['figure_no_source', 'figure_empty_label', 'figure_alt', 'figure_label_long', 'figure_many', 'figure_unreadable']) r) as six_rules,
       public.qc_rule_ok('figure') as made_up_rule;
-- Expect AFTER: 4, 2, 1, 0, true, true, false.
