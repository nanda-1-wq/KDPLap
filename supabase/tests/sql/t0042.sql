-- 0042 (v3 stage 1, Part 1): book_metadata, book_description_versions, the 10 Metadata RPCs and
-- the title, subtitle and pen name lock. Plan: docs/reviews/2026-12-15-v3-stage1-plan.md, Part 1.
-- Section 12 uses two real sessions at once (dblink, this throwaway database only).
-- Run: supabase/tests/sql/run.sh t0042.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set P2 '''e0000000-0000-4000-8000-000000000002'''
\set P3 '''e0000000-0000-4000-8000-000000000003'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set K4 '''b0000000-0000-4000-8000-000000000004'''
\set K5 '''b0000000-0000-4000-8000-000000000005'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''

-- ── 1. The schema ──
select pg_temp.chk('table public.' || t || ' exists, with RLS on', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || t)), false))
  from unnest(array['book_metadata', 'book_description_versions']) t;
create temp table fns (sig text, who text);
insert into fns values
  ('metadata_html_ok(text)', 'user'), ('metadata_plain(text)', 'user'), ('metadata_has_text(text,text[])', 'user'), ('metadata_keywords_ok(text[])', 'user'),
  ('metadata_contributors_ok(jsonb)', 'user'), ('description_version_spent(uuid,timestamp with time zone,uuid)', 'user'),
  ('metadata_missing(uuid)', 'user'), ('metadata_json(uuid)', 'user'), ('finish_metadata(uuid)', 'user'),
  ('unlock_metadata(uuid)', 'user'), ('mark_metadata_reviewed(uuid)', 'user'),
  ('book_metadata_guard()', 'trigger'), ('book_metadata_touch_book()', 'trigger'), ('book_description_versions_guard()', 'trigger'),
  ('book_description_versions_trim()', 'trigger'), ('books_metadata_lock()', 'trigger'), ('books_metadata_review()', 'trigger'),
  ('pen_names_metadata_lock()', 'trigger'), ('pen_names_metadata_review()', 'trigger');
select pg_temp.chk(sig || ': SECURITY INVOKER, search_path empty', coalesce(
  (select not p.prosecdef and p.proconfig = array['search_path=""'] from pg_proc p where p.oid = to_regprocedure('public.' || sig)), false)) from fns;
select pg_temp.chk(sig || ': anon and public cannot run it, ' || case who when 'user' then 'authenticated can' else 'authenticated cannot (trigger)' end,
  coalesce((select not has_function_privilege('anon', p.oid, 'execute')
               and has_function_privilege('authenticated', p.oid, 'execute') = (f.who = 'user')
               and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
              from pg_proc p where p.oid = to_regprocedure('public.' || f.sig)), false)) from fns f;
select pg_temp.chk('the count of SECURITY DEFINER functions stays 10',
  (select count(*) = 10 from pg_proc where pronamespace = 'public'::regnamespace and prosecdef),
  (select string_agg(proname, ', ' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef));
select pg_temp.chk('no RPC takes a limit: each RPC has one argument, the book id',
  (select count(*) = 5 and bool_and(pronargs = 1 and proargtypes[0] = 'uuid'::regtype) from pg_proc
    where pronamespace = 'public'::regnamespace and proname in ('metadata_missing', 'metadata_json', 'finish_metadata', 'unlock_metadata', 'mark_metadata_reviewed')));
select pg_temp.chk('grants on ' || t || ': anon nothing; authenticated ' || want,
  coalesce((select string_agg(lower(a.privilege_type), ', ' order by a.privilege_type) from pg_class c, aclexplode(c.relacl) a
             where c.oid = to_regclass('public.' || t) and a.grantee = 'authenticated'::regrole) = want
       and not exists (select 1 from pg_class c, aclexplode(c.relacl) a where c.oid = to_regclass('public.' || t) and a.grantee in (0, 'anon'::regrole)), false))
  from (values ('book_metadata', 'insert, select, update'), ('book_description_versions', 'delete, insert, select')) v(t, want);

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name) values
  (:P1, :A, 'Nora  Mae Hale '), (:P2, :A, 'Plato'), (:P3, :A, 'Third Pen'), (:PB, :B, 'Pen B');
insert into public.books (id, user_id, pen_name_id, title, subtitle, series_name, series_number) values
  (:K1, :A, :P1, 'Chair Yoga for Seniors', 'Gentle moves', 'Easy Moves', 2),
  (:K2, :A, :P2, 'Second Book', null, null, null),
  (:K3, :A, null, 'No Pen Book', null, null, null),
  (:K4, :A, :P1, 'Same Pen, Empty 10', null, null, null),
  (:K5, :A, :P1, 'Same Pen, No 10', null, null, null),
  (:KB, :B, :PB, 'B Book', 'B sub', null, null);
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;

-- Reads that see the row whatever the role, and the saves as the app writes them.
create function pg_temp.m(b uuid) returns public.book_metadata language sql stable security definer as $$
  select * from public.book_metadata where book_id = b $$;
create function pg_temp.upd(b uuid, sets text) returns text language sql as $$
  select pg_temp.err(format('update public.book_metadata set %s where book_id = %L', sets, b)) $$;
create function pg_temp.reasons(b uuid) returns text language sql stable as $$
  select needs_review || ' ' || array_to_string(review_reasons, ',') from pg_temp.m(b) $$;
create function pg_temp.miss(b uuid) returns text language sql as $$
  select array_to_string(public.metadata_missing(b), ',') $$;
create function pg_temp.old(t text, b uuid) returns void language plpgsql security definer as $$
begin
  -- Moves updated_at into the past (the triggers off), so a touch can be seen.
  execute format('alter table public.%I disable trigger user', t);
  execute format('update public.%I set updated_at = %L where %I = %L', t, '2026-01-01 00:00+00', case t when 'books' then 'id' else 'book_id' end, b);
  execute format('alter table public.%I enable trigger user', t);
end $$;
grant execute on all functions in schema pg_temp to public;

-- ── 2. The first row: names once, declarations empty ──
:ASA
select pg_temp.expect('A opens 10: the row is made from the book id alone', format('insert into public.book_metadata (book_id) values (%L), (%L), (%L), (%L)', :K1, :K2, :K3, :K4), 'OK 4');
select pg_temp.chk('names from the pen name: the last word is the last name, spaces cleaned', (select author_first = 'Nora Mae' and author_last = 'Hale' from pg_temp.m(:K1)), pg_temp.m(:K1)::text);
select pg_temp.chk('a one-word pen name is the last name', (select author_first is null and author_last = 'Plato' from pg_temp.m(:K2)));
select pg_temp.chk('no pen name: no names', (select author_first is null and author_last is null from pg_temp.m(:K3)));
select pg_temp.chk('every declaration starts empty (null), never preselected',
  (select num_nonnulls(explicit, age_min, age_max, rights, ai_used, ai_text, ai_images, ai_translations, ai_tools, isbn_choice) = 0 from pg_temp.m(:K1)));
select pg_temp.chk('the other defaults: en, no text, not locked, no review',
  (select language = 'en' and edition is null and description = '' and contributors = '[]' and keywords = '{}' and categories = '{}' and unsourced = '{}'
      and locked_at is null and not needs_review and review_reasons = '{}' and user_id = :A from pg_temp.m(:K1)));
select pg_temp.expect('a second row for the same book is refused', format('insert into public.book_metadata (book_id) values (%L)', :K1), '23505%');
select pg_temp.expect('a row with a name typed in', format($q$insert into public.book_metadata (book_id, author_last) values (%L, 'Typed')$q$, :K5), 'OK 1');
select pg_temp.chk('…is kept, not filled', (select author_first is null and author_last = 'Typed' from pg_temp.m(:K5)));
:OWNER
delete from public.book_metadata where book_id = :K5;
update public.pen_names set name = 'Nora Hale' where id = :P1;
:ASA
select pg_temp.chk('the names are filled once: a later rename does not change them', (select author_first = 'Nora Mae' from pg_temp.m(:K1)));
select pg_temp.chk('…but the rename asks for a review', pg_temp.reasons(:K1) = 'true pen_name_renamed', pg_temp.reasons(:K1));
select pg_temp.chk('mark as reviewed', public.mark_metadata_reviewed(:K1) -> 'needs_review' = 'false');
select pg_temp.chk('…clears it', pg_temp.reasons(:K1) = 'false ', pg_temp.reasons(:K1));
select public.mark_metadata_reviewed(:K4) \g /dev/null

-- ── 3. Limits, at and over the edge ──
create temp table lim (name text, sets text, want text);
insert into lim values
  ('first name 100', $$author_first = repeat('a', 100)$$, 'OK 1'),
  ('first name 101', $$author_first = repeat('a', 101)$$, '23514%author_first%'),
  ('first name blank', $$author_first = ''$$, '23514%author_first%'),
  ('first name with an outer space', $$author_first = ' Ann'$$, '23514%author_first%'),
  ('first name null', $$author_first = null$$, 'OK 1'),
  ('last name 100', $$author_last = repeat('a', 100)$$, 'OK 1'),
  ('last name 101', $$author_last = repeat('a', 101)$$, '23514%author_last%'),
  ('last name blank', $$author_last = ' '$$, '23514%author_last%'),
  ('language other than en', $$language = 'fr'$$, '23514%language%'),
  ('edition 50', $$edition = repeat('e', 50)$$, 'OK 1'),
  ('edition 51', $$edition = repeat('e', 51)$$, '23514%edition%'),
  ('edition blank', $$edition = ''$$, '23514%edition%'),
  ('edition null', $$edition = null$$, 'OK 1'),
  ('description 12,000', $$description = repeat('d', 12000)$$, 'OK 1'),
  ('description 12,001', $$description = repeat('d', 12001)$$, '23514%description_length%'),
  ('description 4,212 is kept (D6)', $$description = repeat('d', 4212)$$, 'OK 1'),
  ('7 keywords, empty boxes allowed', $$keywords = array['a', '', 'c', '', 'e', '', 'g']$$, 'OK 1'),
  ('8 keywords', $$keywords = array['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']$$, '23514%keywords%'),
  ('a keyword of 52 is kept (D6)', $$keywords = array[repeat('k', 52)]$$, 'OK 1'),
  ('a keyword of 100', $$keywords = array[repeat('k', 100)]$$, 'OK 1'),
  ('a keyword of 101', $$keywords = array[repeat('k', 101)]$$, '23514%keywords%'),
  ('a null keyword', $$keywords = array['a', null]$$, '23514%keywords%'),
  ('keywords in two dimensions', $$keywords = array[['a', 'b'], ['c', 'd']]$$, '23514%keywords%'),
  ('3 categories', $$categories = array['Books › A', 'Books › B', 'Books › C']$$, 'OK 1'),
  ('4 categories', $$categories = array['a', 'b', 'c', 'd']$$, '23514%categories%'),
  ('a category of 250', $$categories = array[repeat('c', 250)]$$, 'OK 1'),
  ('a category of 251', $$categories = array[repeat('c', 251)]$$, '23514%categories%'),
  ('a blank category', $$categories = array[' ']$$, '23514%categories%'),
  ('categories in two dimensions', $$categories = array[['a', 'b']]$$, '23514%categories%'),
  ('10 unsourced numbers of 20', $$unsourced = array_fill(repeat('9', 20), array[10])$$, 'OK 1'),
  ('11 unsourced numbers', $$unsourced = array_fill('9'::text, array[11])$$, '23514%unsourced%'),
  ('an unsourced number of 21', $$unsourced = array[repeat('9', 21)]$$, '23514%unsourced%'),
  ('reading age 0 to 18', $$age_min = 0, age_max = 18$$, 'OK 1'),
  ('reading age minimum only', $$age_min = 8, age_max = null$$, 'OK 1'),
  ('reading age -1', $$age_min = -1$$, '23514%age%'),
  ('reading age 19', $$age_max = 19$$, '23514%age%'),
  ('reading age upside down', $$age_min = 9, age_max = 8$$, '23514%age%'),
  ('reading age equal', $$age_min = 9, age_max = 9$$, 'OK 1'),
  ('explicit Yes with a reading age', $$explicit = true, age_min = 9$$, '23514%age%'),
  ('explicit Yes, the reading age cleared', $$explicit = true, age_min = null, age_max = null$$, 'OK 1'),
  ('explicit No', $$explicit = false$$, 'OK 1'),
  ('rights own', $$rights = 'own'$$, 'OK 1'),
  ('rights public_domain', $$rights = 'public_domain'$$, 'OK 1'),
  ('rights other', $$rights = 'mine'$$, '23514%rights%'),
  ('ISBN choice kdp', $$isbn_choice = 'kdp'$$, 'OK 1'),
  ('ISBN choice own', $$isbn_choice = 'own'$$, 'OK 1'),
  ('ISBN choice other', $$isbn_choice = 'free'$$, '23514%isbn_choice%'),
  ('ai_used yes', $$ai_used = 'yes'$$, 'OK 1'),
  ('ai_used no', $$ai_used = 'no'$$, 'OK 1'),
  ('ai_used maybe', $$ai_used = 'maybe'$$, '23514%ai_used%'),
  ('ai_text takes no image code', $$ai_text = 'few_minimal'$$, '23514%ai_text%'),
  ('ai_images takes no text code', $$ai_images = 'some_minimal'$$, '23514%ai_images%'),
  ('ai_translations takes no image code', $$ai_translations = 'many_minimal'$$, '23514%ai_translations%'),
  ('AI tools 300', $$ai_tools = repeat('t', 300)$$, 'OK 1'),
  ('AI tools 301', $$ai_tools = repeat('t', 301)$$, '23514%ai_tools%'),
  ('AI tools blank', $$ai_tools = ' '$$, '23514%ai_tools%'),
  ('AI tools null', $$ai_tools = null$$, 'OK 1');
insert into lim select col || ' ' || c, format('%s = %L', col, c), 'OK 1'
  from (values ('ai_text'), ('ai_translations')) a(col), unnest(array['none', 'some_minimal', 'some_extensive', 'entire_minimal', 'entire_extensive']) c
  union all select 'ai_images ' || c, format('ai_images = %L', c), 'OK 1' from unnest(array['none', 'few_minimal', 'few_extensive', 'many_minimal', 'many_extensive']) c;
insert into lim values
  ('10 contributors', $$contributors = (select jsonb_agg(jsonb_build_object('role', 'editor', 'first', '', 'last', 'L' || i)) from generate_series(1, 10) i)$$, 'OK 1'),
  ('11 contributors', $$contributors = (select jsonb_agg(jsonb_build_object('role', 'editor', 'first', '', 'last', 'L' || i)) from generate_series(1, 11) i)$$, '23514%contributors%'),
  ('each contributor role', $$contributors = '[{"role":"editor","first":"A","last":"B"},{"role":"illustrator","first":"A","last":"B"},{"role":"translator","first":"A","last":"B"}]'$$, 'OK 1'),
  ('another contributor role', $$contributors = '[{"role":"author","first":"A","last":"B"}]'$$, '23514%contributors%'),
  ('a contributor without a last name', $$contributors = '[{"role":"editor","first":"A","last":" "}]'$$, '23514%contributors%'),
  ('a contributor name of 100', $$contributors = jsonb_build_array(jsonb_build_object('role', 'editor', 'first', repeat('f', 100), 'last', repeat('l', 100)))$$, 'OK 1'),
  ('a contributor first name of 101', $$contributors = jsonb_build_array(jsonb_build_object('role', 'editor', 'first', repeat('f', 101), 'last', 'L'))$$, '23514%contributors%'),
  ('a contributor last name of 101', $$contributors = jsonb_build_array(jsonb_build_object('role', 'editor', 'first', 'F', 'last', repeat('l', 101)))$$, '23514%contributors%'),
  ('a contributor with an extra key', $$contributors = '[{"role":"editor","first":"A","last":"B","x":1}]'$$, '23514%contributors%'),
  ('a contributor with a missing key', $$contributors = '[{"role":"editor","last":"B"}]'$$, '23514%contributors%'),
  ('a contributor with a number for a name', $$contributors = '[{"role":"editor","first":"A","last":5}]'$$, '23514%contributors%'),
  ('contributors as an object', $$contributors = '{"role":"editor"}'$$, '23514%contributors%'),
  ('contributors as text in a list', $$contributors = '["editor"]'$$, '23514%contributors%');
select pg_temp.chk('limit: ' || name || ' → ' || split_part(want, '%', 1), got like want, got) from (select name, want, pg_temp.upd(:K1, sets) as got from lim) x;

-- ── 4. The tags in the description ──
create temp table tags (name text, html text, ok boolean);
insert into tags values
  ('all 8 tags', '<h4>Study</h4><p><b>Bold</b> <i>it</i><br>next</p><ul><li>one</li></ul><ol><li>two</li></ol>', true),
  ('plain text', 'Plain text & more', true), ('escaped tags are text', 'a &lt;script&gt; b', true), ('empty', '', true),
  ('script', '<p>x</p><script>alert(1)</script>', false), ('img', '<img src=x onerror=alert(1)>', false), ('a link', '<a href="https://x.y">x</a>', false),
  ('an attribute on an allowed tag', '<p onclick="x()">x</p>', false), ('a class', '<p class="a">x</p>', false), ('a space in the tag', '<p >x</p>', false),
  ('h1', '<h1>x</h1>', false), ('h2', '<h2>x</h2>', false), ('h3', '<h3>x</h3>', false), ('span', '<span>x</span>', false), ('div', '<div>x</div>', false),
  ('em (KDP takes it, we never write it)', '<em>x</em>', false), ('u', '<u>x</u>', false), ('uppercase', '<P>x</P>', false), ('br with a slash', 'a<br/>b', false),
  ('a comment', '<!-- x -->', false), ('a lone <', 'a < b', false), ('a lone >', 'a > b', false),
  ('a tag hidden inside a tag', '<scr<b>ipt>alert(1)</scr</b>ipt>', false), ('a tag made by removing one', '<<b>p onclick=x>', false),
  ('a tag over two lines', E'<p\n>x</p>', false), ('svg', '<svg/onload=alert(1)>', false);
select pg_temp.chk('tags: ' || name || case when ok then ' saved' else ' refused' end, case when ok then got = 'OK 1' else got like '23514%description_html%' end, got)
  from (select name, ok, pg_temp.upd(:K1, format('description = %L', html)) as got from tags) x;
select pg_temp.chk('tags: the version table has the same check', pg_temp.err(format($q$insert into public.book_description_versions (book_id, body, source) values (%L, '<p onclick="x()">x</p>', 'manual')$q$, :K1)) like '23514%body_html%');
select pg_temp.chk('metadata_plain: tags, breaks and hard spaces are not text', public.text_is_blank(public.metadata_plain('<p>&nbsp;' || chr(160) || '</p><ul><li><br></li></ul>')) and public.metadata_plain('<p>Hi</p>') like '%Hi%');

-- ── 5. Description versions ──
:OWNER
insert into public.book_description_versions (user_id, book_id, body, source) values (:B, :KB, 'B text', 'manual');
:ASA
select pg_temp.expect('version: source ' || s, format('insert into public.book_description_versions (book_id, body, source) values (%L, %L, %L)', :K2, 'Text ' || s, s), 'OK 1') from unnest(array['manual', 'ai_draft', 'ai_shorten']) s;
select pg_temp.expect('version: another source refused', format($q$insert into public.book_description_versions (book_id, body, source) values (%L, 'x', 'ai')$q$, :K2), '23514%source%');
select pg_temp.expect('version: 12,000 saved', format($q$insert into public.book_description_versions (book_id, body, source) values (%L, repeat('v', 12000), 'manual')$q$, :K2), 'OK 1');
select pg_temp.expect('version: 12,001 refused', format($q$insert into public.book_description_versions (book_id, body, source) values (%L, repeat('v', 12001), 'manual')$q$, :K2), '23514%body_length%');
select pg_temp.expect('version: empty refused', format($q$insert into public.book_description_versions (book_id, body, source) values (%L, '<p></p>', 'manual')$q$, :K2), '23514%body_blank%');
select pg_temp.expect('version: created_at is the server clock', format($q$insert into public.book_description_versions (book_id, body, source, created_at) values (%L, 'Future', 'manual', '2099-01-01')$q$, :K2), 'OK 1');
select pg_temp.chk('version: …not the one sent', (select created_at < now() + interval '1 minute' from public.book_description_versions where body = 'Future'));
select pg_temp.expect('version: no update, ever', 'update public.book_description_versions set body = ''x''', '42501%');
select pg_temp.expect('version: no truncate', 'truncate public.book_description_versions', '42501%');
select pg_temp.expect('version: the writer''s delete removes nothing while 20 or fewer are kept', 'delete from public.book_description_versions', 'OK 0');
insert into public.book_description_versions (book_id, body, source) select :K1, 'v' || i, 'manual' from generate_series(1, 20) i;
select pg_temp.chk('versions: 20 kept', (select count(*) = 20 from public.book_description_versions where book_id = :K1));
insert into public.book_description_versions (book_id, body, source) values (:K1, 'v21', 'ai_draft');
select pg_temp.chk('versions: the 21st drops the oldest, only it', (select count(*) = 20 and min(substr(body, 2)::int) = 2 and max(substr(body, 2)::int) = 21 from public.book_description_versions where book_id = :K1),
  (select count(*) || ' ' || min(substr(body, 2)::int) from public.book_description_versions where book_id = :K1));
insert into public.book_description_versions (book_id, body, source) select :K1, 'v' || i, 'manual' from generate_series(22, 51) i;
select pg_temp.chk('versions: 30 more in one statement, still the newest 20 in order',
  (select string_agg(substr(body, 2), ',' order by created_at, id) from public.book_description_versions where book_id = :K1) = (select string_agg(i::text, ',' order by i) from generate_series(32, 51) i));
select pg_temp.expect('versions: the writer cannot delete a kept one', format('delete from public.book_description_versions where book_id = %L', :K1), 'OK 0');
select pg_temp.chk('versions: another book keeps its own', (select count(*) = 5 from public.book_description_versions where book_id = :K2));
:OWNER
select pg_temp.expect('version: the service role cannot save for another owner', format($q$insert into public.book_description_versions (user_id, book_id, body, source) values (%L, %L, 'x', 'manual')$q$, :B, :K1), 'P0001 metadata_owner%');

-- ── 6. Two users ──
:ASB
select pg_temp.expect('B reads none of A''s rows', 'select 1 from public.book_metadata', 'OK 0');
select pg_temp.expect('B reads only B''s versions', 'select 1 from public.book_description_versions', 'OK 1');
select pg_temp.expect('B changes none of A''s rows', 'update public.book_metadata set edition = ''x''', 'OK 0');
select pg_temp.expect('B cannot add 10 to A''s book', format('insert into public.book_metadata (book_id) values (%L)', :K5), '42501%');
select pg_temp.expect('B cannot add 10 to A''s book as A', format('insert into public.book_metadata (book_id, user_id) values (%L, %L)', :K5, :A), '42501%');
select pg_temp.expect('B cannot add a version to A''s book', format($q$insert into public.book_description_versions (book_id, body, source) values (%L, 'x', 'manual')$q$, :K1), '42501%');
select pg_temp.chk('B: metadata_json of A''s book is null', public.metadata_json(:K1) is null);
select pg_temp.chk('B: metadata_missing of A''s book is null', public.metadata_missing(:K1) is null);
select pg_temp.expect('B: ' || f || ' on A''s book reads as not found', format('select public.%s(%L)', f, :K1), 'P0002 book_not_found%') from unnest(array['finish_metadata', 'unlock_metadata', 'mark_metadata_reviewed']) f;
select pg_temp.chk('B: description_version_spent tells nothing about A''s versions', not public.description_version_spent(:K1, '2000-01-01', gen_random_uuid()));
:ANON
select pg_temp.expect('anon: ' || q, q, '42501%') from unnest(array['select 1 from public.book_metadata', 'select 1 from public.book_description_versions',
  'insert into public.book_metadata (book_id) values (gen_random_uuid())', 'select public.metadata_json(gen_random_uuid())', 'select public.finish_metadata(gen_random_uuid())']) q;

-- ── 7. The guard ──
:ASA
select pg_temp.expect('a direct write of locked_at refused', format('update public.book_metadata set locked_at = now() where book_id = %L', :K1), 'P0001 metadata_rpc%');
select pg_temp.expect('a direct write of needs_review refused', format('update public.book_metadata set needs_review = true, review_reasons = ''{title}'' where book_id = %L', :K1), 'P0001 metadata_rpc%');
select pg_temp.expect('a direct write of review_reasons refused', format('update public.book_metadata set review_reasons = ''{title}'' where book_id = %L', :K1), 'P0001 metadata_rpc%');
select pg_temp.expect('a new row cannot start locked', format('insert into public.book_metadata (book_id, locked_at) values (%L, now())', :K5), 'P0001 metadata_rpc%');
select pg_temp.expect('a new row cannot start with a review', format('insert into public.book_metadata (book_id, needs_review, review_reasons) values (%L, true, ''{title}'')', :K5), 'P0001 metadata_rpc%');
select pg_temp.expect('the row stays with its book', format('update public.book_metadata set book_id = %L where book_id = %L', :K5, :K1), 'P0001 metadata_fixed%');
select pg_temp.expect('the row stays with its owner', format('update public.book_metadata set user_id = %L where book_id = %L', :B, :K1), 'P0001 metadata_fixed%');
select pg_temp.expect('no delete by hand', 'delete from public.book_metadata', '42501%');
select pg_temp.expect('no truncate', 'truncate public.book_metadata', '42501%');
select pg_temp.expect('created_at does not move', format('update public.book_metadata set created_at = ''2000-01-01'' where book_id = %L', :K1), 'OK 1');
select pg_temp.chk('…it is the first one', (select created_at > '2020-01-01' from pg_temp.m(:K1)));
:OWNER
select pg_temp.expect('the service role cannot lock by hand either', format('update public.book_metadata set locked_at = now() where book_id = %L', :K1), 'P0001 metadata_rpc%');
select pg_temp.expect('the service role cannot add 10 for another owner', format('insert into public.book_metadata (book_id, user_id) values (%L, %L)', :K5, :B), 'P0001 metadata_owner%');
:ASA
select pg_temp.old('books', :K1) \g /dev/null
select pg_temp.old('book_metadata', :K1) \g /dev/null
select pg_temp.chk('an edit in 10', pg_temp.upd(:K1, 'edition = ''2''') = 'OK 1');
select pg_temp.chk('…moves the book to the top of Books, and updated_at moves', (select updated_at > '2026-06-01' from public.books where id = :K1) and (select updated_at > '2026-06-01' from pg_temp.m(:K1)));

-- ── 8. What is missing, reason by reason ──
select pg_temp.upd(:K2, $$description = '', keywords = '{}'$$) \g /dev/null
select pg_temp.chk('an empty 10: every required answer is named, in the order of the page', pg_temp.miss(:K2) = 'description_empty,categories,explicit,rights,ai_used,isbn_choice', pg_temp.miss(:K2));
select pg_temp.chk('no row yet: the same list, and no author', pg_temp.miss(:K5) = 'author_last,description_empty,categories,explicit,rights,ai_used,isbn_choice', pg_temp.miss(:K5));
select pg_temp.chk('no pen name', pg_temp.miss(:K3) like 'pen_name,author_last,%', pg_temp.miss(:K3));
select pg_temp.chk('no subtitle is never named: KDP does not ask for one (books 2, 3 and 5 have none)',
  (select bool_and(b.subtitle is null and not 'subtitle' = any (public.metadata_missing(b.id))) from public.books b where b.id in (:K2, :K3, :K5)));
select pg_temp.expect('setup: book 5 without a title', format('update public.books set title = null where id = %L', :K5), 'OK 1');
select pg_temp.chk('no title is named first', pg_temp.miss(:K5) like 'title,author_last,%', pg_temp.miss(:K5));
select pg_temp.expect('setup: …and with it again', format('update public.books set title = ''Same Pen, No 10'' where id = %L', :K5), 'OK 1');
-- The full, good answer set, then one thing wrong at a time.
create function pg_temp.good(b uuid) returns text language sql as $$
  select pg_temp.upd(b, $q$author_first = 'Nora', author_last = 'Hale', edition = null, description = '<p>Good text.</p>', unsourced = '{}', keywords = array['chair yoga', '', 'gentle exercise'],
    categories = array['Books › Health'], explicit = false, age_min = null, age_max = null, rights = 'own', ai_used = 'no', ai_text = null, ai_images = null, ai_translations = null,
    ai_tools = null, isbn_choice = 'kdp', contributors = '[]'$q$) $$;
grant execute on all functions in schema pg_temp to public;
select pg_temp.chk('all answers given', pg_temp.good(:K1) = 'OK 1');
select pg_temp.chk('…nothing is missing', pg_temp.miss(:K1) = '', pg_temp.miss(:K1));
create temp table wrong (name text, sets text, want text);
insert into wrong values
  ('no last name', 'author_last = null', 'author_last'),
  ('no first name is fine (one-word name)', 'author_first = null', ''),
  ('only tags', 'description = ''<p>&nbsp;</p>''', 'description_empty'),
  ('4,000 with tags', 'description = ''<p>'' || repeat(''d'', 3993) || ''</p>''', ''),
  ('4,001 with tags', 'description = ''<p>'' || repeat(''d'', 3994) || ''</p>''', 'description_long'),
  ('a web address', 'description = ''<p>See https://x.com</p>''', 'description_contact'),
  ('www', 'description = ''<p>See WWW.x.com</p>''', 'description_contact'),
  ('an email', 'description = ''<p>Write to me@site.com</p>''', 'description_contact'),
  ('no keywords is fine', 'keywords = ''{}''', ''),
  ('a keyword of 50', 'keywords = array[repeat(''k'', 50)]', ''),
  ('a keyword of 51', 'keywords = array[repeat(''k'', 51)]', 'keyword_long'),
  ('a keyword with quotes', 'keywords = array[''"yoga"'']', 'keyword_chars'),
  ('a keyword with curly quotes', 'keywords = array[''“yoga”'']', 'keyword_chars'),
  ('a keyword with a tag', 'keywords = array[''<b>yoga'']', 'keyword_chars'),
  ('a keyword with an apostrophe is fine', 'keywords = array[''women''''s yoga'']', ''),
  ('no category', 'categories = ''{}''', 'categories'),
  ('explicit not answered', 'explicit = null', 'explicit'),
  ('explicit Yes is an answer', 'explicit = true', ''),
  ('rights not answered', 'rights = null', 'rights'),
  ('AI not answered', 'ai_used = null', 'ai_used'),
  ('AI yes, nothing else', 'ai_used = ''yes''', 'ai_text,ai_images,ai_translations,ai_tools'),
  ('AI yes, no tool', 'ai_used = ''yes'', ai_text = ''some_minimal'', ai_images = ''none'', ai_translations = ''none''', 'ai_tools'),
  ('AI yes, all answered', 'ai_used = ''yes'', ai_text = ''some_minimal'', ai_images = ''none'', ai_translations = ''none'', ai_tools = ''Claude (Anthropic), inside NicheInk''', ''),
  ('AI yes, but none for all three', 'ai_used = ''yes'', ai_text = ''none'', ai_images = ''none'', ai_translations = ''none'', ai_tools = ''Claude''', 'ai_answers_conflict'),
  ('AI yes, none for all three and no tool', 'ai_used = ''yes'', ai_text = ''none'', ai_images = ''none'', ai_translations = ''none''', 'ai_answers_conflict,ai_tools'),
  ('AI yes, two none and one not answered: an open answer is no conflict', 'ai_used = ''yes'', ai_text = ''none'', ai_images = ''none'', ai_tools = ''Claude''', 'ai_translations'),
  ('AI yes, only text', 'ai_used = ''yes'', ai_text = ''entire_extensive'', ai_images = ''none'', ai_translations = ''none'', ai_tools = ''Claude''', ''),
  ('AI yes, only images', 'ai_used = ''yes'', ai_text = ''none'', ai_images = ''few_minimal'', ai_translations = ''none'', ai_tools = ''Claude''', ''),
  ('AI yes, only translations', 'ai_used = ''yes'', ai_text = ''none'', ai_images = ''none'', ai_translations = ''some_minimal'', ai_tools = ''Claude''', ''),
  ('AI no, with none for all three', 'ai_used = ''no'', ai_text = ''none'', ai_images = ''none'', ai_translations = ''none''', ''),
  ('no ISBN choice', 'isbn_choice = null', 'isbn_choice');
create function pg_temp.try(b uuid, sets text) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.good(b);
  r := pg_temp.upd(b, sets);
  return case when r = 'OK 1' then pg_temp.miss(b) else r end;
end $$;
grant execute on all functions in schema pg_temp to public;
select pg_temp.chk('missing: ' || name || ' → ' || coalesce(nullif(want, ''), 'nothing'), got = want, got) from (select name, want, pg_temp.try(:K1, sets) as got from wrong) x;

-- ── 9. Finish, lock, unlock ──
select pg_temp.upd(:K1, 'rights = null, isbn_choice = null') \g /dev/null
select pg_temp.good(:K1) \g /dev/null
select pg_temp.upd(:K1, 'rights = null, isbn_choice = null') \g /dev/null
select public.finish_metadata(:K1) as fin \gset
select pg_temp.chk('Finish with two answers missing: names them, locks nothing', :'fin'::jsonb -> 'missing' = '["rights", "isbn_choice"]' and :'fin'::jsonb -> 'locked_at' = 'null' and (select locked_at is null from pg_temp.m(:K1)), :'fin');
select pg_temp.chk('Finish on a book without a row: names what is missing', jsonb_array_length(public.finish_metadata(:K5) -> 'missing') = 7 and (select count(*) = 0 from public.book_metadata where book_id = :K5),
  public.finish_metadata(:K5) ->> 'missing');
select pg_temp.upd(:K1, $$rights = 'own', isbn_choice = 'kdp', ai_used = 'yes', ai_text = 'none', ai_images = 'none', ai_translations = 'none', ai_tools = 'Claude'$$) \g /dev/null
select public.finish_metadata(:K1) as fin \gset
select pg_temp.chk('Finish with AI yes and none for all three: refused, locks nothing', :'fin'::jsonb -> 'missing' = '["ai_answers_conflict"]' and :'fin'::jsonb -> 'locked_at' = 'null' and (select locked_at is null from pg_temp.m(:K1)), :'fin');
select public.unlock_metadata(:K1) \g /dev/null
select pg_temp.good(:K1) \g /dev/null
select public.finish_metadata(:K1) as fin \gset
select pg_temp.chk('Finish: locked, nothing missing, updated_at returned', :'fin'::jsonb -> 'missing' = '[]' and (:'fin'::jsonb ->> 'locked_at')::timestamptz = (select locked_at from pg_temp.m(:K1))
  and (:'fin'::jsonb ->> 'updated_at')::timestamptz = (select updated_at from pg_temp.m(:K1)), :'fin');
select pg_temp.chk('Finish again: the same answer (a double click is no error)', public.finish_metadata(:K1) -> 'locked_at' = :'fin'::jsonb -> 'locked_at');
select pg_temp.chk('the flag does not stay on after Finish', coalesce(current_setting('kdp.metadata_write', true), '') = '' and pg_temp.upd(:K1, 'locked_at = null') like 'P0001 metadata_rpc%');

select pg_temp.expect('locked: title change refused, the book is named', format('update public.books set title = ''New'' where id = %L', :K1), 'P0001 metadata_locked | %"Chair Yoga for Seniors"%');
select pg_temp.expect('locked: title to null refused', format('update public.books set title = null, subtitle = null where id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: subtitle change refused', format('update public.books set subtitle = ''New'' where id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: subtitle to null refused', format('update public.books set subtitle = null where id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: another pen name refused', format('update public.books set pen_name_id = %L where id = %L', :P3, :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: no pen name refused', format('update public.books set pen_name_id = null where id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: a pen name rename refused, the book is named', format('update public.pen_names set name = ''New Name'' where id = %L', :P1), 'P0001 metadata_locked | %"Chair Yoga for Seniors"%');
select pg_temp.expect('locked: the same three values again are saved', format('update public.books set title = title, subtitle = ''Gentle moves'', pen_name_id = %L where id = %L', :P1, :K1), 'OK 1');
select pg_temp.expect('locked: the same pen name with a new bio is saved', format('update public.pen_names set name = ''Nora Hale'', bio_text = ''New bio.'' where id = %L', :P1), 'OK 1');
select pg_temp.expect('locked: other book fields are saved', format('update public.books set series_name = ''S'', current_step = 10 where id = %L', :K1), 'OK 1');
select pg_temp.expect('locked: another book''s title is free', format('update public.books set title = ''Same Pen, New Title'' where id = %L', :K4), 'OK 1');
select pg_temp.expect('locked: another pen name is free', format('update public.pen_names set name = ''Third'' where id = %L', :P3), 'OK 1');
-- The KDP names are on the cover too, so they lock with the title; the rest of 10 stays open.
select pg_temp.expect('locked: first name change refused, the book is named', format('update public.book_metadata set author_first = ''Ann'' where book_id = %L', :K1), 'P0001 metadata_locked | %"Chair Yoga for Seniors"%');
select pg_temp.expect('locked: first name to null refused', format('update public.book_metadata set author_first = null where book_id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: last name change refused', format('update public.book_metadata set author_last = ''Vale'' where book_id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: last name to null refused', format('update public.book_metadata set author_last = null where book_id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: a name in a save with other answers refuses the whole save', format('update public.book_metadata set author_last = ''Vale'', edition = ''9'' where book_id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: the same names again are saved', format('update public.book_metadata set author_first = ''Nora'', author_last = ''Hale'' where book_id = %L', :K1), 'OK 1');
select pg_temp.chk('locked: the names are the ones that were finished, and nothing of the refused save stayed', (select author_first = 'Nora' and author_last = 'Hale' and edition is null from pg_temp.m(:K1)), pg_temp.m(:K1)::text);
select pg_temp.expect('locked: the ' || a || ' can still change', format('update public.book_metadata set %s where book_id = %L', s, :K1), 'OK 1') from (values
  ('description', 'description = ''<p>New text.</p>'''), ('keywords', 'keywords = array[''chair yoga'']'), ('categories', 'categories = array[''Books › Sport'']'),
  ('edition, language and contributors', 'edition = ''2'', language = ''en'', contributors = ''[{"role":"editor","first":"A","last":"B"}]'''),
  ('audience', 'explicit = false, age_min = 9, age_max = 12'), ('rights', 'rights = ''public_domain'''), ('ISBN choice', 'isbn_choice = ''own'''),
  ('AI answers', 'ai_used = ''yes'', ai_text = ''some_minimal'', ai_images = ''none'', ai_translations = ''none'', ai_tools = ''Claude''')) v(a, s);
select pg_temp.chk('locked: …and 10 stays locked', (select locked_at is not null and description = '<p>New text.</p>' from pg_temp.m(:K1)));
create function pg_temp.hint(q text) returns text language plpgsql as $$
declare h text;
begin execute q; return 'OK'; exception when others then get stacked diagnostics h = pg_exception_hint; return h; end $$;
grant execute on all functions in schema pg_temp to public;
select pg_temp.chk('the hint is the book id, for the link to 10 (title)', pg_temp.hint(format('update public.books set title = ''New'' where id = %L', :K1)) = :K1);
select pg_temp.chk('the hint is the book id, for the link to 10 (pen name)', pg_temp.hint(format('update public.pen_names set name = ''New'' where id = %L', :P1)) = :K1);
select pg_temp.chk('the hint is the book id (KDP name)', pg_temp.hint(format('update public.book_metadata set author_last = ''New'' where book_id = %L', :K1)) = :K1);
:OWNER
select pg_temp.expect('locked: the service role is refused too', format('update public.books set title = ''New'' where id = %L', :K1), 'P0001 metadata_locked%');
select pg_temp.expect('locked: …for the KDP names as well', format('update public.book_metadata set author_last = ''New'' where book_id = %L', :K1), 'P0001 metadata_locked%');
:ASA
select pg_temp.chk('nothing changed while locked', (select title = 'Chair Yoga for Seniors' and subtitle = 'Gentle moves' and pen_name_id = :P1 from public.books where id = :K1)
  and (select name = 'Nora Hale' from public.pen_names where id = :P1) and pg_temp.reasons(:K1) = 'false ');
-- A second locked book on the same pen name. It has no subtitle: KDP does not ask for one.
select pg_temp.good(:K4) \g /dev/null
select public.finish_metadata(:K4) as fin \gset
select pg_temp.chk('the second book locks too, without a subtitle', :'fin'::jsonb -> 'missing' = '[]' and :'fin'::jsonb ->> 'locked_at' is not null and (select subtitle is null from public.books where id = :K4), :'fin');
select pg_temp.expect('locked without a subtitle: adding one is refused', format('update public.books set subtitle = ''Sub four'' where id = %L', :K4), 'P0001 metadata_locked%');
select pg_temp.expect('two locked books: the message says how many more', format('update public.pen_names set name = ''New Name'' where id = %L', :P1), 'P0001 metadata_locked | %1 more%');
select pg_temp.chk('unlock book 4', public.unlock_metadata(:K4) -> 'locked_at' = 'null');
select pg_temp.expect('one is still locked: the rename is refused', format('update public.pen_names set name = ''New Name'' where id = %L', :P1), 'P0001 metadata_locked%');

select public.unlock_metadata(:K1) as un \gset
select pg_temp.chk('Unlock: free again, and no review mark', :'un'::jsonb -> 'locked_at' = 'null' and :'un'::jsonb -> 'needs_review' = 'false' and (select locked_at is null and not needs_review from pg_temp.m(:K1)), :'un');
select pg_temp.chk('Unlock again is no error', public.unlock_metadata(:K1) -> 'locked_at' = 'null');
select pg_temp.expect('after Unlock the KDP names change', format('update public.book_metadata set author_first = ''Ann'', author_last = ''Vale'' where book_id = %L', :K1), 'OK 1');
select pg_temp.good(:K1) \g /dev/null
select pg_temp.expect(f || ' on a book with no 10: metadata_not_found', format('select public.%s(%L)', f, :K5), 'P0002 metadata_not_found%') from unnest(array['unlock_metadata', 'mark_metadata_reviewed']) f;

-- ── 10. Needs review ──
select pg_temp.old('book_metadata', :K1) \g /dev/null
select pg_temp.expect('not locked: the subtitle changes', format('update public.books set subtitle = ''Gentle moves at home'' where id = %L', :K1), 'OK 1');
select pg_temp.chk('…and 10 needs review: subtitle', pg_temp.reasons(:K1) = 'true subtitle', pg_temp.reasons(:K1));
select pg_temp.chk('Finish waits for the review', public.finish_metadata(:K1) -> 'missing' = '["needs_review"]' and (select locked_at is null from pg_temp.m(:K1)));
select pg_temp.expect('the title and the pen name change in one save', format('update public.books set title = ''Chair Yoga'', pen_name_id = %L where id = %L', :P3, :K1), 'OK 1');
select pg_temp.chk('…each reason once, the old one kept', pg_temp.reasons(:K1) = 'true subtitle,title,pen_name', pg_temp.reasons(:K1));
select pg_temp.expect('the title changes again', format('update public.books set title = ''Chair Yoga for Seniors'' where id = %L', :K1), 'OK 1');
select pg_temp.chk('…no repeat', pg_temp.reasons(:K1) = 'true subtitle,title,pen_name', pg_temp.reasons(:K1));
select pg_temp.expect('the new pen name is renamed', format('update public.pen_names set name = ''Third Pen'' where id = %L', :P3), 'OK 1');
select pg_temp.chk('…one more reason', pg_temp.reasons(:K1) = 'true subtitle,title,pen_name,pen_name_renamed', pg_temp.reasons(:K1));
select public.mark_metadata_reviewed(:K1) as rv \gset
select pg_temp.chk('Mark as reviewed clears them all', :'rv'::jsonb -> 'needs_review' = 'false' and pg_temp.reasons(:K1) = 'false ');
select pg_temp.chk('…then Finish works', public.finish_metadata(:K1) -> 'missing' = '[]');
select pg_temp.chk('Mark as reviewed on a locked 10 changes nothing', public.mark_metadata_reviewed(:K1) ->> 'locked_at' is not null and (select locked_at is not null from pg_temp.m(:K1)));
select public.unlock_metadata(:K1) \g /dev/null
select pg_temp.expect('the same title again: saved', format('update public.books set title = title, subtitle = subtitle where id = %L', :K1), 'OK 1');
select pg_temp.chk('…no review', pg_temp.reasons(:K1) = 'false ');
-- "If 10 has text": the description or a keyword; for a pen name also the KDP names.
select pg_temp.upd(:K2, $$description = '<p> </p>', keywords = array['', ' '], categories = array['Books › X'], author_first = null, author_last = null$$) \g /dev/null
select pg_temp.expect('10 without text: title and pen name change', format('update public.books set title = ''Second'', pen_name_id = %L where id = %L', :P1, :K2), 'OK 1');
select pg_temp.chk('…no review: there is nothing to check', pg_temp.reasons(:K2) = 'false ', pg_temp.reasons(:K2));
select pg_temp.upd(:K2, $$author_last = 'Plato'$$) \g /dev/null
select pg_temp.err(format('update public.books set title = ''Second Book'', pen_name_id = %L where id = %L', :P2, :K2)) \g /dev/null
select pg_temp.chk('…only the KDP names filled: the pen name counts, the title does not', pg_temp.reasons(:K2) = 'true pen_name', pg_temp.reasons(:K2));
select public.mark_metadata_reviewed(:K2) \g /dev/null
select pg_temp.upd(:K2, $$keywords = array['', 'yoga']$$) \g /dev/null
select pg_temp.err(format('update public.books set title = ''Second'' where id = %L', :K2)) \g /dev/null
select pg_temp.chk('…one keyword is text', pg_temp.reasons(:K2) = 'true title', pg_temp.reasons(:K2));
select pg_temp.expect('a book without 10: the title is free', format('update public.books set title = ''Fifth'' where id = %L', :K5), 'OK 1');
select pg_temp.old('books', :K2) \g /dev/null
select public.mark_metadata_reviewed(:K2) \g /dev/null
select pg_temp.chk('a review mark or a lock does not move the book on Books', (select updated_at < '2026-06-01' from public.books where id = :K2));

-- ── 11. metadata_json ──
:OWNER
insert into public.chapters (id, user_id, book_id, position, kind, title) values ('c0000000-0000-4000-8000-000000000001', :A, :K1, 1, 'chapter', 'One');
insert into public.sections (id, user_id, chapter_id, position, title) select ('d0000000-0000-4000-8000-00000000000' || i)::uuid, :A, 'c0000000-0000-4000-8000-000000000001', i, 'S' || i from generate_series(1, 4) i;
:ASA
select public.metadata_json(:K1) as j \gset
select pg_temp.chk('metadata_json: no AI yet: 0 of 4 sections, 0 parts, no back cover', :'j'::jsonb -> 'ai' = '{"sections": 4, "sections_ai": 0, "parts_ai": 0, "back_cover_ai": false, "figures_ai": 0}', :'j'::jsonb ->> 'ai');
select pg_temp.chk('metadata_json: the keys', (select array_agg(k order by k) from jsonb_object_keys(:'j'::jsonb) k) = array['ai', 'book', 'metadata', 'missing', 'now', 'print']);
select pg_temp.chk('metadata_json: the book values, read where they live', :'j'::jsonb -> 'book' = jsonb_build_object('id', :K1, 'title', 'Chair Yoga for Seniors', 'subtitle', 'Gentle moves at home', 'series_name', 'S', 'series_number', 2,
  'pen_name_id', :P3, 'pen_name', 'Third Pen'), :'j'::jsonb ->> 'book');
select pg_temp.chk('metadata_json: print values without 08 and without a Print PDF', :'j'::jsonb -> 'print' = '{"trim": "6x9", "paper": "white", "isbn": null, "pdf": null}', :'j'::jsonb ->> 'print');
select pg_temp.chk('metadata_json: the row without user_id, and what is missing', not :'j'::jsonb -> 'metadata' ? 'user_id' and :'j'::jsonb #>> '{metadata,author_last}' = 'Hale' and :'j'::jsonb -> 'missing' = '[]', :'j'::jsonb ->> 'missing');
select pg_temp.chk('metadata_json: no row yet: metadata is null', jsonb_typeof(public.metadata_json(:K5) -> 'metadata') = 'null');
:OWNER
insert into public.section_versions (user_id, section_id, version_no, content, source) values
  (:A, 'd0000000-0000-4000-8000-000000000001', 1, 'AI text', 'generate'), (:A, 'd0000000-0000-4000-8000-000000000001', 2, 'My text', 'manual'),
  (:A, 'd0000000-0000-4000-8000-000000000002', 1, 'Mine', 'manual'), (:A, 'd0000000-0000-4000-8000-000000000002', 2, 'Improved', 'improve'), (:A, 'd0000000-0000-4000-8000-000000000002', 3, 'Short', 'shorten'),
  (:A, 'd0000000-0000-4000-8000-000000000003', 1, 'AI', 'generate'), (:A, 'd0000000-0000-4000-8000-000000000003', 2, 'AI two', 'generate');
-- Parts as the table owner: the guard allows ai_draft only under apply_part_draft's flag.
select set_config('kdp.part_write', 'on', false), set_config('kdp.part_draft_apply', 'on', false) \g /dev/null
insert into public.book_part_versions (user_id, part_id, version_no, content, source) select :A, id, 1, 'AI part', 'ai_draft' from public.book_parts where book_id = :K1 and kind in ('preface', 'dedication', 'acknowledgments');
insert into public.book_part_versions (user_id, part_id, version_no, content, source) select :A, id, 2, 'Mine', 'manual' from public.book_parts where book_id = :K1 and kind = 'preface';
insert into public.book_part_versions (user_id, part_id, version_no, content, source) select :A, id, 1, 'Improved', 'improve' from public.book_parts where book_id = :K1 and kind = 'foreword';
select set_config('kdp.part_write', '', false), set_config('kdp.part_draft_apply', '', false) \g /dev/null
update public.book_parts set enabled = true where book_id = :K1 and kind in ('preface', 'dedication', 'foreword');
:ASA
insert into public.cover_blurbs (book_id, body, source) values (:K1, 'AI blurb', 'ai');
select public.metadata_json(:K1) as j \gset
select pg_temp.chk('metadata_json: a first draft in 2 of 4 sections (edits do not count), in 2 parts of the book (a part that is off does not count), and the back cover',
  :'j'::jsonb -> 'ai' = '{"sections": 4, "sections_ai": 2, "parts_ai": 2, "back_cover_ai": true, "figures_ai": 0}', :'j'::jsonb ->> 'ai');
select pg_temp.chk('metadata_json: the same section rule as export_json',
  (:'j'::jsonb #>> '{ai,sections_ai}')::int = (select count(*) from jsonb_path_query(public.export_json(:K1), '$.chapters[*].sections[*] ? (@.ai == "draft")')));
-- The history rule, as for sections: an edit after an AI draft does not make it the writer's.
insert into public.cover_blurbs (book_id, body, source) values (:K1, 'My blurb', 'manual');
select pg_temp.chk('metadata_json: an AI blurb in the history counts, though the newest is the writer''s', public.metadata_json(:K1) #> '{ai,back_cover_ai}' = 'true', public.metadata_json(:K1) ->> 'ai');
insert into public.cover_blurbs (book_id, body, source) values (:K4, 'Only mine', 'manual');
select pg_temp.chk('metadata_json: only the writer''s blurbs: no back cover', public.metadata_json(:K4) #> '{ai,back_cover_ai}' = 'false');
select pg_temp.chk('metadata_json: another book counts nothing of it', public.metadata_json(:K2) -> 'ai' = '{"sections": 0, "sections_ai": 0, "parts_ai": 0, "back_cover_ai": false, "figures_ai": 0}');
insert into public.book_formats (book_id, paper, isbn) values (:K1, 'cream', '9780306406157');
:OWNER
update public.sections set status = 'final', current_version_id = (select id from public.section_versions v where v.section_id = sections.id and version_no = 1) where id = 'd0000000-0000-4000-8000-000000000001';
insert into public.book_exports (user_id, book_id, format, include, parts, versions, page_count, settings_key, engine)
  values (:A, :K1, 'pdf', 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}',
         array(select id from public.section_versions where section_id = 'd0000000-0000-4000-8000-000000000001' and version_no = 1), 48, public.format_key(:K1), 'typst 0.14.2 · t1');
:ASA
select pg_temp.chk('metadata_json: paper and ISBN from 08, pages from the last Print PDF',
  (public.metadata_json(:K1) -> 'print') @> '{"trim": "6x9", "paper": "cream", "isbn": "9780306406157", "pdf": {"pages": 48}}', public.metadata_json(:K1) ->> 'print');

-- ── 12. Two sessions at once (dblink) ──
:OWNER
create extension dblink;
-- Opens session n as user A, with an open transaction.
create function pg_temp.open(n text) returns void language plpgsql as $$
begin
  perform dblink_connect(n, format('host=127.0.0.1 port=%s dbname=%s user=postgres', current_setting('port'), current_database()));
  perform dblink_exec(n, 'set deadlock_timeout = ''200ms'''); -- before the role: superuser only
  perform dblink_exec(n, 'set role authenticated'); perform dblink_exec(n, 'set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a''');
  perform dblink_exec(n, 'set lock_timeout = ''10s''');
  perform dblink_exec(n, 'begin');
end $$;
-- Sends q and waits a moment: 'waits' when the session is held by a lock, else 'done'.
create function pg_temp.go(n text, q text) returns text language plpgsql as $$
begin
  perform dblink_send_query(n, q);
  perform pg_sleep(0.5);
  return case when dblink_is_busy(n) = 1 then 'waits' else 'done' end;
end $$;
-- The answer of the sent query, or its error text.
create function pg_temp.answer(n text) returns text language plpgsql as $$
declare r text; e text;
begin
  select v into r from dblink_get_result(n, false) t(v text);
  e := dblink_error_message(n);
  perform * from dblink_get_result(n, false) t(v text);
  return case when r is null and e <> 'OK' then e else coalesce(r, 'null') end;
end $$;
create function pg_temp.close(n text, how text) returns void language plpgsql as $$
begin perform dblink_exec(n, how); perform dblink_disconnect(n); end $$;
:ASA
select public.unlock_metadata(:K1) \g /dev/null
select public.mark_metadata_reviewed(:K1) \g /dev/null
select pg_temp.good(:K1) \g /dev/null
:OWNER
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
-- a. Finish in tab 1 (not yet committed), a title save in tab 2.
select pg_temp.chk('race a: Finish runs in session 1', pg_temp.go('s1', format('select public.finish_metadata(%L)::text', :K1)) = 'done' and pg_temp.answer('s1') like '%"missing": []%');
select pg_temp.chk('race a: a title save in session 2 waits for it', pg_temp.go('s2', format('update public.books set title = ''Slipped'' where id = %L returning title', :K1)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s2') as got \gset
select pg_temp.chk('race a: …and is refused: it cannot slip past the lock', :'got' like '%metadata_locked%', :'got');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'rollback') \g /dev/null
:ASA
select public.unlock_metadata(:K1) \g /dev/null
:OWNER
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
-- b. The same with a pen name rename.
select pg_temp.chk('race b: Finish runs in session 1', pg_temp.go('s1', format('select public.finish_metadata(%L)::text', :K1)) = 'done' and pg_temp.answer('s1') like '%"missing": []%');
select pg_temp.chk('race b: a pen name rename in session 2 waits', pg_temp.go('s2', format('update public.pen_names set name = ''Slipped'' where id = %L returning name', :P3)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s2') as got \gset
select pg_temp.chk('race b: …and is refused', :'got' like '%metadata_locked%', :'got');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'rollback') \g /dev/null
:ASA
select public.unlock_metadata(:K1) \g /dev/null
:OWNER
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
-- c. The title save is first: Finish waits, then sees the change and asks for the review.
select pg_temp.chk('race c: a title save runs in session 1', pg_temp.go('s1', format('update public.books set title = ''First in'' where id = %L returning title', :K1)) = 'done' and pg_temp.answer('s1') = 'First in');
select pg_temp.chk('race c: Finish in session 2 waits', pg_temp.go('s2', format('select public.finish_metadata(%L)::text', :K1)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s2') as got \gset
select pg_temp.chk('race c: …and does not lock a title nobody saw', :'got' like '%"missing": ["needs_review"]%', :'got');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'rollback') \g /dev/null
:ASA
select public.mark_metadata_reviewed(:K1) \g /dev/null
:OWNER
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
-- d. A rename is first, then Finish.
select pg_temp.chk('race d: a rename runs in session 1', pg_temp.go('s1', format('update public.pen_names set name = ''Renamed First'' where id = %L returning name', :P3)) = 'done' and pg_temp.answer('s1') = 'Renamed First');
select pg_temp.chk('race d: Finish in session 2 waits', pg_temp.go('s2', format('select public.finish_metadata(%L)::text', :K1)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s2') as got \gset
select pg_temp.chk('race d: …and asks for the review', :'got' like '%"missing": ["needs_review"]%', :'got');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'rollback') \g /dev/null
:ASA
select public.mark_metadata_reviewed(:K1) \g /dev/null
:OWNER
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
-- e. No deadlock: a title save holds the book, an autosave of 10 must not wait for it (it only touches the book), and then the title save writes its mark.
select pg_temp.chk('race e: session 1 holds the book row', pg_temp.go('s1', format('select id::text from public.books where id = %L for update', :K1)) = 'done' and pg_temp.answer('s1') = :K1);
select pg_temp.chk('race e: an autosave of 10 in session 2 does not wait', pg_temp.go('s2', format('update public.book_metadata set edition = ''3'' where book_id = %L returning edition', :K1)) = 'done' and pg_temp.answer('s2') = '3');
select pg_temp.chk('race e: the title save in session 1 waits for the autosave', pg_temp.go('s1', format('update public.books set title = ''After the autosave'' where id = %L returning title', :K1)) = 'waits');
select dblink_exec('s2', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s1') as got \gset
select pg_temp.chk('race e: …then saves, no deadlock', :'got' = 'After the autosave', :'got');
select pg_temp.close('s1', 'commit'), pg_temp.close('s2', 'rollback') \g /dev/null
select pg_temp.chk('race e: both saves are there, and 10 needs review', (select edition = '3' from pg_temp.m(:K1)) and pg_temp.reasons(:K1) = 'true title', pg_temp.reasons(:K1));
-- f. Two version saves at once: still 20.
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
select pg_temp.chk('race f: session 1 saves a version', pg_temp.go('s1', format('insert into public.book_description_versions (book_id, body, source) values (%L, ''r1'', ''manual'') returning body', :K1)) = 'done' and pg_temp.answer('s1') = 'r1');
select pg_temp.chk('race f: session 2 waits for it', pg_temp.go('s2', format('insert into public.book_description_versions (book_id, body, source) values (%L, ''r2'', ''manual'') returning body', :K1)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.chk('race f: session 2 saves', pg_temp.answer('s2') = 'r2');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'commit') \g /dev/null
select pg_temp.chk('race f: exactly 20 kept, the two new ones last', (select count(*) = 20 from public.book_description_versions where book_id = :K1)
  and (select array_agg(body order by created_at desc, id desc) from (select * from public.book_description_versions where book_id = :K1 order by created_at desc, id desc limit 2) x) = array['r2', 'r1']);
-- g. Finish in tab 1, a KDP name typed in tab 2: it cannot slip past the lock either.
:ASA
select public.mark_metadata_reviewed(:K1) \g /dev/null
:OWNER
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
select pg_temp.chk('race g: Finish runs in session 1', pg_temp.go('s1', format('select public.finish_metadata(%L)::text', :K1)) = 'done' and pg_temp.answer('s1') like '%"missing": []%');
select pg_temp.chk('race g: a last name save in session 2 waits', pg_temp.go('s2', format('update public.book_metadata set author_last = ''Slipped'' where book_id = %L returning author_last', :K1)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s2') as got \gset
select pg_temp.chk('race g: …and is refused', :'got' like '%metadata_locked%', :'got');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'rollback') \g /dev/null
select pg_temp.chk('race g: the finished name stays', (select author_last = 'Hale' and locked_at is not null from pg_temp.m(:K1)));
:ASA
select public.unlock_metadata(:K1) \g /dev/null
:OWNER
drop extension dblink;

-- ── 13. Deletes still work ──
:ASA
select public.mark_metadata_reviewed(:K1) \g /dev/null
select pg_temp.chk('setup: book 1 is locked again', public.finish_metadata(:K1) ->> 'locked_at' is not null);
select pg_temp.expect('a locked book can still be deleted', format('delete from public.books where id = %L', :K1), 'OK 1');
select pg_temp.chk('…and takes its 10 and its versions with it', (select count(*) = 0 from public.book_metadata where book_id = :K1) and (select count(*) = 0 from public.book_description_versions where book_id = :K1));
select pg_temp.expect('the pen name is free again', format('update public.pen_names set name = ''Free'' where id = %L', :P3), 'OK 1');
-- A whole user, with a locked book that has a pen name, and a kept version.
:ASB
select pg_temp.expect('setup: B opens 10', format('insert into public.book_metadata (book_id) values (%L)', :KB), 'OK 1');
select pg_temp.good(:KB) \g /dev/null
select pg_temp.chk('setup: B''s book is locked', public.finish_metadata(:KB) ->> 'locked_at' is not null);
:OWNER
select pg_temp.chk('setup: B has a locked 10 and a version', (select count(*) = 1 from public.book_metadata where user_id = :B and locked_at is not null)
  and (select count(*) = 1 from public.book_description_versions where user_id = :B));
select pg_temp.expect('a user can still be deleted, with a locked book', format('delete from auth.users where id = %L', :B), 'OK 1');
select pg_temp.chk('…and takes the book, the 10 and the version with them', (select count(*) = 0 from public.books where user_id = :B)
  and (select count(*) = 0 from public.book_metadata where user_id = :B) and (select count(*) = 0 from public.book_description_versions where user_id = :B));
select pg_temp.chk('…and nothing of A', (select count(*) = 3 from public.book_metadata where user_id = :A), (select count(*)::text from public.book_metadata where user_id = :A));
