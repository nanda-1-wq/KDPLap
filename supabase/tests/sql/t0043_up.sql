-- 0043 upgrade (v3 stage 3, Part 1): rows shaped like live are made on a
-- database with 0001 to 0042, then 0043 is applied in the same session, inside
-- one transaction as the live apply does. Books: A's K1 (a Print PDF, a cover
-- with pictures, the 3 cover files, 10 finished and locked, completed), K2 (a
-- cover without files), K3 (nothing), B's KB. B has 603 pictures, so the cap
-- comes to a user who is already over it (plan N2).
-- After: cover_assets, cover_designs, cover_exports and books are byte-equal,
-- keys and dates too, and so is every row of every old table. In the old schema
-- one check is wider (the picture source) and one trigger is new (the cap).
-- Then: the old saves still work, and A+ moves no key.
-- Run: supabase/tests/sql/run.sh t0043_up.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set K3 '''b0000000-0000-4000-8000-000000000003'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''

select pg_temp.chk('before: the database stops before 0043 (41 tables, no book_aplus)',
  to_regclass('public.book_aplus') is null and (select count(*) = 41 from pg_tables where schemaname = 'public'));

-- ── Seed (as the owner of the database: no RLS) ──
insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values (:P1, :A, 'Nora Mae Hale', 'Nora teaches chair yoga.');
insert into public.books (id, user_id, pen_name_id, title, subtitle, current_step, created_at) values
  (:K1, :A, :P1, 'Chair Yoga for Seniors', 'Gentle moves', 11, '2026-11-01 10:00+00'), (:K2, :A, :P1, 'Second Book', null, 9, '2026-11-02 10:00+00'),
  (:K3, :A, null, null, null, 1, '2026-11-03 10:00+00'), (:KB, :B, null, 'B Book', 'B sub', 6, '2026-11-05 10:00+00');
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;
insert into public.positioning (book_id, user_id, one_sentence) values (:K1, :A, 'Yoga on a chair.');
insert into public.book_formats (book_id, user_id) select id, user_id from public.books where id <> :K3;
insert into public.chapters (id, user_id, book_id, position, kind, title) values ('c0000000-0000-4000-8000-000000000001', :A, :K1, 1, 'chapter', 'One');
insert into public.sections (id, user_id, chapter_id, position, title, status) values ('d0000000-0000-4000-8000-000000000001', :A, 'c0000000-0000-4000-8000-000000000001', 1, 'Start', 'final');
insert into public.section_versions (id, user_id, section_id, version_no, content, source) values ('f0000000-0000-4000-8000-000000000001', :A, 'd0000000-0000-4000-8000-000000000001', 1, 'Some text.', 'generate');
update public.sections set current_version_id = 'f0000000-0000-4000-8000-000000000001';
-- Pictures of every source there is; B has 603.
insert into public.cover_assets (id, user_id, source, mime, path, width, height, bytes, rights_at, credit, remote, origin_book_id, name) values
  ('ac000000-0000-4000-8000-000000000001', :A, 'upload', 'image/jpeg', :A || '/assets/ac000000-0000-4000-8000-000000000001.jpg', 1838, 2775, 900000, now(), null, null, :K1, 'desk.jpg'),
  ('ac000000-0000-4000-8000-000000000002', :A, 'pdf', 'image/png', :A || '/assets/ac000000-0000-4000-8000-000000000002.png', 1838, 2775, 900000, now(), null, null, :K1, 'cover.pdf p.1'),
  ('ac000000-0000-4000-8000-000000000003', :A, 'pixabay', 'image/jpeg', :A || '/assets/ac000000-0000-4000-8000-000000000003.jpg', 1280, 853, 200000, null,
   '{"id": 1, "author": "Ann", "authorUrl": "https://pixabay.com/users/ann-1/", "pageUrl": "https://pixabay.com/photos/x-1/"}', null, :K2, 'desk, lamp'),
  ('ac000000-0000-4000-8000-000000000004', :A, 'unsplash', 'image/jpeg', null, 4000, 3000, null, null,
   '{"id": "x", "author": "Bo", "authorUrl": "https://unsplash.com/@bo", "pageUrl": "https://unsplash.com/photos/x"}', '{"url": "https://images.unsplash.com/photo-1"}', null, 'Desk by a window');
insert into public.cover_assets (id, user_id, source, mime, path, width, height, bytes, rights_at)
  select g, :B, 'upload', 'image/png', :B || '/assets/' || g || '.png', 10, 10, 10, now() from (select ('bc000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid as g from generate_series(1, 603) i) x;

create function pg_temp.is(name text, got text, want text) returns text language sql as $$
  select pg_temp.chk(name, got is not distinct from want, got) $$;
-- Rows as text, for byte-identical before / after.
create function pg_temp.rows_md5(t text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select count(*) || %L || coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x', ' ', chr(10), '-', t) into r;
  return r;
end $$;
-- Every created_at (and updated_at) of a table, in the order of its rows.
create function pg_temp.times(t text, col text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select coalesce(string_agg(%I::text, %L order by x::text), %L) from public.%I x', col, ',', '-', t) into r;
  return r;
end $$;
create function pg_temp.keys(b uuid) returns text language sql stable as $$
  select concat_ws(' | ', 'fk ' || coalesce(public.format_key(b), '-'), 'ek ' || coalesce(public.epub_key(b), '-'),
                   'ck ' || coalesce(public.cover_key(b), '-'), 'qk ' || coalesce(public.qc_inputs_key(b), '-')) $$;
create function pg_temp.marks(b uuid) returns text language sql stable as $$
  select concat_ws(' | ', 'pdf ' || coalesce((select changed::text from public.pdf_marks(b)), '-'),
                   'cover ' || coalesce((select concat_ws('/', pdf_current, print_changed, image_changed, kindle_changed) from public.cover_marks(b)), '-')) $$;
grant execute on all functions in schema pg_temp to public;

:ASA
select pg_temp.expect('setup: K1 Print PDF', format($f$insert into public.book_exports (book_id, format, include, parts, versions, page_count, settings_key, engine)
  values (%L, 'pdf', 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": true}', public.pdf_version_ids(%L), 54, public.format_key(%L), 'typst 0.14.2 · t1')$f$, :K1, :K1, :K1), 'OK 1');
select pg_temp.expect('setup: covers', format($f$insert into public.cover_designs (book_id, fmt, layers) values
  (%L, public.cover_fmt(%L), '[{"id": 1, "type": "text", "text": "Words"}, {"id": 2, "type": "image", "asset": "ac000000-0000-4000-8000-000000000001"}, {"id": 3, "type": "image", "asset": "ac000000-0000-4000-8000-000000000003"}]'),
  (%L, '{"trim": "6x9", "pages": 24, "paper": "white"}', '[]')$f$, :K1, :K1, :K2), 'OK 2');
select pg_temp.expect('setup: the K1 print cover', format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_in, height_in, spine_in)
  values (%L, 'print', public.cover_key(%L), 'typst 0.14.2 · c1', round(12.25 + 54 * 0.002252, 4), 9.25, round(54 * 0.002252, 4))$f$, :K1, :K1), 'OK 1');
select pg_temp.expect('setup: the K1 image', format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_px, height_px)
  values (%L, 'image', public.cover_key(%L), 'typst 0.14.2 · c1', ceil((12.25 + 54 * 0.002252) * 300)::int, 2775)$f$, :K1, :K1), 'OK 1');
select pg_temp.expect('setup: the K1 Kindle cover', format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_px, height_px)
  values (%L, 'kindle', public.cover_key(%L), 'typst 0.14.2 · c1', 1600, 2560)$f$, :K1, :K1), 'OK 1');
select pg_temp.expect('setup: K1 10 Metadata', format($f$insert into public.book_metadata (book_id, description, categories, explicit, rights, ai_used, isbn_choice) values (%L, '<p>Good text.</p>', array['Books › Health'], false, 'own', 'no', 'kdp')$f$, :K1), 'OK 1');
select pg_temp.chk('setup: K1 10 is finished', public.finish_metadata(:K1) ->> 'locked_at' is not null);
:OWNER
select set_config('kdp.outline_approve', 'on', false) \g /dev/null
update public.books set outline_approved_at = now() where id = :K1;
select set_config('kdp.outline_approve', '', false) \g /dev/null
:ASA
select pg_temp.expect('setup: K1 is completed', format('select public.complete_book(%L)', :K1), 'OK 1');
:OWNER

-- ── Before ──
create temp table keys0 as select id, pg_temp.keys(id) as k, pg_temp.marks(id) as m, updated_at::text as at, status, completed_at::text as done from public.books;
grant select on keys0 to public;
create temp table snap as select c.relname::text as t, pg_temp.rows_md5(c.relname::text) as v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
create temp table dates0 as select c.relname::text as t, a.attname::text as col, pg_temp.times(c.relname::text, a.attname::text) as v
  from pg_class c join pg_attribute a on a.attrelid = c.oid and a.atttypid = 'timestamptz'::regtype and a.attnum > 0 and not a.attisdropped
 where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
create temp table assets0 as select to_jsonb(a)::text as v, id from public.cover_assets a;
create temp table def0 as select string_agg(proname, ',' order by proname) as v, count(*) as n from pg_proc where pronamespace = 'public'::regnamespace and prosecdef;
-- The old schema as text: one line per function, policy, trigger, column, constraint, index and table grant (public and storage).
create function pg_temp.schema_lines() returns table (line text) language sql stable as $$
  select 'function ' || p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '-')
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  union all select 'policy ' || p.tablename || ' ' || p.policyname || ' ' || md5(p::text) from pg_policies p where p.schemaname in ('public', 'storage')
  union all select 'trigger ' || pg_get_triggerdef(g.oid) || ' ' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = 'public'::regnamespace and not g.tgisinternal
  union all select 'column ' || a.attrelid::regclass || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-')
    from pg_attribute a join pg_class c on c.oid = a.attrelid left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  union all select 'constraint ' || k.conrelid::regclass || ' ' || k.conname || ' ' || pg_get_constraintdef(k.oid) from pg_constraint k where k.connamespace = 'public'::regnamespace and k.conrelid <> 0
  union all select 'index ' || i.indexdef from pg_indexes i where i.schemaname = 'public'
  union all select 'table ' || c.relname || ' ' || c.relrowsecurity || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '-')
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' $$;
create temp table schema0 as select line from pg_temp.schema_lines();

select pg_temp.is('before: the marks of K1 are all current', (select m from keys0 where id = :K1), 'pdf false | cover t/f/f/f');
select pg_temp.chk('before: each of the 4 keys is there on K1, so an equal key is not two empty ones',
  (select k ~ '^fk [0-9a-f]{32} \| ek [0-9a-f]{32} \| ck [0-9a-f]{32} \| qk [0-9a-f]{32}$' from keys0 where id = :K1), (select k from keys0 where id = :K1));
select pg_temp.chk('before: 607 pictures, 3 cover files, 2 designs, 4 books', (select count(*) = 607 from public.cover_assets) and (select count(*) = 3 from public.cover_exports)
  and (select count(*) = 2 from public.cover_designs) and (select count(*) = 4 from public.books));

-- ── Apply 0043, in one transaction ──
begin;
\ir ../../migrations/0043_book_aplus.sql
commit;

-- ── After: no key, no date, no row ──
select pg_temp.chk('after: every row of ' || t || ' is byte-equal', (select v from snap s where s.t = w.t) = pg_temp.rows_md5(w.t), pg_temp.rows_md5(w.t)) from unnest(array['cover_assets', 'cover_designs', 'cover_exports', 'books']) w(t);
select pg_temp.chk('after: every row of the 41 old tables is byte-equal', (select count(*) = 41 and bool_and(v = pg_temp.rows_md5(t)) from snap), (select string_agg(t, ', ') from snap where v <> pg_temp.rows_md5(t)));
select pg_temp.chk('after: every date in every table is byte-equal', (select count(*) >= 60 and bool_and(v = pg_temp.times(t, col)) from dates0),
  (select count(*) || ' date columns; changed: ' || coalesce(string_agg(t || '.' || col, ', ') filter (where v <> pg_temp.times(t, col)), 'none') from dates0));
select pg_temp.chk('after: format_key, epub_key, cover_key and qc_inputs_key of all 4 books are byte-equal', (select count(*) = 4 and bool_and(k = pg_temp.keys(id)) from keys0),
  (select string_agg(k || E'\n  -> ' || pg_temp.keys(id), E'\n') from keys0 where k <> pg_temp.keys(id)));
select pg_temp.chk('after: every PDF and cover mark is equal', (select count(*) = 4 and bool_and(m = pg_temp.marks(id)) from keys0));
select pg_temp.chk('after: status, completed_at and updated_at of the books are equal', (select bool_and(o.at = b.updated_at::text and o.status = b.status and o.done is not distinct from b.completed_at::text) from keys0 o join public.books b using (id)));
select pg_temp.chk('after: all 603 pictures of the user over the cap are there', (select count(*) = 603 from public.cover_assets where user_id = :B));
select pg_temp.chk('after: the two new tables are there and empty: no book gets a page by itself',
  (select count(*) = 43 from pg_tables where schemaname = 'public') and (select count(*) = 0 from public.book_aplus) and (select count(*) = 0 from public.book_aplus_history));

-- ── After: the schema ──
select pg_temp.is('after: of the old schema one line is gone, the old source check', (select string_agg(line, E'\n') from (select line from schema0 except select line from pg_temp.schema_lines()) x),
  'constraint cover_assets cover_assets_source_check CHECK ((source = ANY (ARRAY[''upload''::text, ''pdf''::text, ''pixabay''::text, ''unsplash''::text])))');
select pg_temp.is('after: the old tables get the wider check and the cap trigger, and nothing else',
  (select string_agg(line, E'\n' order by line) from (select line from pg_temp.schema_lines() except select line from schema0) x where line !~ '^function ' and line !~ 'book_aplus'),
  'constraint cover_assets cover_assets_source_check CHECK ((source = ANY (ARRAY[''upload''::text, ''pdf''::text, ''pixabay''::text, ''unsplash''::text, ''book''::text])))' || E'\n'
  || 'trigger CREATE TRIGGER cover_assets_cap BEFORE INSERT ON public.cover_assets FOR EACH ROW EXECUTE FUNCTION cover_assets_cap() O');
select pg_temp.is('after: the new functions', (select string_agg(substring(line from '^function ([a-z_]+)'), ', ' order by line) from (select line from pg_temp.schema_lines() except select line from schema0) x where line like 'function %'),
  'aplus_json, aplus_marks_ok, aplus_modules_ok, aplus_picture_ok, aplus_stamp, book_aplus_guard, book_aplus_history_guard, book_aplus_history_spent, book_aplus_history_trim, book_aplus_touch_book, cover_assets_cap');
select pg_temp.is('after: the SECURITY DEFINER functions are the same 10', (select count(*) || ' ' || string_agg(proname, ',' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef), (select '10 ' || v from def0));

-- ── The old saves still work ──
:ASA
select pg_temp.expect('09: an upload', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes, rights_at, origin_book_id, name)
  values ('ac000000-0000-4000-8000-000000000009', 'upload', 'image/png', %L, 10, 10, 10, now(), %L, 'x.png') returning id, created_at$q$, :A || '/assets/ac000000-0000-4000-8000-000000000009.png', :K2), 'OK 1');
select pg_temp.expect('09: a remove', $q$delete from public.cover_assets where id = 'ac000000-0000-4000-8000-000000000009'$q$, 'OK 1');
select pg_temp.expect('09: an autosave', format('update public.cover_designs set bg = ''#000000'' where book_id = %L and rev = 1', :K2), 'OK 1');
select pg_temp.expect('09: a snapshot', format($q$insert into public.cover_design_history (book_id, reason, layers, bg, fmt) select book_id, 'visit', layers, bg, fmt from public.cover_designs where book_id = %L$q$, :K2), 'OK 1');
select pg_temp.expect('09: an export of K1 again', format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_px, height_px) values (%L, 'kindle', public.cover_key(%L), 'typst 0.14.2 · c1', 1600, 2560)$f$, :K1, :K1), 'OK 1');
:ASB
select pg_temp.expect('the user over the cap: a new picture is refused', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes, rights_at)
  values ('bc000000-0000-4000-8000-00000000ffff', 'upload', 'image/png', %L, 10, 10, 10, now())$q$, :B || '/assets/bc000000-0000-4000-8000-00000000ffff.png'), 'P0001 assets_full%');
select pg_temp.chk('…all 603 are still read', (select count(*) = 603 from public.cover_assets));

-- ── A+ on the finished book: no key moves, so no file reads out of date ──
:ASA
select pg_temp.expect('K1 opens A+', format('insert into public.book_aplus (book_id) values (%L)', :K1), 'OK 1');
select pg_temp.expect('K1 saves a page', format($q$update public.book_aplus set modules = '[{"id": "m1", "type": "image_header", "role": "promise", "text": {"heading": "", "body": ""}, "pics": [{"id": "p1", "bg": "#1F3A5F",
  "layers": [{"id": 1, "type": "image", "part": "cover", "look": "flat", "asset": null}], "made": {"template": "promise", "key": "k1"}, "own": null, "alt": "The cover", "prompt": ""}]}]' where book_id = %L and rev = 1$q$, :K1), 'OK 1');
select pg_temp.expect('K1 keeps a snapshot', format('insert into public.book_aplus_history (book_id, reason, modules) select book_id, ''remake'', modules from public.book_aplus where book_id = %L', :K1), 'OK 1');
select pg_temp.chk('K1 is read in one call, with its cover pictures', jsonb_array_length(public.aplus_json(:K1) -> 'assets') = 2 and public.aplus_json(:K1) #>> '{cover,key}' = public.cover_key(:K1), public.aplus_json(:K1) ->> 'assets');
select pg_temp.is('the 4 keys of K1 are byte-equal', pg_temp.keys(:K1), (select k from keys0 where id = :K1));
select pg_temp.is('its files stay current', pg_temp.marks(:K1), (select m from keys0 where id = :K1));
-- A page picture on a 09 cover (for Part 7): the old export guard of 0030 asks the rights time for it.
select pg_temp.expect('a page picture, with and without the rights time', format($q$insert into public.cover_assets (id, source, mime, path, width, height, bytes, rights_at) values
  ('ac000000-0000-4000-8000-0000000000b1', 'book', 'image/png', %L, 1838, 2775, 1000, null), ('ac000000-0000-4000-8000-0000000000b2', 'book', 'image/png', %L, 1838, 2775, 1000, now())$q$,
  :A || '/assets/ac000000-0000-4000-8000-0000000000b1.png', :A || '/assets/ac000000-0000-4000-8000-0000000000b2.png'), 'OK 2');
begin;
select pg_temp.expect('09: the cover uses the one without', $q$update public.cover_designs set layers = '[{"id": 1, "type": "image", "asset": "ac000000-0000-4000-8000-0000000000b1"}]' where book_id = 'b0000000-0000-4000-8000-000000000001'$q$, 'OK 1');
select pg_temp.expect('09: …its export is refused', format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_px, height_px) values (%L, 'kindle', public.cover_key(%L), 'typst 0.14.2 · c1', 1600, 2560)$f$, :K1, :K1), 'P0001 cover_rights%');
select pg_temp.expect('09: the cover uses the one with the rights time', $q$update public.cover_designs set layers = '[{"id": 1, "type": "image", "asset": "ac000000-0000-4000-8000-0000000000b2"}]' where book_id = 'b0000000-0000-4000-8000-000000000001'$q$, 'OK 1');
select pg_temp.expect('09: …its export works', format($f$insert into public.cover_exports (book_id, kind, settings_key, engine, width_px, height_px) values (%L, 'kindle', public.cover_key(%L), 'typst 0.14.2 · c1', 1600, 2560)$f$, :K1, :K1), 'OK 1');
rollback;
select pg_temp.chk('K1 is still completed, with the same date', (select status = 'completed' and completed_at::text = (select done from keys0 where id = :K1) from public.books where id = :K1));
:OWNER
