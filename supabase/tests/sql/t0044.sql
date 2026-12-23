-- 0044 (v3 stage 3, before Part 9): a headline and a text on each picture of Three Images, the "no words"
-- tick of a picture layer with the server's time, and the dark or light look of an overlay.
-- Plan: docs/reviews/2026-12-17-v3-stage3-plan.md, "Decided at STOP 2" (1), "Decided at STOP 7" (1).
-- The rules of 0043 stay in t0043.sql; the cases the page shares with the browser are in t0043_model.sql.
-- Run: supabase/tests/sql/run.sh t0044.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set PIC1 '''ac000000-0000-4000-8000-000000000001'''
\set PIC2 '''ac000000-0000-4000-8000-000000000002'''
\set PIC3 '''ac000000-0000-4000-8000-000000000003'''

-- ── 1. The schema: three functions are replaced, nothing is added ──
select pg_temp.chk(sig || ': SECURITY INVOKER, search_path empty, ' || vol, coalesce(
  (select not p.prosecdef and p.proconfig = array['search_path=""'] and p.provolatile = left(vol, 1) and p.prorettype = ret::regtype
     from pg_proc p where p.oid = to_regprocedure('public.' || sig)), false))
  from (values ('aplus_picture_ok(jsonb)', 'immutable', 'boolean'), ('aplus_modules_ok(jsonb)', 'immutable', 'boolean'), ('aplus_stamp(jsonb,jsonb)', 'stable', 'jsonb')) v(sig, vol, ret);
select pg_temp.chk(sig || ': the comment is 0044''s', coalesce(obj_description(to_regprocedure('public.' || sig), 'pg_proc') like 'v3 0043, 0044:%', false), obj_description(to_regprocedure('public.' || sig), 'pg_proc'))
  from unnest(array['aplus_picture_ok(jsonb)', 'aplus_modules_ok(jsonb)', 'aplus_stamp(jsonb,jsonb)']) sig;
select pg_temp.chk(sig || ': anon and public cannot run it, authenticated can', coalesce(
  (select not has_function_privilege('anon', p.oid, 'execute') and has_function_privilege('authenticated', p.oid, 'execute')
      and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) from pg_proc p where p.oid = to_regprocedure('public.' || sig)), false))
  from unnest(array['aplus_picture_ok(jsonb)', 'aplus_modules_ok(jsonb)', 'aplus_stamp(jsonb,jsonb)']) sig;
select pg_temp.chk('one version of each: no second signature is left', (select count(*) = 3 from pg_proc where pronamespace = 'public'::regnamespace and proname in ('aplus_picture_ok', 'aplus_modules_ok', 'aplus_stamp')));
select pg_temp.chk('43 tables, 174 functions and the one of 0045, 10 definers, 124 policies, 89 triggers: as after 0043',
  (select count(*) = 43 from pg_tables where schemaname = 'public')
  and (select count(*) filter (where proname <> 'md_figure_count') = 174 and count(*) filter (where prosecdef) = 10 from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f')
  and (select count(*) = 124 from pg_policies where schemaname = 'public')
  and (select count(*) = 89 from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal));

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A);
insert into public.books (id, user_id, title) values (:K1, :A, 'Chair Yoga for Seniors'), (:K2, :A, 'Second Book');

create function pg_temp.pic(i text, more jsonb default '{}') returns jsonb language sql immutable as $$
  select '{"bg": "#1F3A5F", "layers": [], "made": null, "own": null, "alt": "", "prompt": ""}'::jsonb || jsonb_build_object('id', i) || more $$;
create function pg_temp.mod(i text, more jsonb default '{}') returns jsonb language sql immutable as $$
  select '{"type": "image_header", "role": null, "text": {"heading": "", "body": ""}}'::jsonb
         || jsonb_build_object('id', i, 'pics', jsonb_build_array(pg_temp.pic(i || '-p'))) || more $$;
-- One module of this type (an overlay says its look) with one picture that has these keys.
create function pg_temp.typed(t text, more jsonb default '{}') returns jsonb language sql immutable as $$
  select jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('type', t, 'pics', jsonb_build_array(pg_temp.pic('p1', more)))
    || case t when 'image_overlay' then '{"look": "dark"}'::jsonb else '{}'::jsonb end)) $$;
create function pg_temp.txt(h text, b text) returns jsonb language sql immutable as $$ select jsonb_build_object('text', jsonb_build_object('heading', h, 'body', b)) $$;
-- A picture layer, and a page with one picture that has these layers.
create function pg_temp.img(i jsonb, a text, more jsonb default '{}') returns jsonb language sql immutable as $$
  select jsonb_build_object('id', i, 'type', 'image', 'asset', a) || more $$;
create function pg_temp.tick(t text) returns jsonb language sql immutable as $$ select jsonb_build_object('no_words_at', t) $$;
create function pg_temp.laid(variadic l jsonb[]) returns jsonb language sql immutable as $$
  select pg_temp.typed('image_header', jsonb_build_object('layers', to_jsonb(l))) $$;
create function pg_temp.page(b uuid) returns public.book_aplus language sql stable security definer as $$ select * from public.book_aplus where book_id = b $$;
create function pg_temp.save(b uuid, m jsonb) returns text language sql as $$ select pg_temp.err(format('update public.book_aplus set modules = %L where book_id = %L', m, b)) $$;
create function pg_temp.snap(b uuid, r text, m jsonb) returns text language sql as $$
  select pg_temp.err(format('insert into public.book_aplus_history (book_id, reason, modules) values (%L, %L, %L)', b, r, m)) $$;
create function pg_temp.fresh(t text) returns boolean language sql stable as $$ select coalesce(t::timestamptz between clock_timestamp() - interval '1 minute' and clock_timestamp(), false) $$;
-- The time on layer n (from 0) of the first picture.
create function pg_temp.at(b uuid, n int default 0) returns text language sql stable as $$ select modules #>> array['0', 'pics', '0', 'layers', n::text, 'no_words_at'] from pg_temp.page(b) $$;
grant execute on all functions in schema pg_temp to public;

-- ── 2. The shape ──
create temp table shapes (name text, j jsonb, ok boolean);
insert into shapes values
  -- 1. The text of one picture: Three Images only
  ('three images, a headline and a text on each', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('type', 'three_images', 'pics',
     jsonb_build_array(pg_temp.pic('a', pg_temp.txt('One', 'First')), pg_temp.pic('b', pg_temp.txt('Two', 'Second')), pg_temp.pic('c', pg_temp.txt('Three', 'Third')))))), true),
  ('three images, one picture with a text', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('type', 'three_images', 'pics',
     jsonb_build_array(pg_temp.pic('a'), pg_temp.pic('b', pg_temp.txt('', 'Second')), pg_temp.pic('c'))))), true),
  ('three images, no text on a picture (as 0043 stored it)', pg_temp.typed('three_images'), true),
  ('a picture text of two empty strings', pg_temp.typed('three_images', pg_temp.txt('', '')), true),
  ('a picture headline of 500', pg_temp.typed('three_images', pg_temp.txt(repeat('h', 500), '')), true), ('a picture headline of 501', pg_temp.typed('three_images', pg_temp.txt(repeat('h', 501), '')), false),
  ('a picture headline of 500 é (characters, not bytes)', pg_temp.typed('three_images', pg_temp.txt(repeat('é', 500), '')), true),
  ('a picture text of 10,000', pg_temp.typed('three_images', pg_temp.txt('', repeat('b', 10000))), true), ('a picture text of 10,001', pg_temp.typed('three_images', pg_temp.txt('', repeat('b', 10001))), false),
  ('a picture text of null', pg_temp.typed('three_images', '{"text": null}'), false), ('a picture text that is a string', pg_temp.typed('three_images', '{"text": "x"}'), false), ('a picture text that is a list', pg_temp.typed('three_images', '{"text": ["heading", "body"]}'), false),
  ('a picture text without a headline', pg_temp.typed('three_images', '{"text": {"body": "x"}}'), false), ('a picture text without a body', pg_temp.typed('three_images', '{"text": {"heading": "x"}}'), false), ('an empty object', pg_temp.typed('three_images', '{"text": {}}'), false),
  ('a picture text with one more key', pg_temp.typed('three_images', '{"text": {"heading": "", "body": "", "link": "https://x.y"}}'), false),
  ('a number for a picture headline', pg_temp.typed('three_images', '{"text": {"heading": 1, "body": ""}}'), false), ('a null for a picture body', pg_temp.typed('three_images', '{"text": {"heading": "", "body": null}}'), false),
  ('the keys of 0043 are still all needed', jsonb_build_array(pg_temp.mod('m1', jsonb_build_object('type', 'three_images', 'pics', jsonb_build_array(pg_temp.pic('a', pg_temp.txt('H', 'B')) - 'alt')))), false),
  ('one more key next to the text', pg_temp.typed('three_images', pg_temp.txt('H', 'B') || '{"caption": "x"}'), false),
  -- 2. The tick of a picture layer
  ('a picture layer with a tick', pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('2026-12-22T10:00:00Z'))), true), ('a picture layer with a tick of null', pg_temp.laid(pg_temp.img('1', :PIC1, '{"no_words_at": null}')), true),
  ('a tick of 40 characters', pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick(repeat('1', 40)))), true), ('a tick of 41 characters', pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick(repeat('1', 41)))), false),
  ('a tick that is true, not a time', pg_temp.laid(pg_temp.img('1', :PIC1, '{"no_words_at": true}')), false), ('a tick that is a number', pg_temp.laid(pg_temp.img('1', :PIC1, '{"no_words_at": 1}')), false),
  ('a tick that is an object', pg_temp.laid(pg_temp.img('1', :PIC1, '{"no_words_at": {}}')), false),
  ('a tick on a text layer', pg_temp.laid('{"id": 1, "type": "text", "text": "x", "no_words_at": "2026-12-22T10:00:00Z"}'), false), ('a tick on a shape', pg_temp.laid('{"id": 1, "type": "shape", "no_words_at": "2026-12-22T10:00:00Z"}'), false),
  ('a tick of null on a text layer', pg_temp.laid('{"id": 1, "type": "text", "text": "x", "no_words_at": null}'), false),
  ('a tick on the cover marker', pg_temp.laid('{"id": 1, "type": "image", "part": "cover", "look": "flat", "no_words_at": "2026-12-22T10:00:00Z"}'), false),
  ('a cover marker without a tick, as before', pg_temp.laid('{"id": 1, "type": "image", "part": "cover", "look": "flat"}'), true),
  ('a tick on the picture, not on a layer', pg_temp.typed('image_header', pg_temp.tick('2026-12-22T10:00:00Z')), false),
  ('a good layer and a wrong one', pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('x')), pg_temp.img('2', :PIC2, '{"no_words_at": false}')), false),
  -- 3. The look of an overlay
  ('an overlay, dark', pg_temp.typed('image_overlay'), true), ('an overlay, light', jsonb_build_array(pg_temp.typed('image_overlay') -> 0 || '{"look": "light"}'), true),
  ('an overlay without a look', jsonb_build_array((pg_temp.typed('image_overlay') -> 0) - 'look'), false), ('an overlay with a look of null', jsonb_build_array(pg_temp.typed('image_overlay') -> 0 || '{"look": null}'), false),
  ('an overlay with another look', jsonb_build_array(pg_temp.typed('image_overlay') -> 0 || '{"look": "plain"}'), false), ('an overlay with Dark', jsonb_build_array(pg_temp.typed('image_overlay') -> 0 || '{"look": "Dark"}'), false),
  ('an overlay with a list for a look', jsonb_build_array(pg_temp.typed('image_overlay') -> 0 || '{"look": ["dark"]}'), false), ('an overlay with true for a look', jsonb_build_array(pg_temp.typed('image_overlay') -> 0 || '{"look": true}'), false),
  ('an overlay with one more key', jsonb_build_array(pg_temp.typed('image_overlay') -> 0 || '{"tone": "x"}'), false), ('a look in place of the role', jsonb_build_array((pg_temp.typed('image_overlay') -> 0) - 'role'), false),
  ('a dark and a light overlay on one page', jsonb_build_array(pg_temp.typed('image_overlay') -> 0, pg_temp.mod('m2', '{"type": "image_overlay", "look": "light"}')), true),
  ('a good overlay, then one without a look', jsonb_build_array(pg_temp.typed('image_overlay') -> 0, pg_temp.mod('m2', '{"type": "image_overlay"}')), false);
insert into shapes select 'a picture text in ' || t, pg_temp.typed(t, pg_temp.txt('H', 'B')), false from unnest(array['image_header', 'single_left', 'single_right', 'image_overlay', 'standard_text']) t
  union all select 'an empty picture text in ' || t, pg_temp.typed(t, pg_temp.txt('', '')), false from unnest(array['image_header', 'image_overlay']) t
  union all select 'a look on ' || t || ': ' || l::text, jsonb_build_array(pg_temp.typed(t) -> 0 || jsonb_build_object('look', l)), false
              from unnest(array['image_header', 'single_left', 'single_right', 'three_images', 'standard_text']) t, unnest(array['"dark"', 'null']::jsonb[]) l
  union all select 'no new key: ' || t || ' as 0043 stored it', pg_temp.typed(t), true from unnest(array['image_header', 'single_left', 'single_right', 'three_images', 'standard_text']) t;
select pg_temp.chk('shape: ' || name || ' → ' || case when ok then 'ok' else 'refused' end, public.aplus_modules_ok(j) is not distinct from ok, coalesce(public.aplus_modules_ok(j)::text, 'null')) from shapes;
-- One picture alone: it cannot know its module, so its text is judged by its shape here and by the type in the page.
select pg_temp.chk('one picture: ' || n, public.aplus_picture_ok(j) is not distinct from ok, coalesce(public.aplus_picture_ok(j)::text, 'null')) from (values
  ('without a text', pg_temp.pic('p'), true), ('with a text', pg_temp.pic('p', pg_temp.txt('H', 'B')), true), ('with a wrong text', pg_temp.pic('p', '{"text": {}}'), false),
  ('null', null, false), ('JSON null', 'null', false), ('the string "text"', '"text"', false), ('a list with "text"', '["text"]', false)) v(n, j, ok);
select pg_temp.chk('a page of strings that look like keys is refused, not an error', public.aplus_modules_ok('[{"id": "m1", "type": "three_images", "role": null, "text": {"heading": "", "body": ""}, "pics": ["text", ["text"], 1]}]') is false);
grant select on shapes to public;

:ASA
select pg_temp.expect('A opens two pages', format('insert into public.book_aplus (book_id) values (%L), (%L)', :K1, :K2), 'OK 2');
select pg_temp.chk('the page takes: ' || n, pg_temp.save(:K1, j) = 'OK 1', pg_temp.save(:K1, j)) from (select name, j from shapes where ok) s(n, j);
select pg_temp.chk('the page refuses: ' || n, pg_temp.save(:K1, j) like '23514%book_aplus_modules_check%', pg_temp.save(:K1, j)) from (select name, j from shapes where not ok) s(n, j);
select pg_temp.chk('a snapshot takes: ' || n, pg_temp.snap(:K1, 'visit', j) = 'OK 1', pg_temp.snap(:K1, 'visit', j)) from (select name, j from shapes where name in ('three images, a headline and a text on each', 'a picture layer with a tick', 'an overlay, light')) s(n, j);
select pg_temp.chk('a snapshot refuses: ' || n, pg_temp.snap(:K1, 'visit', j) like '23514%book_aplus_history_modules_check%', pg_temp.snap(:K1, 'visit', j)) from (select name, j from shapes where name in ('a picture text in image_header', 'a tick on a text layer', 'an overlay without a look', 'a look on three_images: "dark"')) s(n, j);
-- a save and its read are two statements: a read in the statement of the save sees the page before it
select pg_temp.chk('three texts are saved', pg_temp.save(:K1, j) = 'OK 1') from shapes where name = 'three images, a headline and a text on each';
select pg_temp.chk('…and kept as they were sent', (pg_temp.page(:K1)).modules = j, (pg_temp.page(:K1)).modules::text) from shapes where name = 'three images, a headline and a text on each';
select pg_temp.chk('two looks are saved', pg_temp.save(:K1, j) = 'OK 1') from shapes where name = 'a dark and a light overlay on one page';
select pg_temp.chk('…and kept as they were sent', (pg_temp.page(:K1)).modules = j, (pg_temp.page(:K1)).modules::text) from shapes where name = 'a dark and a light overlay on one page';

-- ── 3. The tick of a layer: the server's time, and the first one stays ──
select pg_temp.chk('a layer tick with a time from the browser', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('1999-01-01T00:00:00Z')))) = 'OK 1');
select pg_temp.chk('…is kept with the server''s time', pg_temp.fresh(pg_temp.at(:K2)), pg_temp.at(:K2));
select pg_temp.chk('…written as own.no_words_at is', pg_temp.at(:K2) ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$', pg_temp.at(:K2));
select pg_temp.at(:K2) as t1 \gset
select pg_sleep(0.01) \g /dev/null
select pg_temp.chk('the next save sends the time back', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick(:'t1')))) = 'OK 1');
select pg_temp.chk('…and the time stays', pg_temp.at(:K2) = :'t1', pg_temp.at(:K2));
select pg_temp.chk('a later save with a forged time, the layer moved', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('2000-01-01T00:00:00Z') || '{"x": 50, "w": 10}'))) = 'OK 1');
select pg_temp.chk('…keeps the first time and the new place', pg_temp.at(:K2) = :'t1' and (pg_temp.page(:K2)).modules #>> '{0,pics,0,layers,0,x}' = '50', pg_temp.at(:K2));
select pg_temp.chk('other layers under and over it, one with its own tick', pg_temp.save(:K2, pg_temp.laid('{"id": 7, "type": "text", "text": "x"}', pg_temp.img('1', :PIC1, pg_temp.tick('x')), pg_temp.img('2', :PIC1, pg_temp.tick('x')), pg_temp.img('3', :PIC3))) = 'OK 1');
select pg_temp.chk('…the order stays, the old tick keeps its time, the new layer with the same file gets now, the others get none',
  pg_temp.at(:K2, 1) = :'t1' and pg_temp.at(:K2, 2) > :'t1' and pg_temp.fresh(pg_temp.at(:K2, 2)) and (select modules #> '{0,pics,0,layers,0}' = '{"id": 7, "type": "text", "text": "x"}' and modules #> '{0,pics,0,layers,3}' = pg_temp.img('3', :PIC3) from pg_temp.page(:K2)),
  (pg_temp.page(:K2)).modules::text);
select pg_temp.chk('another file in the same layer', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', :PIC2, pg_temp.tick(:'t1')))) = 'OK 1');
select pg_temp.chk('…gets a new time: a tick belongs to one file', pg_temp.at(:K2) > :'t1' and pg_temp.fresh(pg_temp.at(:K2)), pg_temp.at(:K2));
select pg_temp.at(:K2) as t2 \gset
select pg_sleep(0.01) \g /dev/null
select pg_temp.chk('the same layer id and file in another picture', pg_temp.save(:K2, pg_temp.typed('image_header', jsonb_build_object('id', 'p2', 'layers', jsonb_build_array(pg_temp.img('1', :PIC2, pg_temp.tick(:'t2')))))) = 'OK 1');
select pg_temp.chk('…gets a new time: a tick belongs to one picture', pg_temp.at(:K2) > :'t2', pg_temp.at(:K2));
select pg_temp.at(:K2) as t3 \gset
select pg_sleep(0.01) \g /dev/null
select pg_temp.chk('that picture in another module, the module at another place', pg_temp.save(:K2, jsonb_build_array(pg_temp.mod('m0'), pg_temp.mod('m9', jsonb_build_object('type', 'single_left', 'pics',
  jsonb_build_array(pg_temp.pic('p2', jsonb_build_object('layers', jsonb_build_array(pg_temp.img('1', :PIC2, pg_temp.tick('x')))))))))) = 'OK 1');
select pg_temp.chk('…keeps its time', (pg_temp.page(:K2)).modules #>> '{1,pics,0,layers,0,no_words_at}' = :'t3');
select pg_temp.chk('a layer with the id 1', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('x')))) = 'OK 1');
select pg_sleep(0.01) \g /dev/null
select pg_temp.chk('…and one with the id "1", the same file: two layers', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('x')), pg_temp.img('"1"', :PIC1, pg_temp.tick('x')))) = 'OK 1');
select pg_temp.chk('…the new one has a later time', pg_temp.at(:K2, 1) > pg_temp.at(:K2, 0), pg_temp.at(:K2, 0) || ' ' || pg_temp.at(:K2, 1));
select pg_temp.chk('the tick taken off, by null and by no key', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', :PIC1, '{"no_words_at": null}'), pg_temp.img('2', :PIC1))) = 'OK 1');
select pg_temp.chk('…nothing is written', (pg_temp.page(:K2)).modules = pg_temp.laid(pg_temp.img('1', :PIC1, '{"no_words_at": null}'), pg_temp.img('2', :PIC1)), (pg_temp.page(:K2)).modules::text);
select pg_temp.chk('own and a layer on one picture, both ticked', pg_temp.save(:K2, pg_temp.typed('image_header', jsonb_build_object('own', jsonb_build_object('asset', :PIC1, 'no_words_at', 'x'), 'layers', jsonb_build_array(pg_temp.img('"own"', :PIC1, pg_temp.tick('x')))))) = 'OK 1');
select pg_temp.chk('…both have the server''s time', pg_temp.fresh(pg_temp.at(:K2)) and pg_temp.fresh((pg_temp.page(:K2)).modules #>> '{0,pics,0,own,no_words_at}'));
select pg_temp.at(:K2) as t4 \gset
select pg_sleep(0.01) \g /dev/null
select pg_temp.chk('own gets another file, the layer stays', pg_temp.save(:K2, pg_temp.typed('image_header', jsonb_build_object('own', jsonb_build_object('asset', :PIC2, 'no_words_at', 'x'), 'layers', jsonb_build_array(pg_temp.img('"own"', :PIC1, pg_temp.tick('x')))))) = 'OK 1');
select pg_temp.chk('…each tick has its own time', pg_temp.at(:K2) = :'t4' and (pg_temp.page(:K2)).modules #>> '{0,pics,0,own,no_words_at}' > :'t4');
select pg_temp.chk('a ticked layer whose file is gone (asset null) keeps its time too', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', null, pg_temp.tick('x')))) = 'OK 1');
select pg_temp.at(:K2) as t5 \gset
select pg_sleep(0.01) \g /dev/null
select pg_temp.chk('…sent again', pg_temp.save(:K2, pg_temp.laid(pg_temp.img('1', null, pg_temp.tick('x') || '{"x": 1}'))) = 'OK 1');
select pg_temp.chk('…the time stays', pg_temp.at(:K2) = :'t5' and (pg_temp.page(:K2)).modules #>> '{0,pics,0,layers,0,x}' = '1', pg_temp.at(:K2));
select pg_temp.chk('a snapshot of the page as it is', pg_temp.snap(:K2, 'visit', (pg_temp.page(:K2)).modules) = 'OK 1');
select pg_temp.chk('…is byte-equal to the page', (select modules::text = (pg_temp.page(:K2)).modules::text from public.book_aplus_history where book_id = :K2 and reason = 'visit'));
select pg_temp.chk('a snapshot with a forged layer tick', pg_temp.snap(:K2, 'conflict', pg_temp.laid(pg_temp.img('5', :PIC3, pg_temp.tick('1999-01-01T00:00:00Z')))) = 'OK 1');
select pg_temp.chk('…gets the server''s time', (select pg_temp.fresh(modules #>> '{0,pics,0,layers,0,no_words_at}') from public.book_aplus_history where book_id = :K2 and reason = 'conflict'));
:OWNER

-- ── 4. aplus_stamp itself ──
select pg_temp.chk('stamp: ' || n, got is not distinct from want, got::text) from (values
  ('no tick, the page comes back as it is', public.aplus_stamp(pg_temp.typed('three_images', pg_temp.txt('H', 'B')), null), pg_temp.typed('three_images', pg_temp.txt('H', 'B'))),
  ('a wrong page comes back as it is (the table refuses it)', public.aplus_stamp('[{"pics": [{"layers": [{"no_words_at": "x"}]}]}]', null), '[{"pics": [{"layers": [{"no_words_at": "x"}]}]}]'),
  ('null stays null', public.aplus_stamp(null, null), null),
  ('a page without pictures', public.aplus_stamp(jsonb_build_array(pg_temp.mod('m1', '{"pics": []}')), null), jsonb_build_array(pg_temp.mod('m1', '{"pics": []}'))),
  ('two old layers with one id: the first time wins', public.aplus_stamp(pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('x'))), pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('2026-12-02')), pg_temp.img('1', :PIC1, pg_temp.tick('2026-12-01')))),
    pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('2026-12-01')))),
  ('look and texts stay next to a tick', public.aplus_stamp(jsonb_build_array(pg_temp.typed('image_overlay', jsonb_build_object('layers', jsonb_build_array(pg_temp.img('1', :PIC1, pg_temp.tick('x'))))) -> 0, pg_temp.mod('m2', jsonb_build_object('type', 'three_images', 'pics', jsonb_build_array(pg_temp.pic('t', pg_temp.txt('H', 'B')))))),
      pg_temp.typed('image_overlay', jsonb_build_object('layers', jsonb_build_array(pg_temp.img('1', :PIC1, pg_temp.tick('2026-12-01')))))),
    jsonb_build_array(pg_temp.typed('image_overlay', jsonb_build_object('layers', jsonb_build_array(pg_temp.img('1', :PIC1, pg_temp.tick('2026-12-01'))))) -> 0, pg_temp.mod('m2', jsonb_build_object('type', 'three_images', 'pics', jsonb_build_array(pg_temp.pic('t', pg_temp.txt('H', 'B')))))))
) v(n, got, want);
-- An old page that today's check refuses (an overlay from before 0044) gives no time.
select pg_temp.chk('stamp: a wrong old page is not read', pg_temp.fresh(public.aplus_stamp(pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('x'))),
  pg_temp.laid(pg_temp.img('1', :PIC1, pg_temp.tick('2026-12-01'))) || jsonb_build_array(pg_temp.mod('m2', '{"type": "image_overlay"}'))) #>> '{0,pics,0,layers,0,no_words_at}'));
-- 900 ticked layers against 900: the old ticks are read once, not once a layer.
create temp table big as select jsonb_agg(pg_temp.mod('m' || m, jsonb_build_object('type', 'three_images', 'pics', (select jsonb_agg(pg_temp.pic(m || '-' || p, jsonb_build_object('layers',
  (select jsonb_agg(pg_temp.img(to_jsonb(l), :PIC1, pg_temp.tick('2026-12-01')) order by l) from generate_series(1, 60) l))) order by p) from generate_series(1, 3) p))) order by m) as j from generate_series(1, 5) m;
select clock_timestamp() as t0 \gset
select pg_temp.chk('stamp: a full page of 900 ticked layers keeps every time', public.aplus_stamp(j, j) = j and public.aplus_modules_ok(j)) from big;
select pg_temp.chk('stamp: …in under a second', clock_timestamp() - :'t0'::timestamptz < interval '1 second', (clock_timestamp() - :'t0'::timestamptz)::text);
