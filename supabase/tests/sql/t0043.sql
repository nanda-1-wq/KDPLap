-- 0043 (v3 stage 3, Part 1): book_aplus, book_aplus_history, aplus_json, the picture source 'book' and
-- the cap of 600 pictures per user. Plan: docs/reviews/2026-12-17-v3-stage3-plan.md, section 2.
-- Sections 9 and 10 use two real sessions at once (dblink, this throwaway database only).
-- Run: supabase/tests/sql/run.sh t0043.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''
\set NOBOOK '''b0000000-0000-4000-8000-0000000000ff'''
\set PIC1 '''ac000000-0000-4000-8000-000000000001'''
\set PIC2 '''ac000000-0000-4000-8000-000000000002'''
\set PIC3 '''ac000000-0000-4000-8000-000000000003'''
\set PIC4 '''ac000000-0000-4000-8000-000000000004'''
\set PICB '''bc000000-0000-4000-8000-000000000001'''

-- ── 1. The schema ──
select pg_temp.chk('table public.' || t || ' exists, with RLS on', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || t)), false))
  from unnest(array['book_aplus', 'book_aplus_history']) t;
create temp table fns (sig text, who text);
insert into fns values
  ('aplus_picture_ok(jsonb)', 'user'), ('aplus_modules_ok(jsonb)', 'user'), ('aplus_marks_ok(jsonb)', 'user'), ('aplus_stamp(jsonb,jsonb)', 'user'),
  ('book_aplus_history_spent(uuid,timestamp with time zone,uuid)', 'user'), ('aplus_json(uuid)', 'user'),
  ('book_aplus_guard()', 'trigger'), ('book_aplus_touch_book()', 'trigger'), ('book_aplus_history_guard()', 'trigger'),
  ('book_aplus_history_trim()', 'trigger'), ('cover_assets_cap()', 'trigger');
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
select pg_temp.chk('grants on ' || t || ': anon and public nothing; authenticated ' || want,
  coalesce((select string_agg(lower(a.privilege_type), ', ' order by a.privilege_type) from pg_class c, aclexplode(c.relacl) a
             where c.oid = to_regclass('public.' || t) and a.grantee = 'authenticated'::regrole) = want
       and not exists (select 1 from pg_class c, aclexplode(c.relacl) a where c.oid = to_regclass('public.' || t) and a.grantee in (0, 'anon'::regrole)), false))
  from (values ('book_aplus', 'insert, select, update'), ('book_aplus_history', 'delete, insert, select')) v(t, want);
select pg_temp.chk('aplus_json takes one argument, the book id', coalesce((select pronargs = 1 and proargtypes[0] = 'uuid'::regtype from pg_proc where oid = to_regprocedure('public.aplus_json(uuid)')), false));
select pg_temp.chk('cover_assets_cap is a trigger function, so the 600 is no input', coalesce((select prorettype = 'trigger'::regtype and pronargs = 0 from pg_proc where oid = to_regprocedure('public.cover_assets_cap()')), false));

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.');
insert into public.books (id, user_id, pen_name_id, title, subtitle) values
  (:K1, :A, :P1, 'Chair Yoga for Seniors', 'Gentle moves'), (:K2, :A, null, 'Second Book', null), (:K3, :A, :P1, 'Finished Book', null), (:KB, :B, null, 'B Book', null);
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;

-- One valid picture, module, layer and mark; the second argument replaces or adds keys.
create function pg_temp.pic(i text, more jsonb default '{}') returns jsonb language sql immutable as $$
  select '{"bg": "#1F3A5F", "layers": [], "made": null, "own": null, "alt": "", "prompt": ""}'::jsonb || jsonb_build_object('id', i) || more $$;
create function pg_temp.mod(i text, more jsonb default '{}') returns jsonb language sql immutable as $$
  select '{"type": "image_header", "role": null, "text": {"heading": "", "body": ""}}'::jsonb
         || jsonb_build_object('id', i, 'pics', jsonb_build_array(pg_temp.pic(i || '-p'))) || more $$;
create function pg_temp.lay(n int, more jsonb default '{}') returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg('{"type": "text", "text": "Words"}'::jsonb || jsonb_build_object('id', i) || more order by i), '[]') from generate_series(1, n) i $$;
create function pg_temp.mods(n int) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(pg_temp.mod('m' || i) order by i), '[]') from generate_series(1, n) i $$;
-- One module with one picture that has these keys.
create function pg_temp.one(more jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('p1', more))))) $$;
-- A page whose text form has exactly n bytes.
create function pg_temp.sized(n int) returns jsonb language sql immutable as $$
  select pg_temp.one(jsonb_build_object('layers', pg_temp.lay(1, jsonb_build_object('pad', repeat('a',
           n - octet_length(pg_temp.one(jsonb_build_object('layers', pg_temp.lay(1, '{"pad": ""}')))::text)))))) $$;
create function pg_temp.mark(r text, m text default 'm1', h text default 'a1b2c3') returns jsonb language sql immutable as $$
  select jsonb_build_object('rule', r, 'module', m, 'hash', h) $$;
create function pg_temp.marks(n int) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(pg_temp.mark('price', 'm1', 'h' || i) order by i), '[]') from generate_series(1, n) i $$;
-- Reads and changes that do not depend on the role, and the saves as the app writes them.
create function pg_temp.page(b uuid) returns public.book_aplus language sql stable security definer as $$ select * from public.book_aplus where book_id = b $$;
create function pg_temp.save(b uuid, m jsonb) returns text language sql as $$ select pg_temp.err(format('update public.book_aplus set modules = %L where book_id = %L', m, b)) $$;
create function pg_temp.saverev(b uuid, m jsonb, r int) returns text language sql as $$ select pg_temp.err(format('update public.book_aplus set modules = %L where book_id = %L and rev = %s', m, b, r)) $$;
create function pg_temp.snap(b uuid, r text, m jsonb default '[]') returns text language sql as $$
  select pg_temp.err(format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, %L, %L)', b, r, m)) $$;
create function pg_temp.book(b uuid) returns public.books language sql stable security definer as $$ select * from public.books where id = b $$;
create function pg_temp.old_book(b uuid) returns void language plpgsql security definer as $$
begin
  alter table public.books disable trigger user;
  update public.books set updated_at = '2026-01-01 00:00+00' where id = b;
  alter table public.books enable trigger user;
end $$;
-- A picture row as the browser sends it (as the caller).
create function pg_temp.asset(i uuid, u uuid, src text default 'upload', b uuid default null) returns text language sql as $$
  select pg_temp.err(case src
    when 'unsplash' then format($q$insert into public.cover_assets (id, source, mime, width, height, remote, credit, name) values (%L, 'unsplash', 'image/jpeg', 10, 10,
      '{"url": "https://images.unsplash.com/photo-1"}', '{"id": "x", "author": "Ann", "authorUrl": "https://unsplash.com/@ann", "pageUrl": "https://unsplash.com/photos/x"}', 'Desk')$q$, i)
    else format($q$insert into public.cover_assets (id, user_id, source, mime, path, width, height, bytes, rights_at, credit, origin_book_id) values (%L, %L, %L, 'image/png', %L, 970, 600, 1000, %L, %L, %L)$q$,
      i, u, src, u || '/assets/' || i || '.png', case when src in ('upload', 'pdf') then now() end,
      case when src = 'pixabay' then '{"id": 1, "author": "Ann", "authorUrl": "https://pixabay.com/users/ann-1/", "pageUrl": "https://pixabay.com/photos/x-1/"}' end, b) end) $$;
create function pg_temp.count_of(u uuid) returns int language sql stable security definer as $$ select count(*)::int from public.cover_assets where user_id = u $$;
grant execute on all functions in schema pg_temp to public;

-- ── 2. The shape of the modules ──
create temp table shapes (name text, j jsonb, ok boolean);
insert into shapes values
  ('no module', '[]', true), ('1 module', pg_temp.mods(1), true), ('5 modules', pg_temp.mods(5), true), ('6 modules', pg_temp.mods(6), false),
  ('null', null, false), ('JSON null', 'null', false), ('an object', '{}', false), ('a string', '"x"', false), ('a number in the list', '[1]', false), ('a null in the list', '[null]', false),
  ('a module without a type', jsonb_build_array(pg_temp.mod('m1') - 'type'), false), ('a module without pics', jsonb_build_array(pg_temp.mod('m1') - 'pics'), false),
  ('a module without a role key', jsonb_build_array(pg_temp.mod('m1') - 'role'), false),
  ('another module type', jsonb_build_array(pg_temp.mod('m1', '{"type": "comparison_chart"}')), false), ('a number for the type', jsonb_build_array(pg_temp.mod('m1', '{"type": 1}')), false),
  ('another role', jsonb_build_array(pg_temp.mod('m1', '{"role": "author"}')), false), ('a group on a module', jsonb_build_array(pg_temp.mod('m1', '{"group": 1}')), false),
  ('a module id of 64', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('id', repeat('a', 64)))), true), ('a module id of 65', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('id', repeat('a', 65)))), false),
  ('an empty module id', jsonb_build_array(pg_temp.mod('m1', '{"id": ""}')), false), ('a number for a module id', jsonb_build_array(pg_temp.mod('m1', '{"id": 1}')), false), ('HTML in a module id', jsonb_build_array(pg_temp.mod('m1', '{"id": "<b>"}')), false),
  ('two modules with one id', jsonb_build_array(pg_temp.mod('m1'), pg_temp.mod('m1', jsonb_build_object('pics', '[]'::jsonb))), false),
  ('two pictures with one id, in two modules', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('p')))), pg_temp.mod('m2', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('p'))))), false),
  ('a heading of 500', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('text', jsonb_build_object('heading', repeat('h', 500), 'body', '')))), true),
  ('a heading of 501', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('text', jsonb_build_object('heading', repeat('h', 501), 'body', '')))), false),
  ('a body of 10,000', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('text', jsonb_build_object('heading', '', 'body', repeat('b', 10000))))), true),
  ('a body of 10,001', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('text', jsonb_build_object('heading', '', 'body', repeat('b', 10001))))), false),
  ('text as a string', jsonb_build_array(pg_temp.mod('m1', '{"text": "x"}')), false), ('text without a body', jsonb_build_array(pg_temp.mod('m1', '{"text": {"heading": ""}}')), false),
  ('text with one more key', jsonb_build_array(pg_temp.mod('m1', '{"text": {"heading": "", "body": "", "x": 1}}')), false), ('a number for the heading', jsonb_build_array(pg_temp.mod('m1', '{"text": {"heading": 1, "body": ""}}')), false),
  ('no picture', jsonb_build_array(pg_temp.mod('m1', '{"pics": []}')), true), ('pics as an object', jsonb_build_array(pg_temp.mod('m1', '{"pics": {}}')), false), ('a null picture', jsonb_build_array(pg_temp.mod('m1', '{"pics": [null]}')), false),
  ('3 pictures', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('a'), pg_temp.pic('b'), pg_temp.pic('c'))))), true),
  ('4 pictures', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('a'), pg_temp.pic('b'), pg_temp.pic('c'), pg_temp.pic('d'))))), false),
  ('a group on a picture', pg_temp.one('{"group": []}'), false), ('a picture without alt', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('p') - 'alt')))), false),
  ('a picture id with a space', pg_temp.one('{"id": "a b"}'), false), ('bg in lowercase', pg_temp.one('{"bg": "#1f3a5f"}'), false), ('bg as CSS', pg_temp.one('{"bg": "url(https://x.y)"}'), false), ('bg null', pg_temp.one('{"bg": null}'), false),
  ('alt of 500 (over the KDP limit is kept)', pg_temp.one(jsonb_build_object('alt', repeat('a', 500))), true), ('alt of 501', pg_temp.one(jsonb_build_object('alt', repeat('a', 501))), false), ('alt null', pg_temp.one('{"alt": null}'), false),
  ('a prompt of 1,000', pg_temp.one(jsonb_build_object('prompt', repeat('p', 1000))), true), ('a prompt of 1,001', pg_temp.one(jsonb_build_object('prompt', repeat('p', 1001))), false),
  ('60 layers', pg_temp.one(jsonb_build_object('layers', pg_temp.lay(60))), true), ('61 layers', pg_temp.one(jsonb_build_object('layers', pg_temp.lay(61))), false),
  ('60 layers in each of 3 pictures', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('a', jsonb_build_object('layers', pg_temp.lay(60))),
    pg_temp.pic('b', jsonb_build_object('layers', pg_temp.lay(60))), pg_temp.pic('c', jsonb_build_object('layers', pg_temp.lay(60))))))), true),
  ('a layer text of 2,000', pg_temp.one(jsonb_build_object('layers', pg_temp.lay(1, jsonb_build_object('text', repeat('t', 2000))))), true),
  ('a layer text of 2,001', pg_temp.one(jsonb_build_object('layers', pg_temp.lay(1, jsonb_build_object('text', repeat('t', 2001))))), false),
  ('the 3 layer types of 09', pg_temp.one('{"layers": [{"id": 1, "type": "text", "text": "x"}, {"id": 2, "type": "image", "asset": null}, {"id": "i", "type": "shape", "kind": "icon"}]}'), true),
  ('a layer of type group', pg_temp.one('{"layers": [{"id": 1, "type": "group"}]}'), false), ('a layer of type icon', pg_temp.one('{"layers": [{"id": 1, "type": "icon"}]}'), false), ('a layer of type cover', pg_temp.one('{"layers": [{"id": 1, "type": "cover"}]}'), false),
  ('a layer without an id', pg_temp.one('{"layers": [{"type": "text"}]}'), false), ('a layer as text', pg_temp.one('{"layers": ["text"]}'), false), ('layers as an object', pg_temp.one('{"layers": {}}'), false), ('layers null', pg_temp.one('{"layers": null}'), false),
  ('a group field on a layer', pg_temp.one('{"layers": [{"id": 1, "type": "text", "text": "x", "group": "g1"}]}'), false), ('a groupId field on a layer', pg_temp.one('{"layers": [{"id": 1, "type": "text", "groupId": null}]}'), false),
  ('a GROUP field on a layer', pg_temp.one('{"layers": [{"id": 1, "type": "text", "GROUP": 1}]}'), false), ('layers inside a layer', pg_temp.one('{"layers": [{"id": 1, "type": "shape", "layers": []}]}'), false),
  ('a cover marker', pg_temp.one('{"layers": [{"id": 1, "type": "image", "asset": null, "part": "cover", "look": "flat"}]}'), true), ('a marker for another part', pg_temp.one('{"layers": [{"id": 1, "type": "image", "part": "page", "look": "flat"}]}'), false),
  ('a marker on a text layer', pg_temp.one('{"layers": [{"id": 1, "type": "text", "part": "cover", "look": "flat"}]}'), false), ('a marker without a look', pg_temp.one('{"layers": [{"id": 1, "type": "image", "part": "cover"}]}'), false),
  ('a marker with code for a look', pg_temp.one('{"layers": [{"id": 1, "type": "image", "part": "cover", "look": "<svg>"}]}'), false),
  ('made from a template', pg_temp.one('{"made": {"template": "promise-1", "key": "9f86d081"}}'), true), ('made without a key', pg_temp.one('{"made": {"template": "promise-1"}}'), false), ('made with one more key', pg_temp.one('{"made": {"template": "a", "key": "b", "x": 1}}'), false),
  ('made as a string', pg_temp.one('{"made": "promise"}'), false), ('a made key of 65', pg_temp.one(jsonb_build_object('made', jsonb_build_object('template', 'a', 'key', repeat('k', 65)))), false), ('HTML for a template', pg_temp.one('{"made": {"template": "<b>", "key": "b"}}'), false),
  ('an own picture without the tick', pg_temp.one(jsonb_build_object('own', jsonb_build_object('asset', :PIC1, 'no_words_at', null))), true),
  ('an own picture with the tick', pg_temp.one(jsonb_build_object('own', jsonb_build_object('asset', :PIC1, 'no_words_at', '2026-12-17T10:00:00Z'))), true),
  ('a tick that is true, not a time', pg_temp.one(jsonb_build_object('own', jsonb_build_object('asset', :PIC1, 'no_words_at', true))), false), ('a tick of 41 characters', pg_temp.one(jsonb_build_object('own', jsonb_build_object('asset', :PIC1, 'no_words_at', repeat('1', 41)))), false),
  ('an own picture without an id', pg_temp.one('{"own": {"no_words_at": null}}'), false), ('a path for an own picture', pg_temp.one('{"own": {"asset": "../b/assets/x.png", "no_words_at": null}}'), false), ('own with one more key', pg_temp.one(jsonb_build_object('own', jsonb_build_object('asset', :PIC1, 'no_words_at', null, 'url', 'x'))), false),
  ('512 KB exactly', pg_temp.sized(524288), true), ('512 KB and one byte', pg_temp.sized(524289), false),
  ('bytes are counted, not characters', pg_temp.one(jsonb_build_object('layers', pg_temp.lay(1, jsonb_build_object('pad', repeat('é', 262144))))), false);
-- since 0044 an overlay says its look (t0044.sql)
insert into shapes select 'module type ' || t, jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('type', t) || case t when 'image_overlay' then '{"look": "dark"}' else '{}' end::jsonb)), true from unnest(array['image_header', 'single_left', 'single_right', 'three_images', 'image_overlay', 'standard_text']) t
  union all select 'role ' || r, jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('role', r))), true from unnest(array['promise', 'method', 'benefits', 'inside', 'change']) r;
select pg_temp.chk('the 512 KB sample is exact', octet_length(pg_temp.sized(524288)::text) = 524288, octet_length(pg_temp.sized(524288)::text)::text);
select pg_temp.chk('modules: ' || name || ' → ' || case when ok then 'ok' else 'refused' end, public.aplus_modules_ok(j) is not distinct from ok, public.aplus_modules_ok(j)::text) from shapes;

-- ── 3. The marks ──
create temp table mshapes (name text, j jsonb, ok boolean);
insert into mshapes values
  ('none', '[]', true), ('100', pg_temp.marks(100), true), ('101', pg_temp.marks(101), false), ('null', null, false), ('an object', '{}', false), ('a string in the list', '["price"]', false), ('a null in the list', '[null]', false),
  ('an amber note (Mark as OK is for red rules only)', jsonb_build_array(pg_temp.mark('small_text')), false), ('a rule that must be fixed: no alt text', jsonb_build_array(pg_temp.mark('alt_missing')), false),
  ('a rule that must be fixed: picture missing', jsonb_build_array(pg_temp.mark('picture_missing')), false), ('no rule', jsonb_build_array(pg_temp.mark('price') - 'rule'), false),
  ('no hash', jsonb_build_array(pg_temp.mark('price') - 'hash'), false), ('one more key', jsonb_build_array(pg_temp.mark('price') || '{"note": "x"}'), false), ('a hash of 64', jsonb_build_array(pg_temp.mark('price', 'm1', repeat('a', 64))), true),
  ('a hash of 65', jsonb_build_array(pg_temp.mark('price', 'm1', repeat('a', 65))), false), ('HTML in the hash', jsonb_build_array(pg_temp.mark('price', 'm1', '<b>')), false), ('a number for the module', jsonb_build_array(pg_temp.mark('price') || '{"module": 1}'), false),
  ('the same mark twice', jsonb_build_array(pg_temp.mark('price'), pg_temp.mark('price')), false), ('the same text, another rule', jsonb_build_array(pg_temp.mark('price'), pg_temp.mark('buy')), true);
insert into mshapes select 'red rule ' || r, jsonb_build_array(pg_temp.mark(r)), true from unnest(array['price', 'buy', 'reviews', 'quotes', 'contact', 'boast', 'health', 'other_book', 'caps', 'time']) r;
select pg_temp.chk('marks: ' || name || ' → ' || case when ok then 'ok' else 'refused' end, public.aplus_marks_ok(j) is not distinct from ok, public.aplus_marks_ok(j)::text) from mshapes;

grant select on shapes, mshapes to public;

-- ── 4. The row: the first open, rev, what stays fixed ──
:ASA
select pg_temp.expect('A opens the page: the row is made from the book id alone', format('insert into public.book_aplus (book_id) values (%L), (%L)', :K1, :K2), 'OK 2');
select pg_temp.chk('the defaults: no module, no mark, rev 1, A''s', (select modules = '[]' and marks = '[]' and rev = 1 and user_id = :A from pg_temp.page(:K1)));
select pg_temp.expect('a second row for the same book is refused (two tabs open first)', format('insert into public.book_aplus (book_id) values (%L)', :K1), '23505%');
select pg_temp.expect('a new row cannot start at another rev', format('insert into public.book_aplus (book_id, rev, created_at) values (%L, 50, ''2020-01-01'')', :K3), 'OK 1');
select pg_temp.chk('…it is 1, on the server clock', (select rev = 1 and created_at > now() - interval '1 minute' from pg_temp.page(:K3)), pg_temp.page(:K3)::text);
select pg_temp.chk('a save with the rev it read', pg_temp.saverev(:K1, pg_temp.mods(5), 1) = 'OK 1');
select pg_temp.chk('…rev is 2, the 5 modules are there in order', (select rev = 2 and modules = pg_temp.mods(5) and modules #>> '{4,id}' = 'm5' from pg_temp.page(:K1)), (pg_temp.page(:K1)).rev::text);
select pg_temp.chk('a save with the old rev changes 0 rows (another tab saved first)', pg_temp.saverev(:K1, '[]', 1) = 'OK 0');
select pg_temp.expect('a rev jump', format('update public.book_aplus set rev = 99 where book_id = %L', :K1), 'OK 1');
select pg_temp.chk('…goes up by exactly 1: rev is 3', (select rev = 3 from pg_temp.page(:K1)), (pg_temp.page(:K1)).rev::text);
select pg_temp.expect('a rev back to 1', format('update public.book_aplus set rev = 1, modules = modules where book_id = %L', :K1), 'OK 1');
select pg_temp.chk('…goes up by exactly 1: rev is 4', (select rev = 4 from pg_temp.page(:K1)), (pg_temp.page(:K1)).rev::text);
select pg_temp.expect('an upsert', format('insert into public.book_aplus (book_id, modules, rev) values (%L, %L, 70) on conflict (book_id) do update set modules = excluded.modules, rev = excluded.rev', :K1, pg_temp.mods(5)), 'OK 1');
select pg_temp.chk('…goes up by exactly 1: rev is 5', (select rev = 5 from pg_temp.page(:K1)), (pg_temp.page(:K1)).rev::text);
select pg_temp.expect('created_at does not move', format('update public.book_aplus set created_at = ''2020-01-01'' where book_id = %L', :K1), 'OK 1');
select pg_temp.chk('…and updated_at is the server clock', (select created_at > now() - interval '1 minute' and updated_at >= created_at from pg_temp.page(:K1)));
select pg_temp.expect('the row cannot move to another book', format('update public.book_aplus set book_id = %L where book_id = %L', :KB, :K1), 'P0001 aplus_fixed%');
select pg_temp.expect('the row cannot move to another user', format('update public.book_aplus set user_id = %L where book_id = %L', :B, :K1), 'P0001 aplus_fixed%');
select pg_temp.expect('A cannot open a page on B''s book', format('insert into public.book_aplus (book_id) values (%L)', :KB), '42501%');
select pg_temp.expect('A cannot open a page on a book that does not exist: the same answer', format('insert into public.book_aplus (book_id) values (%L)', :NOBOOK), '42501%');
select pg_temp.expect('A cannot write a row as B', format('insert into public.book_aplus (book_id, user_id) values (%L, %L)', :KB, :B), '42501%');
select pg_temp.expect('A cannot delete the row', format('delete from public.book_aplus where book_id = %L', :K1), '42501%');
select pg_temp.expect('A cannot empty the table', 'truncate public.book_aplus', '42501%');
select pg_temp.chk('the table refuses: ' || n, pg_temp.save(:K1, j) like '23514%book_aplus_modules_check%', pg_temp.save(:K1, j)) from (select name, j from shapes where not ok and j is not null) s(n, j);
select pg_temp.expect('the table refuses modules null', format('update public.book_aplus set modules = null where book_id = %L', :K1), '23502%');
select pg_temp.expect('the table takes 100 marks', format('update public.book_aplus set marks = %L where book_id = %L', pg_temp.marks(100), :K1), 'OK 1');
select pg_temp.expect('the table refuses 101 marks', format('update public.book_aplus set marks = %L where book_id = %L', pg_temp.marks(101), :K1), '23514%book_aplus_marks_check%');
select pg_temp.chk('a refused save changes nothing', (select modules = pg_temp.mods(5) and jsonb_array_length(marks) = 100 from pg_temp.page(:K1)));
:OWNER
-- The service role goes past RLS: the guard checks the owner.
select pg_temp.expect('a row with another owner than the book''s is refused for every role', format('insert into public.book_aplus (book_id, user_id) values (%L, %L)', :KB, :A), 'P0001 aplus_owner%');
select pg_temp.expect('…also a snapshot', format('insert into public.book_aplus_history (book_id, user_id, reason, modules) values (%L, %L, ''visit'', ''[]'')', :KB, :A), 'P0001 aplus_owner%');

-- ── 5. The "no words" tick: the server clock ──
create function pg_temp.ticked(a text, at text, p text default 'p1') returns jsonb language sql immutable as $$
  select pg_temp.one(jsonb_build_object('id', p, 'own', jsonb_build_object('asset', a, 'no_words_at', at))) $$;
create function pg_temp.tick(b uuid) returns text language sql stable as $$ select modules #>> '{0,pics,0,own,no_words_at}' from pg_temp.page(b) $$;
create function pg_temp.fresh(t text) returns boolean language sql stable as $$ select coalesce(t::timestamptz between clock_timestamp() - interval '1 minute' and clock_timestamp(), false) $$;
grant execute on all functions in schema pg_temp to public;
:ASA
select pg_temp.chk('a tick with a time from the browser', pg_temp.save(:K2, pg_temp.ticked(:PIC1, '1999-01-01T00:00:00Z')) = 'OK 1');
select pg_temp.chk('…is kept with the server''s time', pg_temp.fresh(pg_temp.tick(:K2)), pg_temp.tick(:K2));
select pg_temp.tick(:K2) as t1 \gset
select pg_sleep(0.01) \g /dev/null
select pg_temp.chk('the next save sends the time back', pg_temp.save(:K2, pg_temp.ticked(:PIC1, :'t1')) = 'OK 1');
select pg_temp.chk('…and the time stays', pg_temp.tick(:K2) = :'t1', pg_temp.tick(:K2));
select pg_temp.chk('a later save with a forged time', pg_temp.save(:K2, pg_temp.ticked(:PIC1, '2000-01-01T00:00:00Z')) = 'OK 1');
select pg_temp.chk('…also keeps the first time', pg_temp.tick(:K2) = :'t1', pg_temp.tick(:K2));
select pg_temp.chk('the same picture in another place of the list', pg_temp.save(:K2, jsonb_build_array(pg_temp.mod('m0'), pg_temp.ticked(:PIC1, :'t1') -> 0)) = 'OK 1');
select pg_temp.chk('…keeps its time', (select modules #>> '{1,pics,0,own,no_words_at}' = :'t1' from pg_temp.page(:K2)));
select pg_temp.chk('another picture in the same place', pg_temp.save(:K2, pg_temp.ticked(:PIC2, :'t1')) = 'OK 1');
select pg_temp.chk('…gets a new time: a tick belongs to one picture', pg_temp.tick(:K2) <> :'t1' and pg_temp.fresh(pg_temp.tick(:K2)), pg_temp.tick(:K2));
select pg_temp.chk('the tick taken off', pg_temp.save(:K2, pg_temp.ticked(:PIC2, null)) = 'OK 1');
select pg_temp.chk('…is null', pg_temp.tick(:K2) is null);
select pg_temp.chk('a tick that is no time at all', pg_temp.save(:K2, pg_temp.ticked(:PIC2, 'yes')) = 'OK 1');
select pg_temp.chk('…is the server''s time too', pg_temp.fresh(pg_temp.tick(:K2)), pg_temp.tick(:K2));
select pg_temp.chk('a snapshot with a forged tick', pg_temp.snap(:K2, 'conflict', pg_temp.ticked(:PIC3, '1999-01-01T00:00:00Z')) = 'OK 1');
select pg_temp.chk('…gets the server''s time', (select bool_and(pg_temp.fresh(modules #>> '{0,pics,0,own,no_words_at}')) from public.book_aplus_history where book_id = :K2));
select pg_temp.chk('a snapshot of the page as it is', pg_temp.snap(:K2, 'visit', (pg_temp.page(:K2)).modules) = 'OK 1');
select pg_temp.chk('…is byte-equal to the page', (select modules::text = (pg_temp.page(:K2)).modules::text from public.book_aplus_history where book_id = :K2 and reason = 'visit'));
select pg_temp.chk('a page with other alphabets and signs', pg_temp.save(:K2, pg_temp.one('{"layers": [{"id": 1, "type": "text", "text": "é 中 \" <b>"}], "alt": "Alt é"}')) = 'OK 1');
select pg_temp.chk('…is kept as it was sent', (pg_temp.page(:K2)).modules = pg_temp.one('{"layers": [{"id": 1, "type": "text", "text": "é 中 \" <b>"}], "alt": "Alt é"}'));

-- ── 6. The history: 10 snapshots, 6 reasons, never overwritten ──
select pg_temp.chk('reason ' || r, pg_temp.snap(:K1, r, pg_temp.one(jsonb_build_object('alt', r))) = 'OK 1') from unnest(array['visit', 'draft', 'remake', 'remove', 'conflict', 'restore']) r;
select pg_temp.chk('all 6 are there', (select count(*) = 6 and count(distinct reason) = 6 from public.book_aplus_history where book_id = :K1));
select pg_temp.expect('reason ' || r || ' is refused', format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, %L, ''[]'')', :K1, r), '23514%book_aplus_history_reason_check%') from unnest(array['layout', 'export', '', 'Visit']) r;
select pg_temp.chk('a snapshot refuses a wrong page: ' || n, pg_temp.snap(:K1, 'visit', j) like '23514%book_aplus_history_modules_check%', pg_temp.snap(:K1, 'visit', j)) from (select name, j from shapes where name in ('6 modules', '61 layers', 'a group field on a layer', '512 KB and one byte', 'an object')) s(n, j);
select pg_temp.chk('a snapshot of 512 KB is kept', pg_temp.snap(:K1, 'draft', pg_temp.sized(524288)) = 'OK 1');
select pg_temp.expect('A can change no snapshot', format('update public.book_aplus_history set reason = ''visit'' where book_id = %L', :K1), '42501%');
select pg_temp.expect('A can remove no snapshot that is kept', format('delete from public.book_aplus_history where book_id = %L', :K1), 'OK 0');
select pg_temp.expect('6 more at once', format('insert into public.book_aplus_history (book_id, reason, modules) select %L, ''remake'', %L::jsonb from generate_series(1, 6)', :K1, '[]'), 'OK 6');
select pg_temp.chk('10 are kept, the newest: the first 3 are gone', (select count(*) = 10 and count(*) filter (where reason in ('visit', 'draft') and modules #>> '{0,pics,0,alt}' in ('visit', 'draft')) = 0
  and count(*) filter (where reason = 'remake') = 6 and count(*) filter (where reason in ('remove', 'conflict', 'restore')) = 3 from public.book_aplus_history where book_id = :K1), (select string_agg(reason, ',' order by created_at) from public.book_aplus_history where book_id = :K1));
select pg_temp.chk('another book keeps its own', (select count(*) = 2 from public.book_aplus_history where book_id = :K2));
select pg_temp.expect('a snapshot with a date in the past', format('insert into public.book_aplus_history (book_id, reason, modules, created_at) values (%L, ''restore'', %L, ''2020-01-01'')', :K1, pg_temp.mods(2)), 'OK 1');
select pg_temp.chk('…is the newest, on the server clock', (select reason = 'restore' and modules = pg_temp.mods(2) and created_at > now() - interval '1 minute' from public.book_aplus_history where book_id = :K1 order by created_at desc, id desc limit 1));
select pg_temp.chk('…and still 10', (select count(*) = 10 from public.book_aplus_history where book_id = :K1));
select pg_temp.expect('A cannot add a snapshot of B''s book', format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, ''visit'', ''[]'')', :KB), '42501%');
select pg_temp.expect('A cannot add a snapshot as B', format('insert into public.book_aplus_history (book_id, user_id, reason, modules) values (%L, %L, ''visit'', ''[]'')', :K1, :B), 'P0001 aplus_owner%');
select pg_temp.chk('a save or a snapshot never changes the other', (select modules = pg_temp.mods(5) from pg_temp.page(:K1)));

-- ── 7. The book: moved to the top, never reopened, no lock of 10 ──
select pg_temp.old_book(:K1) \g /dev/null
select pg_temp.expect('a snapshot is not an edit', format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, ''visit'', ''[]'')', :K1), 'OK 1');
select pg_temp.chk('…the book does not move', (pg_temp.book(:K1)).updated_at = '2026-01-01 00:00+00');
select pg_temp.chk('an edit in A+', pg_temp.save(:K1, pg_temp.mods(4)) = 'OK 1');
select pg_temp.chk('…moves the book to the top of Books', (pg_temp.book(:K1)).updated_at > now() - interval '1 minute');
select pg_temp.old_book(:K1) \g /dev/null
select pg_temp.expect('Mark as OK', format('update public.book_aplus set marks = %L where book_id = %L', pg_temp.marks(1), :K1), 'OK 1');
select pg_temp.chk('…too', (pg_temp.book(:K1)).updated_at > now() - interval '1 minute');
:OWNER
delete from public.book_aplus where book_id = :K3;
insert into public.chapters (id, user_id, book_id, position, kind, title) values ('c0000000-0000-4000-8000-000000000003', :A, :K3, 1, 'chapter', 'One');
insert into public.sections (id, user_id, chapter_id, position, title, status) values ('d0000000-0000-4000-8000-000000000003', :A, 'c0000000-0000-4000-8000-000000000003', 1, 'Start', 'final');
insert into public.section_versions (id, user_id, section_id, version_no, content, source) values ('f0000000-0000-4000-8000-000000000003', :A, 'd0000000-0000-4000-8000-000000000003', 1, 'Some text.', 'manual');
update public.sections set current_version_id = 'f0000000-0000-4000-8000-000000000003' where id = 'd0000000-0000-4000-8000-000000000003';
select set_config('kdp.outline_approve', 'on', false) \g /dev/null
update public.books set outline_approved_at = now() where id = :K3;
select set_config('kdp.outline_approve', '', false) \g /dev/null
:ASA
insert into public.book_metadata (book_id, description, categories, explicit, rights, ai_used, isbn_choice) values (:K3, '<p>Good text.</p>', array['Books › Health'], false, 'own', 'no', 'kdp');
select pg_temp.chk('setup: 10 of book 3 is finished and locked', public.finish_metadata(:K3) ->> 'locked_at' is not null);
select pg_temp.expect('setup: book 3 is completed', format('select public.complete_book(%L)', :K3), 'OK 1');
select (pg_temp.book(:K3)).completed_at as done_at \gset
select pg_temp.old_book(:K3) \g /dev/null
select pg_temp.expect('a finished book: the first open of A+', format('insert into public.book_aplus (book_id) values (%L)', :K3), 'OK 1');
select pg_temp.chk('…is not an edit: the book does not move', (pg_temp.book(:K3)).updated_at = '2026-01-01 00:00+00');
select pg_temp.chk('a finished book with 10 locked: A+ saves', pg_temp.save(:K3, pg_temp.mods(3)) = 'OK 1');
select pg_temp.chk('…marks save', pg_temp.err(format('update public.book_aplus set marks = %L where book_id = %L', pg_temp.marks(2), :K3)) = 'OK 1');
select pg_temp.chk('…snapshots save', pg_temp.snap(:K3, 'restore', pg_temp.mods(3)) = 'OK 1');
select pg_temp.chk('…and the book stays completed, with the same date, its outline approved and 10 locked', (select status = 'completed' and completed_at = :'done_at' and outline_approved_at is not null from pg_temp.book(:K3))
  and (select locked_at is not null and not needs_review from public.book_metadata where book_id = :K3), (pg_temp.book(:K3)).status);
select pg_temp.chk('…and goes to the top of Books', (pg_temp.book(:K3)).updated_at > now() - interval '1 minute');

-- ── 8. Pictures: the source 'book', aplus_json ──
select pg_temp.chk('a page picture: source book, a copy in the bucket, no rights tick, no credit', pg_temp.asset(:PIC1, :A, 'book', :K1) = 'OK 1', pg_temp.asset(gen_random_uuid(), :A, 'book', :K1));
select pg_temp.chk('…with a date and a name', (select created_at is not null and name = 'Picture' and rights_at is null and credit is null from public.cover_assets where id = :PIC1));
select pg_temp.expect('a page picture without a file is refused', format($q$insert into public.cover_assets (id, source, mime, width, height, bytes) values (%L, 'book', 'image/png', 970, 600, 1000)$q$, :PIC2), '23514%path%');
select pg_temp.expect('a page picture in another user''s folder is refused', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes) values (%L, 'book', 'image/png', %L, 970, 600, 1000)$q$, :PIC2, :B || '/assets/' || :PIC2 || '.png'), '23514%path%');
select pg_temp.expect('a page picture with a link is refused', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes, remote) values (%L, 'book', 'image/png', %L, 970, 600, 1000, '{"url": "https://images.unsplash.com/x"}')$q$, :PIC2, :A || '/assets/' || :PIC2 || '.png'), '23514%remote%');
select pg_temp.expect('a page picture of B''s book is refused', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes, origin_book_id) values (%L, 'book', 'image/png', %L, 970, 600, 1000, %L)$q$, :PIC2, :A || '/assets/' || :PIC2 || '.png', :KB), '42501%');
select pg_temp.expect('another source is still refused', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes) values (%L, 'ai', 'image/png', %L, 970, 600, 1000)$q$, :PIC2, :A || '/assets/' || :PIC2 || '.png'), '23514%source%');
select pg_temp.expect('an upload still needs the rights tick', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes) values (%L, 'upload', 'image/png', %L, 970, 600, 1000)$q$, :PIC2, :A || '/assets/' || :PIC2 || '.png'), '23514%rights%');
select pg_temp.chk('source ' || s || ' still works', pg_temp.asset(i, :A, s) = 'OK 1') from (values (:PIC2::uuid, 'upload'), (:PIC3::uuid, 'pixabay'), (:PIC4::uuid, 'unsplash'), ('ac000000-0000-4000-8000-000000000005', 'pdf')) v(i, s);
:ASB
select pg_temp.chk('setup: B has a picture', pg_temp.asset(:PICB, :B) = 'OK 1');
:OWNER
delete from public.cover_assets where user_id = :A and id not in (:PIC1, :PIC2, :PIC3, :PIC4, 'ac000000-0000-4000-8000-000000000005');
insert into public.chapters (id, user_id, book_id, position, kind, title, objective) values ('c0000000-0000-4000-8000-000000000012', :A, :K1, 2, 'chapter', 'Two', 'Secret note'), ('c0000000-0000-4000-8000-000000000011', :A, :K1, 1, 'chapter', 'One', null);
insert into public.positioning (book_id, user_id, one_sentence, reader_promise, approach, selling_points) values (:K1, :A, 'Yoga on a chair.', 'Move with ease.', 'Ten minutes a day.', '["Large pictures"]');
insert into public.competitors (user_id, book_id, title, author, toc, low_reviews) values (:A, :K1, 'Other Yoga', 'Sam Poe', 'Long toc', 'Long reviews'), (:A, :K2, 'Not this one', 'X', null, null);
insert into public.cover_designs (book_id, user_id, fmt, layers) values (:K1, :A, '{"trim": "6x9", "pages": 24, "paper": "white"}', jsonb_build_array(jsonb_build_object('id', 1, 'type', 'image', 'asset', :PIC2)));
:ASA
select pg_temp.chk('setup: a page with a picture layer, an own picture and B''s picture id', pg_temp.save(:K1, jsonb_build_array(
  pg_temp.mod('m1', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('p1', jsonb_build_object('layers', jsonb_build_array(jsonb_build_object('id', 1, 'type', 'image', 'asset', :PIC1), jsonb_build_object('id', 2, 'type', 'image', 'asset', :PICB))))))),
  pg_temp.mod('m2', jsonb_build_object('pics', jsonb_build_array(pg_temp.pic('p2', jsonb_build_object('own', jsonb_build_object('asset', :PIC3, 'no_words_at', null)))))))) = 'OK 1');
select public.aplus_json(:K1) as j \gset
select pg_temp.chk('aplus_json: the keys', (select array_agg(k order by k) from jsonb_object_keys(:'j'::jsonb) k) = array['aplus', 'assets', 'book', 'chapters', 'competitors', 'cover', 'history', 'now', 'pictures', 'positioning'], :'j');
select pg_temp.chk('aplus_json: the book and its pen name', :'j'::jsonb -> 'book' = jsonb_build_object('id', :K1, 'title', 'Chair Yoga for Seniors', 'subtitle', 'Gentle moves', 'pen_name_id', :P1, 'pen_name', 'Nora Hale', 'bio_text', 'Nora teaches chair yoga.'), :'j'::jsonb ->> 'book');
select pg_temp.chk('aplus_json: the page, with its rev and marks, without user_id', not :'j'::jsonb -> 'aplus' ? 'user_id' and (:'j'::jsonb #>> '{aplus,rev}')::int = (pg_temp.page(:K1)).rev
  and :'j'::jsonb #> '{aplus,modules}' = (pg_temp.page(:K1)).modules and jsonb_array_length(:'j'::jsonb #> '{aplus,marks}') = 1);
select pg_temp.chk('aplus_json: the positioning', :'j'::jsonb -> 'positioning' @> '{"one_sentence": "Yoga on a chair.", "reader_promise": "Move with ease.", "approach": "Ten minutes a day.", "selling_points": ["Large pictures"], "locked_at": null}', :'j'::jsonb ->> 'positioning');
select pg_temp.chk('aplus_json: the chapters in order, without the objective (it is a note to the writer)', :'j'::jsonb -> 'chapters' = jsonb_build_array(
  jsonb_build_object('id', 'c0000000-0000-4000-8000-000000000011', 'position', 1, 'kind', 'chapter', 'title', 'One'), jsonb_build_object('id', 'c0000000-0000-4000-8000-000000000012', 'position', 2, 'kind', 'chapter', 'title', 'Two'))
  and position('Secret note' in :'j') = 0, :'j'::jsonb ->> 'chapters');
select pg_temp.chk('aplus_json: title and author of this book''s competitors only', :'j'::jsonb -> 'competitors' = '[{"title": "Other Yoga", "author": "Sam Poe"}]', :'j'::jsonb ->> 'competitors');
select pg_temp.chk('aplus_json: the live cover with its key', :'j'::jsonb #>> '{cover,key}' = public.cover_key(:K1) and :'j'::jsonb #>> '{cover,layers,0,asset}' = :PIC2 and :'j'::jsonb -> 'cover' ?& array['layers', 'bg', 'fmt', 'key'], :'j'::jsonb ->> 'cover');
select pg_temp.chk('aplus_json: the pictures of the cover, the layers and the own pictures; never B''s', (select array_agg(a ->> 'id' order by a ->> 'id') from jsonb_array_elements(:'j'::jsonb -> 'assets') a) = array[:PIC1, :PIC2, :PIC3]
  and not exists (select 1 from jsonb_array_elements(:'j'::jsonb -> 'assets') a where a ? 'user_id'), :'j'::jsonb ->> 'assets');
select pg_temp.chk('aplus_json: how many pictures the user has', :'j'::jsonb -> 'pictures' = '5', :'j'::jsonb ->> 'pictures');
select pg_temp.chk('aplus_json: the earlier versions, newest first, without their pages', jsonb_array_length(:'j'::jsonb -> 'history') = 10 and not (:'j'::jsonb #> '{history,0}') ? 'modules'
  and (select array_agg(h ->> 'id' order by n) from jsonb_array_elements(:'j'::jsonb -> 'history') with ordinality x(h, n)) = (select array_agg(id::text order by created_at desc, id desc) from public.book_aplus_history where book_id = :K1), :'j'::jsonb ->> 'history');
:OWNER
delete from public.book_aplus where book_id = :K2; delete from public.book_aplus_history where book_id = :K2;
:ASA
select pg_temp.chk('aplus_json: a first visit with nothing there: null and empty lists, no error', (select x -> 'aplus' = 'null' and x -> 'positioning' = 'null' and x -> 'cover' = 'null' and x -> 'chapters' = '[]' and x -> 'assets' = '[]' and x -> 'history' = '[]'
  and x #> '{book,pen_name}' = 'null' from (select public.aplus_json(:K2) as x) s), public.aplus_json(:K2)::text);
select pg_temp.chk('…and it makes no row', (select count(*) = 0 from public.book_aplus where book_id = :K2));
select pg_temp.chk('aplus_json: B''s book and no book are null for A', public.aplus_json(:KB) is null and public.aplus_json(:NOBOOK) is null and public.aplus_json(null) is null);
:ASB
select pg_temp.chk('aplus_json: A''s book is null for B', public.aplus_json(:K1) is null);
select pg_temp.chk('B reads none of A''s pages or snapshots', (select count(*) = 0 from public.book_aplus) and (select count(*) = 0 from public.book_aplus_history));
select pg_temp.chk('B cannot change A''s page', pg_temp.save(:K1, '[]') = 'OK 0');
select pg_temp.expect('B cannot add a snapshot to A''s book', format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, ''visit'', ''[]'')', :K1), '42501%');
select pg_temp.chk('book_aplus_history_spent tells B nothing about A''s book', not public.book_aplus_history_spent(:K1, '2000-01-01', :K1));
:ANON
select pg_temp.expect('anon: ' || q, q, '42501%') from unnest(array['select 1 from public.book_aplus', 'select 1 from public.book_aplus_history', 'update public.book_aplus set modules = ''[]''', 'delete from public.book_aplus', 'delete from public.book_aplus_history',
  format('insert into public.book_aplus (book_id) values (%L)', :K1), format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, ''visit'', ''[]'')', :K1),
  format('select public.aplus_json(%L)', :K1), 'select public.aplus_modules_ok(''[]'')', 'select public.aplus_picture_ok(''{}'')', 'select public.aplus_marks_ok(''[]'')', 'select public.aplus_stamp(''[]'', ''[]'')',
  format('select public.book_aplus_history_spent(%L, now(), %L)', :K1, :K1)]) q;
:ASA
select pg_temp.expect('A cannot call ' || f || ' by hand', format('select public.%s()', f), '42501%') from unnest(array['book_aplus_guard', 'book_aplus_touch_book', 'book_aplus_history_guard', 'book_aplus_history_trim', 'cover_assets_cap']) f;

-- ── 9. The cap: 600 pictures, 09 and A+ together ──
-- A has 5 of 5 sources. 594 more as A, through the trigger: 599.
create function pg_temp.many(n int, src text) returns text language sql as $$
  select pg_temp.err(format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes, rights_at)
    select g, %L, 'image/png', auth.uid() || '/assets/' || g || '.png', 10, 10, 10, now() from (select gen_random_uuid() as g from generate_series(1, %s)) x$q$, src, n)) $$;
grant execute on all functions in schema pg_temp to public;
:ASA
select pg_temp.chk('300 uploads of 09 and 294 page pictures of A+', pg_temp.many(300, 'upload') = 'OK 300' and pg_temp.many(294, 'book') = 'OK 294');
select pg_temp.chk('599 pictures', pg_temp.count_of(:A) = 599, pg_temp.count_of(:A)::text);
select pg_temp.chk('599 and 2 at once: refused', pg_temp.many(2, 'upload') like 'P0001 assets_full%', pg_temp.many(2, 'upload'));
select pg_temp.chk('…and neither of the 2 is kept', pg_temp.count_of(:A) = 599, pg_temp.count_of(:A)::text);
:OWNER
create extension dblink;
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
  return case when r is null and e <> 'OK' then e else coalesce(r, 'none') end;
end $$;
create function pg_temp.close(n text, how text) returns void language plpgsql as $$
begin perform dblink_exec(n, how); perform dblink_disconnect(n); end $$;
create function pg_temp.addq(u text, src text) returns text language sql as $$
  select format($q$insert into public.cover_assets (id, user_id, source, mime, path, width, height, bytes, rights_at)
    select g, %L, %L, 'image/png', %L || '/assets/' || g || '.png', 10, 10, 10, now() from (select gen_random_uuid() as g) x returning source$q$, u, src, u) $$;
-- a. Two uploads at 599 at the same moment: one 600th, not two.
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
select pg_temp.chk('race a: at 599 an upload in 09 runs in session 1', pg_temp.go('s1', pg_temp.addq(:A, 'upload')) = 'done' and pg_temp.answer('s1') = 'upload');
select pg_temp.chk('race a: a page picture of A+ in session 2 waits for it', pg_temp.go('s2', pg_temp.addq(:A, 'book')) = 'waits');
select pg_temp.open('s3') \g /dev/null
select dblink_exec('s3', 'set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b''') \g /dev/null
select pg_temp.chk('race a: B does not wait for A', pg_temp.go('s3', pg_temp.addq(:B, 'upload')) = 'done' and pg_temp.answer('s3') = 'upload');
select pg_temp.chk('race a: B sending A''s id is refused at once, without A''s lock', pg_temp.go('s3', pg_temp.addq(:A, 'upload')) = 'done');
select pg_temp.answer('s3') as got \gset
select pg_temp.chk('race a: …by the policy, with no word about A''s count', :'got' like '%row-level security%' and :'got' not like '%assets_full%', :'got');
select pg_temp.close('s3', 'rollback') \g /dev/null
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s2') as got \gset
select pg_temp.chk('race a: …and is then refused: they cannot pass together', :'got' like '%assets_full%', :'got');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'rollback') \g /dev/null
select pg_temp.chk('race a: exactly 600', pg_temp.count_of(:A) = 600, pg_temp.count_of(:A)::text);
:ASA
select pg_temp.chk('at 600 a new picture is refused, source ' || s, pg_temp.asset(gen_random_uuid(), :A, s) like 'P0001 assets_full | You have 600 pictures%', pg_temp.asset(gen_random_uuid(), :A, s)) from unnest(array['upload', 'pdf', 'pixabay', 'unsplash', 'book']) s;
:OWNER
set role service_role;
select pg_temp.chk('…for the service role too', pg_temp.asset(gen_random_uuid(), :A) like 'P0001 assets_full%', pg_temp.asset(gen_random_uuid(), :A));
:ASB
select pg_temp.chk('B is not stopped by A''s 600', pg_temp.asset(gen_random_uuid(), :B) = 'OK 1');
-- A remove makes room for one.
:ASA
select pg_temp.expect('A removes one picture: 599', format('delete from public.cover_assets where id = %L', 'ac000000-0000-4000-8000-000000000005'), 'OK 1');
select pg_temp.chk('…and can add one again', pg_temp.asset(gen_random_uuid(), :A, 'book') = 'OK 1');
select pg_temp.chk('…600', pg_temp.count_of(:A) = 600, pg_temp.count_of(:A)::text);
-- A user who was over 600 before the cap came (N2): nothing is taken away.
:OWNER
alter table public.cover_assets disable trigger cover_assets_cap;
insert into public.cover_assets (id, user_id, source, mime, path, width, height, bytes, rights_at, origin_book_id)
  select g, :A, 'upload', 'image/png', :A || '/assets/' || g || '.png', 10, 10, 10, now(), :K2 from (select gen_random_uuid() as g from generate_series(1, 3)) x;
alter table public.cover_assets enable trigger cover_assets_cap;
:ASA
select pg_temp.chk('over 600: A still sees all 603', (select count(*) = 603 from public.cover_assets));
select pg_temp.chk('over 600: aplus_json tells 603', public.aplus_json(:K1) -> 'pictures' = '603');
select pg_temp.chk('over 600: a new picture is refused', pg_temp.asset(gen_random_uuid(), :A) like 'P0001 assets_full%');
select pg_temp.chk('over 600: the A+ page saves', pg_temp.save(:K1, pg_temp.one(jsonb_build_object('own', jsonb_build_object('asset', :PIC3, 'no_words_at', null)))) = 'OK 1');
select pg_temp.expect('over 600: the cover saves', format('update public.cover_designs set bg = ''#000000'' where book_id = %L', :K1), 'OK 1');
select pg_temp.expect('over 600: a book can be deleted (its pictures stay, their book goes to null: an update)', format('delete from public.books where id = %L', :K2), 'OK 1');
select pg_temp.chk('over 600: …still 603, 3 of them without a book', (select count(*) = 603 from public.cover_assets) and pg_temp.count_of(:A) = 603);
:OWNER
select pg_temp.expect('over 600: a row can be updated', format('update public.cover_assets set name = ''New name'' where id = %L', :PIC2), 'OK 1');
:ASA
select pg_temp.expect('over 600: one picture can be removed', format('delete from public.cover_assets where id = %L', :PIC4), 'OK 1');
select pg_temp.chk('at 602 a new picture is still refused', pg_temp.asset(gen_random_uuid(), :A) like 'P0001 assets_full%');
select pg_temp.expect('A removes 3 more', format('delete from public.cover_assets where id in (select id from public.cover_assets where id not in (%L, %L, %L) limit 3)', :PIC1, :PIC2, :PIC3), 'OK 3');
select pg_temp.chk('at 599 it works again', pg_temp.asset(gen_random_uuid(), :A) = 'OK 1');
select pg_temp.chk('…600', pg_temp.count_of(:A) = 600, pg_temp.count_of(:A)::text);

-- ── 10. Two sessions at once: the page, the history, the book row ──
:OWNER
-- c. Two tabs save the same rev: one wins, the other changes 0 rows.
select (pg_temp.page(:K1)).rev as r \gset
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
select pg_temp.chk('race c: tab 1 saves', pg_temp.go('s1', format('update public.book_aplus set modules = ''[]'' where book_id = %L and rev = %s returning rev::text', :K1, :r)) = 'done' and pg_temp.answer('s1') = (:r + 1)::text);
select pg_temp.chk('race c: tab 2 with the same rev waits', pg_temp.go('s2', format('update public.book_aplus set modules = %L where book_id = %L and rev = %s returning rev::text', pg_temp.mods(1), :K1, :r)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.answer('s2') as got \gset
select pg_temp.chk('race c: …and changes no row', :'got' = 'none', :'got');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'commit') \g /dev/null
select pg_temp.chk('race c: tab 1''s page is there, rev went up by 1', (select modules = '[]' and rev = :r + 1 from pg_temp.page(:K1)));
-- d. Two snapshots at once: still 10.
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
select pg_temp.chk('race d: 10 before', (select count(*) = 10 from public.book_aplus_history where book_id = :K1));
select pg_temp.chk('race d: session 1 keeps a snapshot', pg_temp.go('s1', format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, ''conflict'', ''[]'') returning reason', :K1)) = 'done' and pg_temp.answer('s1') = 'conflict');
select pg_temp.chk('race d: session 2 waits for it', pg_temp.go('s2', format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, ''restore'', ''[]'') returning reason', :K1)) = 'waits');
select dblink_exec('s1', 'commit') \g /dev/null
select pg_sleep(0.3) \g /dev/null
select pg_temp.chk('race d: session 2 keeps its own', pg_temp.answer('s2') = 'restore');
select pg_temp.close('s1', 'rollback'), pg_temp.close('s2', 'commit') \g /dev/null
select pg_temp.chk('race d: exactly 10, the two new ones last', (select count(*) = 10 from public.book_aplus_history where book_id = :K1)
  and (select array_agg(reason order by created_at desc, id desc) from (select * from public.book_aplus_history where book_id = :K1 order by created_at desc, id desc limit 2) x) = array['restore', 'conflict']);
-- e. A save of A+ never waits for the book row.
select pg_temp.open('s1'), pg_temp.open('s2') \g /dev/null
select pg_temp.chk('race e: session 1 holds the book row', pg_temp.go('s1', format('select id::text from public.books where id = %L for update', :K1)) = 'done' and pg_temp.answer('s1') = :K1);
select pg_temp.chk('race e: a save of A+ in session 2 does not wait', pg_temp.go('s2', format('update public.book_aplus set modules = %L where book_id = %L returning ''saved''', pg_temp.mods(2), :K1)) = 'done' and pg_temp.answer('s2') = 'saved');
select pg_temp.close('s2', 'commit'), pg_temp.close('s1', 'rollback') \g /dev/null
select pg_temp.chk('race e: the save is there', (select modules = pg_temp.mods(2) from pg_temp.page(:K1)));
drop extension dblink;

-- ── 11. Deletes ──
:ASA
select pg_temp.chk('setup: book 1 has a page, snapshots and pictures', (select count(*) = 1 from public.book_aplus where book_id = :K1) and (select count(*) = 10 from public.book_aplus_history where book_id = :K1));
select pg_temp.expect('a book with A+ can be deleted', format('delete from public.books where id = %L', :K1), 'OK 1');
select pg_temp.chk('…and takes its page and its snapshots with it', (select count(*) = 0 from public.book_aplus where book_id = :K1) and (select count(*) = 0 from public.book_aplus_history where book_id = :K1));
select pg_temp.chk('…the pictures stay (they are the user''s)', pg_temp.count_of(:A) = 600, pg_temp.count_of(:A)::text);
select pg_temp.chk('…and another book keeps its A+', (select count(*) = 1 from public.book_aplus where book_id = :K3) and (select count(*) = 1 from public.book_aplus_history where book_id = :K3));
:OWNER
select pg_temp.expect('a user can still be deleted, at 600 pictures', format('delete from auth.users where id = %L', :A), 'OK 1');
select pg_temp.chk('…and everything of A is gone, nothing of B', (select count(*) = 0 from public.book_aplus) and (select count(*) = 0 from public.book_aplus_history) and pg_temp.count_of(:A) = 0 and pg_temp.count_of(:B) = 2, pg_temp.count_of(:B)::text);
