-- 0040 References (E19 Part 1): the 9th part kind, its constraints and order,
-- the no-text guards, reference_list (F1 cleaning, dedupe, sort, sources only,
-- RLS), part_file_list and book_parts_files, the keys (a citation edit moves
-- them only while the part is on), the export_part_list md5 slot (PDF, EPUB,
-- DOCX marks), the 07 rule part_no_sources, and the rights of every function.
-- The upgrade of old data is t0040_up.sql.
-- Every read of something 0040 adds goes through pg_temp.val, so the file also
-- runs on 0039 and lists its FAILs (tests first).
-- Run: supabase/tests/sql/run.sh t0040.sql
\ir helpers.sql

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set SERVICE 'reset request.jwt.claim.sub; set role service_role;'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set P1 '''e0000000-0000-4000-8000-000000000001'''
\set PB '''e0000000-0000-4000-8000-00000000000b'''
\set BOOK1 '''b0000000-0000-4000-8000-000000000001'''
\set BOOK2 '''b0000000-0000-4000-8000-000000000002'''
\set BOOKB '''b0000000-0000-4000-8000-00000000000b'''
\set EDIT '''a5000000-0000-4000-8000-000000000001'''
\set NOTE '''a5000000-0000-4000-8000-000000000002'''

-- A scalar read as text, or 'ERR <sqlstate> <message>' (a function 0040 adds may be missing).
create function pg_temp.val(q text) returns text language plpgsql as $$
declare r text;
begin
  execute q into r;
  return r;
exception when others then
  return 'ERR ' || sqlstate || ' ' || sqlerrm;
end $$;
create function pg_temp.is(name text, got text, want text) returns text language sql as $$
  select pg_temp.chk(name, got is not distinct from want, got) $$;
create function pg_temp.part(b uuid, k text) returns uuid language sql stable as $$
  select id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.cur(b uuid, k text) returns uuid language sql stable as $$
  select current_version_id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.save(b uuid, k text, t text) returns jsonb language sql as $$
  select public.save_part_version(pg_temp.part(b, k), t, pg_temp.cur(b, k)) $$;
create function pg_temp.refs(b uuid) returns text language sql as $$
  select pg_temp.val(format('select public.reference_list(%L)::text', b)) $$;
create function pg_temp.files(b uuid) returns text language sql stable as $$
  select coalesce(string_agg(kind, ',' order by ord), '') from public.part_file_list(b) $$;
create function pg_temp.keys(b uuid) returns text language sql stable as $$
  select concat_ws('|', public.format_key(b), public.epub_key(b)) $$;
create function pg_temp.onoff(b uuid, on_ boolean) returns text language sql as $$
  select pg_temp.err(format('update public.book_parts set enabled = %L where book_id = %L and kind = %L', on_, b, 'references')) $$;
create function pg_temp.fnrow(f text) returns text language sql stable as $$
  select concat_ws('|', p.prosecdef::text, p.proconfig::text) from pg_proc p where p.oid = to_regprocedure(f) $$;
grant execute on all functions in schema pg_temp to public;

insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.'), (:PB, :B, 'Pen B', null);

-- ── The books trigger (as a signed-in user: no insert policy on book_parts) ──
:ASA
insert into public.books (id, pen_name_id, title) values (:BOOK1, :P1, 'Chair Yoga'), (:BOOK2, :P1, 'Empty Book');
:ASB
insert into public.books (id, pen_name_id, title) values (:BOOKB, :PB, 'B Book');
:OWNER
insert into public.book_briefs (book_id, user_id, trim_size) select id, user_id, '6x9' from public.books;
insert into public.book_formats (book_id, user_id) select id, user_id from public.books;
insert into public.chapters (id, user_id, book_id, position, kind, title) values ('c0000000-0000-4000-8000-000000000001', :A, :BOOK1, 1, 'chapter', 'One');
insert into public.sections (id, user_id, chapter_id, position, title, status) values ('d0000000-0000-4000-8000-000000000001', :A, 'c0000000-0000-4000-8000-000000000001', 1, 'S', 'final');
insert into public.section_versions (id, user_id, section_id, version_no, content, source) values ('f0000000-0000-4000-8000-000000000001', :A, 'd0000000-0000-4000-8000-000000000001', 1, 'Text.', 'manual');
update public.sections set current_version_id = 'f0000000-0000-4000-8000-000000000001' where id = 'd0000000-0000-4000-8000-000000000001';

select pg_temp.chk('every new book has 9 parts',
  (select count(*) = 27 from public.book_parts) and (select bool_and(n = 9) from (select count(*) n from public.book_parts group by book_id) x),
  (select count(*)::text from public.book_parts));
select pg_temp.chk('references: one per book, off, no status, no version, the book''s owner',
  (select count(*) = 3 and bool_and(not p.enabled and p.status is null and p.current_version_id is null and p.user_id = b.user_id)
     from public.book_parts p join public.books b on b.id = p.book_id where p.kind = 'references'));
select pg_temp.chk('the other 8 kinds start as before (text parts Draft; review_request and also_by no status)',
  (select count(*) = 24 and bool_and(case when kind in ('review_request', 'also_by') then status is null else status = 'draft' end)
     from public.book_parts where kind <> 'references'));
select pg_temp.is('part_kind_ord: references is 6, after acknowledgments; About moves to 7; the old order holds',
  (select string_agg(k || '=' || coalesce(public.part_kind_ord(k)::text, '-'), ',' order by o)
     from unnest(array['dedication', 'epigraph', 'foreword', 'preface', 'acknowledgments', 'references',
                       'about_author', 'review_request', 'also_by', 'notes']) with ordinality u(k, o)),
  'dedication=1,epigraph=2,foreword=3,preface=4,acknowledgments=5,references=6,about_author=7,review_request=8,also_by=9,notes=-');
:ASA
select pg_temp.is('book_parts_json: 9 parts, references after acknowledgments, no status',
  (select string_agg(e ->> 'kind' || coalesce(':' || (e ->> 'status'), ''), ',') from jsonb_array_elements(public.book_parts_json(:BOOK1) -> 'parts') e),
  'dedication:draft,epigraph:draft,foreword:draft,preface:draft,acknowledgments:draft,references,about_author:draft,review_request,also_by');

-- ── Constraints ──
select pg_temp.expect('A cannot give references a status', format($q$update public.book_parts set status = 'draft' where id = %L$q$, pg_temp.part(:BOOK1, 'references')), '23514%book_parts_status_kind_check%');
select pg_temp.expect('A can turn references on', format($q$update public.book_parts set enabled = true where id = %L$q$, pg_temp.part(:BOOK1, 'references')), 'OK 1');
select pg_temp.expect('and off', format($q$update public.book_parts set enabled = false where id = %L$q$, pg_temp.part(:BOOK1, 'references')), 'OK 1');
:OWNER
select pg_temp.expect('a 10th kind is refused', format($q$insert into public.book_parts (user_id, book_id, kind) values (%L, %L, 'notes')$q$, :A, :BOOK1), '23514%book_parts_kind_check%');
select pg_temp.expect('a second references row is refused', format($q$insert into public.book_parts (user_id, book_id, kind) values (%L, %L, 'references')$q$, :A, :BOOK1), '23505%');
-- A version on references: made with the triggers off, so only the check is left to refuse it.
set session_replication_role = replica;
insert into public.book_part_versions (id, user_id, part_id, version_no, content, source)
  select '9f000000-0000-4000-8000-000000000001', user_id, id, 1, 'x', 'manual' from public.book_parts where book_id = :BOOK1 and kind = 'references';
select pg_temp.expect('the version check refuses a current version on references',
  format($q$update public.book_parts set current_version_id = '9f000000-0000-4000-8000-000000000001' where id = %L$q$, pg_temp.part(:BOOK1, 'references')),
  '23514%book_parts_version_kind_check%');
delete from public.book_part_versions where id = '9f000000-0000-4000-8000-000000000001';
set session_replication_role = origin;

-- ── No text, no AI (part_lock and the guards) ──
:ASA
select pg_temp.expect('references has no text to save (part_lock)', format($q$select public.save_part_version(%L, 'x', null)$q$, pg_temp.part(:BOOK1, 'references')), '%part_no_text%');
select pg_temp.expect('nor to restore (part_lock)', format($q$select public.restore_part_version(%L, %L, null)$q$, pg_temp.part(:BOOK1, 'references'), gen_random_uuid()), '%part_no_text%');
select pg_temp.expect('no draft on references', format($q$insert into public.book_part_drafts (part_id, content) values (%L, 'x')$q$, pg_temp.part(:BOOK1, 'references')), '%part_no_text%');
:SERVICE
select pg_temp.expect('service: no version on references', format($q$insert into public.book_part_versions (user_id, part_id, version_no, content, source) select user_id, id, 1, 'x', 'manual' from public.book_parts where book_id = %L and kind = 'references'$q$, :BOOK1), '%part_no_text%');
select pg_temp.expect('service: no Improve suggestion on references', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, selection, output) select user_id, book_id, id, 'improve', 'a', 'b' from public.book_parts where book_id = %L and kind = 'references'$q$, :BOOK1), '%part_no_improve%');
select pg_temp.expect('service: no AI first draft on references', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, output, notes) select user_id, book_id, id, 'ai_draft', 'b', '{}' from public.book_parts where book_id = %L and kind = 'references'$q$, :BOOK1), '%part_no_improve%');
:OWNER

-- ── reference_list (F1: cleaned once in SQL; owner (a) dedupe, (b) sort) ──
:ASA
insert into public.research_sources (book_id, kind, body, citation) values
  (:BOOK1, 'source', 'Body.', 'b'),
  (:BOOK1, 'source', 'Body.', 'A'),
  (:BOOK1, 'source', 'Body.', chr(201)),                    -- É
  (:BOOK1, 'source', 'Body.', 'a'),
  (:BOOK1, 'source', 'Body.', 'b'),                         -- the same twice prints once
  (:BOOK1, 'source', 'Body.', '  b  '),                     -- trimmed: the same again
  (:BOOK1, 'source', 'Body.', 'A  B'),
  (:BOOK1, 'source', 'Body.', 'A B'),
  (:BOOK1, 'source', 'Body.', ' A B' || E'\n'),
  (:BOOK1, 'source', 'Body.', 'x' || E'\t' || 'y'),
  (:BOOK1, 'source', 'Body.', 'C' || chr(1) || 'D'),
  (:BOOK1, 'source', 'Body.', 'E' || chr(127) || 'F'),
  (:BOOK1, 'source', 'Body.', 'G' || chr(133) || 'H'),     -- U+0085, a C1 control
  (:BOOK1, 'source', 'Body.', 'Z' || chr(8232) || 'Z'),    -- U+2028, line separator
  (:BOOK1, 'source', 'Body.', E'\r\n'),                     -- only white space: dropped
  (:BOOK1, 'note', 'A note.', 'A note citation');           -- a note is not a source
select pg_temp.is('sorted lower(citation) collate "C", then citation collate "C"; deduped; cleaned',
  pg_temp.refs(:BOOK1), jsonb_build_array('A', 'a', 'A B', 'b', 'C D', 'E F', 'G H', 'x y', 'Z Z', chr(201))::text);
select pg_temp.is('F1: ''A  B'', ''A B'' and '' A B\n'' come out once, as ''A B''',
  pg_temp.val(format($q$select count(*)::text from jsonb_array_elements_text(public.reference_list(%L)) e where e = 'A B'$q$, :BOOK1)), '1');
select pg_temp.is('F1: no control character, no line separator, no double space, no edge space comes out',
  pg_temp.val(format($q$select count(*)::text from jsonb_array_elements_text(public.reference_list(%L)) e
                         where e ~ '[[:cntrl:]]' or e ~ '[\u0080-\u009f\u2028\u2029]' or e like '%%  %%' or e <> btrim(e) or e = ''$q$, :BOOK1)), '0');
select pg_temp.is('a note''s citation is not listed', pg_temp.val(format($q$select (public.reference_list(%L) ? 'A note citation')::text$q$, :BOOK1)), 'false');
select pg_temp.is('the list is strings only', pg_temp.val(format($q$select string_agg(distinct jsonb_typeof(e), ',') from jsonb_array_elements(public.reference_list(%L)) e$q$, :BOOK1)), 'string');
select pg_temp.is('a book with no sources: []', pg_temp.refs(:BOOK2), '[]');
select pg_temp.is('a missing book: []', pg_temp.refs(gen_random_uuid()), '[]');
:ASB
select pg_temp.is('B reads A''s book: [] (RLS)', pg_temp.refs(:BOOK1), '[]');
:ANON
select pg_temp.is('anon cannot run reference_list', left(pg_temp.refs(:BOOK1), 9), 'ERR 42501');
-- F6: lower() runs on the C collation, so it folds A to Z only and a non-ASCII pair sorts by its bytes
-- (live and local the same). chr(201) = E acute capital, chr(233) = e acute small.
:ASB
insert into public.research_sources (book_id, kind, body, citation) values
  (:BOOKB, 'source', 'Body.', chr(233) || 'ab'), (:BOOKB, 'source', 'Body.', chr(201) || 'bc'),
  (:BOOKB, 'source', 'Body.', 'zz'), (:BOOKB, 'source', 'Body.', 'Zz');
select pg_temp.is('F6: a non-ASCII pair sorts by bytes after lower on "C": Zz, zz, then E-acute-bc before e-acute-ab',
  pg_temp.refs(:BOOKB), jsonb_build_array('Zz', 'zz', chr(201) || 'bc', chr(233) || 'ab')::text);
:OWNER
select pg_temp.is('F6: on a column that folds accents (und-x-icu, like a live en_US one) the F6 order is the same',
  pg_temp.val($q$select jsonb_agg(c order by lower(c collate "C"), c collate "C")::text
                   from (values (chr(233) || 'ab' collate "und-x-icu"), (chr(201) || 'bc'), ('zz'), ('Zz')) v(c)$q$),
  jsonb_build_array('Zz', 'zz', chr(201) || 'bc', chr(233) || 'ab')::text);
select pg_temp.is('F6: (the old lower(c) collate "C" would sort the pair the other way there)',
  pg_temp.val($q$select jsonb_agg(c order by lower(c) collate "C", c collate "C")::text
                   from (values (chr(233) || 'ab' collate "und-x-icu"), (chr(201) || 'bc'), ('zz'), ('Zz')) v(c)$q$),
  jsonb_build_array('Zz', 'zz', chr(233) || 'ab', chr(201) || 'bc')::text);
select pg_temp.chk('F6: reference_list sorts by lower(r.citation collate "C"), then r.citation collate "C"',
  coalesce((select prosrc like '%order by lower(r.citation collate "C"), r.citation collate "C")%'
              from pg_proc where oid = to_regprocedure('public.reference_list(uuid)')), false));

-- ── In the file: part_file_list and book_parts_files ──
:ASA
select pg_temp.is('on with no sources: turned on', pg_temp.onoff(:BOOK2, true), 'OK 1');
select pg_temp.is('on with no sources: not in the file', pg_temp.files(:BOOK2), '');
insert into public.research_sources (book_id, kind, body, citation) values (:BOOK2, 'source', 'Body.', 'One source');
select pg_temp.is('on with one source: in the file', pg_temp.files(:BOOK2), 'references');
select pg_temp.chk('in the file with no version', (select version_id is null from public.part_file_list(:BOOK2) where kind = 'references'));
select pg_temp.is('book_parts_files: references with its entries, no text',
  pg_temp.val(format($q$select public.book_parts_files(%L)::text$q$, :BOOK2)),
  '[{"kind": "references", "content": null, "entries": ["One source"], "version_id": null}]');
select pg_temp.is('turned off', pg_temp.onoff(:BOOK2, false), 'OK 1');
select pg_temp.is('off with a source: not in the file', pg_temp.files(:BOOK2), '');
select pg_temp.is('on again', pg_temp.onoff(:BOOK2, true), 'OK 1');
update public.research_sources set citation = E' \t ' where book_id = :BOOK2;
select pg_temp.is('a book with only white-space sources is not in the file', pg_temp.files(:BOOK2), '');
select pg_temp.is('and back off', pg_temp.onoff(:BOOK2, false), 'OK 1');

-- ── Keys: a citation edit moves format_key and epub_key only while the part is on ──
insert into public.research_sources (id, book_id, kind, body, citation) values
  (:EDIT, :BOOK1, 'source', 'Body.', 'Edit me'), (:NOTE, :BOOK1, 'note', 'Note.', 'Note citation');
create temp table v (n text primary key, x text);
grant all on v to public;
insert into v values ('off', pg_temp.keys(:BOOK1));
select pg_temp.chk('the keys exist (format row)', (select x from v where n = 'off') like '%|%');
select pg_temp.is('off: part_key_extra is {} (as before 0040)', public.part_key_extra(:BOOK1)::text, '{}');
update public.research_sources set citation = 'Edit me 2' where id = :EDIT;
select pg_temp.is('off: a citation edit leaves the keys', pg_temp.keys(:BOOK1), (select x from v where n = 'off'));
select pg_temp.is('turned on', pg_temp.onoff(:BOOK1, true), 'OK 1');
insert into v values ('on', pg_temp.keys(:BOOK1));
select pg_temp.chk('on: the keys change', (select x from v where n = 'on') <> (select x from v where n = 'off'));
select pg_temp.is('on: part_key_extra holds the list (and no book_parts entry for references)',
  public.part_key_extra(:BOOK1)::text, pg_temp.val(format($q$select jsonb_build_object('references', public.reference_list(%L))::text$q$, :BOOK1)));
update public.research_sources set citation = 'Edit me 3' where id = :EDIT;
insert into v values ('on2', pg_temp.keys(:BOOK1));
select pg_temp.chk('on: a citation edit changes both keys',
  split_part((select x from v where n = 'on2'), '|', 1) <> split_part((select x from v where n = 'on'), '|', 1)
  and split_part((select x from v where n = 'on2'), '|', 2) <> split_part((select x from v where n = 'on'), '|', 2));
update public.research_sources set citation = '  Edit  me' || E'\t' || '3 ' where id = :EDIT;
select pg_temp.is('on: a white-space-only edit leaves the keys (F1)', pg_temp.keys(:BOOK1), (select x from v where n = 'on2'));
update public.research_sources set citation = 'Note citation 2' where id = :NOTE;
select pg_temp.is('on: a note''s citation edit leaves the keys', pg_temp.keys(:BOOK1), (select x from v where n = 'on2'));
update public.research_sources set body = 'Another body.' where id = :EDIT;
select pg_temp.is('on: a source body edit leaves the keys', pg_temp.keys(:BOOK1), (select x from v where n = 'on2'));
insert into public.research_sources (book_id, kind, body, citation) values (:BOOK1, 'source', 'Body.', 'A');
select pg_temp.is('on: a duplicate citation leaves the keys (owner a)', pg_temp.keys(:BOOK1), (select x from v where n = 'on2'));
select pg_temp.is('turned off', pg_temp.onoff(:BOOK1, false), 'OK 1');
select pg_temp.is('off again: the keys are the first ones', pg_temp.keys(:BOOK1), (select x from v where n = 'off'));
insert into v values ('qc', public.qc_inputs_key(:BOOK1));
select pg_temp.is('turned on', pg_temp.onoff(:BOOK1, true), 'OK 1');
select pg_temp.chk('07: turning references on changes qc_inputs_key', public.qc_inputs_key(:BOOK1) <> (select x from v where n = 'qc'));

-- ── export_part_list: the md5 slot (owner c), PDF, EPUB and DOCX marks ──
select pg_temp.is('export_part_list: [references, md5 of the list]',
  public.export_part_list(:BOOK1, false)::text,
  pg_temp.val(format($q$select jsonb_build_array(jsonb_build_array('references', md5(public.reference_list(%L)::text)))::text$q$, :BOOK1)));
select pg_temp.chk('A writes the acknowledgments and About', (pg_temp.save(:BOOK1, 'acknowledgments', 'Thanks.') ->> 'created') = 'true');
select pg_temp.chk('(About)', (pg_temp.save(:BOOK1, 'about_author', 'About Nora.') ->> 'created') = 'true');
update public.book_parts set enabled = true, status = 'final' where book_id = :BOOK1 and kind in ('acknowledgments', 'about_author');
select pg_temp.is('in the file in book order', pg_temp.files(:BOOK1), 'acknowledgments,references,about_author');
select pg_temp.is('the other slots keep their version id',
  public.export_part_list(:BOOK1, true)::text,
  pg_temp.val(format($q$select jsonb_build_array(jsonb_build_array('acknowledgments', %L::uuid), jsonb_build_array('references', md5(public.reference_list(%L)::text)),
                                                 jsonb_build_array('about_author', %L::uuid))::text$q$,
                     pg_temp.cur(:BOOK1, 'acknowledgments'), :BOOK1, pg_temp.cur(:BOOK1, 'about_author'))));
select pg_temp.expect('A records a PDF', format($q$insert into public.book_exports (book_id, format, include, parts, versions, page_count, settings_key, engine) values (%L, 'pdf', 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}', public.pdf_version_ids(%L), 40, public.format_key(%L), 'typst 0.14.2 · t1')$q$, :BOOK1, :BOOK1, :BOOK1), 'OK 1');
select pg_temp.expect('an EPUB', format($q$insert into public.book_exports (book_id, format, include, parts, versions, settings_key, engine) values (%L, 'epub', 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}', public.pdf_version_ids(%L), public.epub_key(%L), 'epub3 · e1')$q$, :BOOK1, :BOOK1, :BOOK1), 'OK 1');
select pg_temp.expect('and a DOCX without About', format($q$insert into public.book_exports (book_id, format, include, parts, versions) values (%L, 'docx', 'final', '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true, "about": false}', public.pdf_version_ids(%L))$q$, :BOOK1, :BOOK1), 'OK 1');
select pg_temp.chk('the snapshots keep the md5 slot (PDF, EPUB with About; DOCX without)',
  (select bool_and(snapshot -> 'book_parts' = public.export_part_list(:BOOK1, format <> 'docx')) and count(*) = 3 from public.book_exports where book_id = :BOOK1)
  and (select e ->> 1 from public.book_exports x, jsonb_array_elements(x.snapshot -> 'book_parts') e
        where x.book_id = :BOOK1 and x.format = 'docx' and e ->> 0 = 'references')
      = pg_temp.val(format($q$select md5(public.reference_list(%L)::text)$q$, :BOOK1)));
select pg_temp.chk('all three are current',
  not (select changed from public.pdf_marks(:BOOK1)) and not (select changed from public.epub_marks(:BOOK1))
  and not (select changed from public.export_badges() where book_id = :BOOK1));
update public.research_sources set citation = 'Edit me 4' where id = :EDIT;
select pg_temp.chk('a citation edit marks the PDF, the EPUB and the DOCX (owner c)',
  (select changed from public.pdf_marks(:BOOK1)) and (select changed from public.epub_marks(:BOOK1))
  and (select changed from public.export_badges() where book_id = :BOOK1));
update public.research_sources set citation = '  Edit  me' || E'\t' || '3 ' where id = :EDIT;
select pg_temp.chk('the citation put back: all three current again',
  not (select changed from public.pdf_marks(:BOOK1)) and not (select changed from public.epub_marks(:BOOK1))
  and not (select changed from public.export_badges() where book_id = :BOOK1));
select pg_temp.is('turned off', pg_temp.onoff(:BOOK1, false), 'OK 1');
select pg_temp.chk('off: all three are marked (the part left the file)',
  (select changed from public.pdf_marks(:BOOK1)) and (select changed from public.epub_marks(:BOOK1))
  and (select changed from public.export_badges() where book_id = :BOOK1));
select pg_temp.is('off: no references slot', public.export_part_list(:BOOK1, true)::text,
  jsonb_build_array(jsonb_build_array('acknowledgments', pg_temp.cur(:BOOK1, 'acknowledgments')), jsonb_build_array('about_author', pg_temp.cur(:BOOK1, 'about_author')))::text);

-- ── 07: part_no_sources ──
select pg_temp.is('part_no_sources is a rule id', pg_temp.val($q$select public.qc_rule_ok('part_no_sources')::text$q$), 'true');
select pg_temp.chk('the old ids stay', public.qc_rule_ok('part_empty') and public.qc_rule_ok('part_not_final') and public.qc_rule_ok('part_blanks') and public.qc_rule_ok('emoji'));
select pg_temp.expect('part_no_sources has no Mark as OK', format($q$insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, 'part_no_sources', 'k', 'l')$q$, :BOOK1), '23514%qc_dismissed_rule_check%');
select pg_temp.expect('nor the other part rules', format($q$insert into public.qc_dismissed (book_id, rule, issue_key, label) select %L, r, 'k', 'l' from unnest(array['part_empty', 'part_not_final', 'part_blanks']) r$q$, :BOOK1), '23514%');
select pg_temp.expect('another rule can still be marked as OK', format($q$insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, 'emoji', 'k', 'l')$q$, :BOOK1), 'OK 1');
select pg_temp.expect('07: a run with a part_no_sources item is saved', format($q$insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style) values (%L, public.qc_versions(%L), public.qc_inputs_key(%L), %L, 1, 1, 'classic')$q$,
  :BOOK1, :BOOK1, :BOOK1, jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('g', 1, 'rule', 'part_no_sources', 'key', pg_temp.part(:BOOK1, 'references')::text || '|none', 'section_id', null, 'version_id', null, 'start', null, 'end', null,
                       'message', 'References is on, but your book has no sources in 02 Research.', 'quote', '')),
    'more', '{}'::jsonb, 'sources', '[]'::jsonb, 'notes', jsonb_build_object('unsaved', 0, 'running', 0))), 'OK 1');

-- ── Deletes ──
:OWNER
delete from public.books where id = :BOOK2;
select pg_temp.chk('a book delete takes its references row', not exists (select 1 from public.book_parts where book_id = :BOOK2));

-- ── Rights: invoker, search_path '', grants as the 0035 helpers ──
select pg_temp.is('reference_list: invoker, search_path ""', pg_temp.fnrow('public.reference_list(uuid)'), 'false|{"search_path=\"\""}');
select pg_temp.chk('reference_list: stable, sql, returns jsonb, one input (the book id)',
  (select provolatile = 's' and prolang = (select oid from pg_language where lanname = 'sql') and prorettype = 'jsonb'::regtype
          and pg_get_function_identity_arguments(oid) = 'p_book_id uuid'
     from pg_proc where oid = to_regprocedure('public.reference_list(uuid)')));
select pg_temp.chk('reference_list: execute for authenticated, not anon, not public',
  coalesce(has_function_privilege('authenticated', to_regprocedure('public.reference_list(uuid)'), 'execute')
           and not has_function_privilege('anon', to_regprocedure('public.reference_list(uuid)'), 'execute')
           and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a where p.oid = to_regprocedure('public.reference_list(uuid)') and a.grantee = 0), false));
select pg_temp.chk('the replaced functions keep their rights (invoker but the parts trigger; search_path "")',
  (select bool_and(pg_temp.fnrow(f) = case when f = 'public.books_create_parts()' then 'true' else 'false' end || '|{"search_path=\"\""}')
     from unnest(array['public.part_kind_ord(text)', 'public.books_create_parts()', 'public.book_part_versions_guard()',
                       'public.book_part_drafts_guard()', 'public.part_suggestions_guard()', 'public.part_lock(uuid)',
                       'public.part_file_list(uuid)', 'public.book_parts_files(uuid)', 'public.part_key_extra(uuid)',
                       'public.export_part_list(uuid,boolean)', 'public.qc_rule_ok(text)']) f),
  (select string_agg(f || '=' || coalesce(pg_temp.fnrow(f), '-'), ', ')
     from unnest(array['public.part_kind_ord(text)', 'public.books_create_parts()', 'public.part_file_list(uuid)']) f));
select pg_temp.chk('the helpers keep their grants (authenticated yes, anon no)',
  (select bool_and(has_function_privilege('authenticated', f::regprocedure, 'execute') and not has_function_privilege('anon', f::regprocedure, 'execute'))
     from unnest(array['public.part_kind_ord(text)', 'public.part_lock(uuid)', 'public.part_file_list(uuid)', 'public.book_parts_files(uuid)',
                       'public.part_key_extra(uuid)', 'public.export_part_list(uuid,boolean)', 'public.qc_rule_ok(text)']) f));
select pg_temp.chk('the triggers stay closed to API roles',
  (select bool_and(not has_function_privilege(r, f::regprocedure, 'execute'))
     from unnest(array['public.books_create_parts()', 'public.book_part_versions_guard()', 'public.book_part_drafts_guard()', 'public.part_suggestions_guard()']) f,
          unnest(array['anon', 'authenticated']) r));
select pg_temp.chk('reference_list takes no limit or budget input (only p_book_id)',
  coalesce((select pg_get_function_identity_arguments(oid) !~* '(limit|budget|cap|max|count)' from pg_proc where oid = to_regprocedure('public.reference_list(uuid)')), false));
