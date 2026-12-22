-- 0043, 0044 and the A+ page model (v3 stage 3, Part 4): every shared case of tests/lib/aplus-cases.js (what
-- the 5 templates write, the edges that pass, one broken rule each) gets the same answer from
-- public.aplus_modules_ok as from kdpAplus.model.pageOk (tests/aplus-model.test.js).
-- The cases come from tools/aplus-page.mjs (Deno), so the two sides never hold their own copies.
-- Run: supabase/tests/sql/run.sh t0043_model.sql
\ir helpers.sql
\set fx `cd "$(git rev-parse --show-toplevel)" && deno run --allow-read tools/aplus-page.mjs`

select set_config('kdp.fx', :'fx', false) is not null as fx_loaded \gset

create temp table cases as
  select c ->> 'name' as name, (c ->> 'ok')::boolean as ok, c -> 'page' as page
  from jsonb_array_elements(current_setting('kdp.fx')::jsonb -> 'cases') c;

select pg_temp.chk('the shared cases are here (50 or more)', count(*) >= 50, count(*)::text) from cases;
select pg_temp.chk('some pass and some are refused', count(*) filter (where ok) >= 15 and count(*) filter (where not ok) >= 30,
  count(*) filter (where ok) || ' pass, ' || count(*) filter (where not ok) || ' refused') from cases;

-- one line a case; a null answer is a FAIL too (a CHECK would let a null through)
select pg_temp.chk('page: ' || name || ' → ' || case when ok then 'ok' else 'refused' end,
  public.aplus_modules_ok(page) is not distinct from ok, coalesce(public.aplus_modules_ok(page)::text, 'null'))
from cases order by name;

-- the made pages fit book_aplus as a whole: the column check and the 512 KB of the row
select pg_temp.chk('the templates'' pages are under 512 KB as Postgres counts them',
  bool_and(octet_length(page::text) <= 524288), max(octet_length(page::text))::text)
from cases where name like 'made:%';
