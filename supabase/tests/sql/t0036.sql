-- 0036 part drafts (E18 Part 1): the source and suggestion checks, the
-- guards, apply_part_draft (each kind and pick, every refusal, P-2 empty
-- check, R4 Final to Draft), apply_part_suggestion refusing ai_draft and
-- still applying every Improve action, cross-user, grants, no new SECURITY
-- DEFINER, and the 07 rule id part_blanks.
-- Run: supabase/tests/sql/run.sh t0036.sql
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
\set BOOK3 '''b0000000-0000-4000-8000-000000000003'''
\set BOOK4 '''b0000000-0000-4000-8000-000000000004'''
\set BOOKB '''b0000000-0000-4000-8000-00000000000b'''
-- Suggestion ids
\set S_PRE '''99000000-0000-4000-8000-000000000001'''
\set S_ACK '''99000000-0000-4000-8000-000000000002'''
\set S_DED1 '''99000000-0000-4000-8000-000000000003'''
\set S_DED2 '''99000000-0000-4000-8000-000000000004'''
\set S_DED3 '''99000000-0000-4000-8000-000000000005'''
\set S_TEXT '''99000000-0000-4000-8000-000000000006'''
\set S_TYPED '''99000000-0000-4000-8000-000000000007'''
\set S_OFF '''99000000-0000-4000-8000-000000000008'''
\set S_OLD '''99000000-0000-4000-8000-000000000009'''
\set S_IMP '''99000000-0000-4000-8000-00000000000a'''
\set S_BLANKBASE '''99000000-0000-4000-8000-00000000000b'''
\set S_B '''99000000-0000-4000-8000-0000000000bb'''

create function pg_temp.part(b uuid, k text) returns uuid language sql stable as $$
  select id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.cur(b uuid, k text) returns uuid language sql stable as $$
  select current_version_id from public.book_parts where book_id = b and kind = k $$;
create function pg_temp.save(b uuid, k text, t text) returns jsonb language sql as $$
  select public.save_part_version(pg_temp.part(b, k), t, pg_temp.cur(b, k)) $$;
-- A first-draft suggestion, as the server writes it (P-1).
create function pg_temp.draft(sid uuid, b uuid, k text, o text, n jsonb default '{}') returns void language sql as $$
  insert into public.part_suggestions (id, user_id, book_id, part_id, action, selection, output, notes)
  select sid, p.user_id, p.book_id, p.id, 'ai_draft', '', o, n from public.book_parts p where p.book_id = b and p.kind = k $$;
-- Accepts an Improve suggestion the way the browser does: the passage replaced in the current text.
create function pg_temp.apply_sug(sid uuid) returns jsonb language plpgsql as $$
declare s public.part_suggestions; v public.book_part_versions;
begin
  select * into s from public.part_suggestions where id = sid;
  select x.* into v from public.book_parts p join public.book_part_versions x on x.id = p.current_version_id where p.id = s.part_id;
  return public.apply_part_suggestion(sid, v.id, replace(v.content, s.selection, s.output));
end $$;
-- The version count of a part (read as the caller).
create function pg_temp.nver(b uuid, k text) returns bigint language sql stable as $$
  select count(*) from public.book_part_versions where part_id = pg_temp.part(b, k) $$;
grant execute on all functions in schema pg_temp to public;

insert into auth.users values (:A), (:B);
insert into public.pen_names (id, user_id, name, bio_text) values
  (:P1, :A, 'Nora Hale', 'Nora teaches chair yoga.'), (:PB, :B, 'Pen B', 'B bio.');
:ASA
insert into public.books (id, pen_name_id, title) values
  (:BOOK1, :P1, 'Chair Yoga'), (:BOOK2, :P1, 'Second'), (:BOOK3, :P1, 'Third'), (:BOOK4, :P1, 'Fourth');
update public.book_parts set enabled = true
 where book_id in (:BOOK1, :BOOK2, :BOOK3) and kind in ('preface', 'dedication', 'acknowledgments', 'foreword', 'about_author');
:ASB
insert into public.books (id, pen_name_id, title) values (:BOOKB, :PB, 'B Book');
update public.book_parts set enabled = true where book_id = :BOOKB;
:OWNER

-- ── 1. Checks ──
select pg_temp.chk('the source check takes ai_draft and keeps the 9 old sources',
  (select pg_get_constraintdef(oid) like '%''ai_draft''%' and pg_get_constraintdef(oid) like '%''custom''%' and pg_get_constraintdef(oid) like '%''bio_copy''%'
     from pg_constraint where conname = 'book_part_versions_source_check'));
select pg_temp.expect('the source check still refuses an unknown source', format($q$insert into public.book_part_versions (user_id, part_id, version_no, content, source) values (%L, %L, 90, 'x', 'ai')$q$, :A, pg_temp.part(:BOOK4, 'preface')), '23514%book_part_versions_source_check%');
select pg_temp.chk('the action check takes ai_draft', (select pg_get_constraintdef(oid) like '%''ai_draft''%' from pg_constraint where conname = 'part_suggestions_action_check'));
:SERVICE
select pg_temp.expect('service: an unknown action is refused', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, selection, output) values (%L, %L, %L, 'draft', 'a', 'b')$q$, :A, :BOOK1, pg_temp.part(:BOOK1, 'preface')), '23514%part_suggestions_action_check%');
select pg_temp.expect('service: an Improve action with an empty selection is refused', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, selection, output) values (%L, %L, %L, 'improve', '', 'b')$q$, :A, :BOOK1, pg_temp.part(:BOOK1, 'preface')), '23514%part_suggestions_selection_check%');
select pg_temp.expect('service: a first draft with a non-empty selection is refused', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, selection, output) values (%L, %L, %L, 'ai_draft', 'x', 'b')$q$, :A, :BOOK1, pg_temp.part(:BOOK1, 'preface')), '23514%part_suggestions_selection_check%');
select pg_temp.expect('service: a selection over 15,000 is still refused', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, selection, output) values (%L, %L, %L, 'improve', repeat('a', 15001), 'b')$q$, :A, :BOOK1, pg_temp.part(:BOOK1, 'preface')), '23514%part_suggestions_selection_check%');

-- ── 2. part_suggestions_guard ──
select pg_temp.expect('service: a first draft for the preface (empty selection, no ideas)', $q$select pg_temp.draft('99000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'preface', E'This book is for you.\n\n[Add one sentence about your own experience with the topic.]')$q$, 'OK 1');
select pg_temp.expect('service: a first draft for the acknowledgments', $q$select pg_temp.draft('99000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'acknowledgments', 'Thank you to [name] for [what they did].')$q$, 'OK 1');
select pg_temp.expect('service: no first draft for the ' || k, format($q$select pg_temp.draft(gen_random_uuid(), %L, %L, 'x')$q$, :BOOK1, k), '%part_no_draft%')
  from unnest(array['foreword', 'about_author']) k;
select pg_temp.expect('service: no AI at all for the ' || k, format($q$select pg_temp.draft(gen_random_uuid(), %L, %L, 'x')$q$, :BOOK1, k), '%part_no_improve%')
  from unnest(array['epigraph', 'review_request', 'also_by']) k;
select pg_temp.expect('service: a dedication draft needs its ideas: ' || t.name, format($q$select pg_temp.draft(gen_random_uuid(), %L, 'dedication', 'x', %L)$q$, :BOOK1, t.notes), '%draft_ideas%')
  from (values ('none', '{}'::jsonb), ('not an array', '{"ideas": "a"}'), ('2 ideas', '{"ideas": ["a", "b"]}'),
               ('4 ideas', '{"ideas": ["a", "b", "c", "d"]}'), ('a blank idea', E'{"ideas": ["a", " \\n ", "c"]}'),
               ('an empty idea', '{"ideas": ["a", "", "c"]}'), ('a number', '{"ideas": ["a", 2, "c"]}'), ('a null', '{"ideas": ["a", null, "c"]}')) t(name, notes);
select pg_temp.expect('service: a dedication draft with 3 ideas (output = the lines joined, P-1)', format($q$select pg_temp.draft(%L, %L, 'dedication', E'For the first.\nFor the second.\nFor the third.', '{"ideas": ["For the first.", "For the second.", "For the third."]}')$q$, :S_DED1, :BOOK1), 'OK 1');
select pg_temp.expect('service: dedication drafts for books 2 and 3', format($q$select pg_temp.draft(%L, %L, 'dedication', 'x', '{"ideas": ["Two one.", "Two two.", "Two three."]}'), pg_temp.draft(%L, %L, 'dedication', 'x', '{"ideas": ["Three one.", "Three two.", "Three three."]}')$q$, :S_DED2, :BOOK2, :S_DED3, :BOOK3), 'OK 1');
select pg_temp.expect('service: a draft for user B on A''s part is refused', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, selection, output) values (%L, %L, %L, 'ai_draft', '', 'x')$q$, :B, :BOOK1, pg_temp.part(:BOOK1, 'preface')), '%suggestion_owner%');
select pg_temp.expect('service: a draft cannot be moved to a foreword', format($q$update public.part_suggestions set part_id = %L where id = %L$q$, pg_temp.part(:BOOK1, 'foreword'), :S_ACK), '%part_no_draft%');
select pg_temp.expect('service: a dedication draft cannot lose its ideas', format($q$update public.part_suggestions set notes = '{}' where id = %L$q$, :S_DED1), '%draft_ideas%');
:ASA
select pg_temp.expect('A cannot insert a first draft', format($q$insert into public.part_suggestions (user_id, book_id, part_id, action, selection, output) values (%L, %L, %L, 'ai_draft', '', 'x')$q$, :A, :BOOK1, pg_temp.part(:BOOK1, 'preface')), '42501%');
select pg_temp.expect('A cannot change a draft''s text', format($q$update public.part_suggestions set output = 'Mine.' where id = %L$q$, :S_PRE), '%suggestions_server_only%');

-- ── 3. book_part_versions_guard ──
select pg_temp.expect('A cannot insert an ai_draft version by hand', format($q$insert into public.book_part_versions (part_id, version_no, content, source) values (%L, 50, 'x', 'ai_draft')$q$, pg_temp.part(:BOOK1, 'foreword')), '42501%part_versions_rpc_only%');
select pg_temp.expect('not under the save flag (kdp.part_write)', format($q$select set_config('kdp.part_write', 'on', false); insert into public.book_part_versions (part_id, version_no, content, source) values (%L, 50, 'x', 'ai_draft')$q$, pg_temp.part(:BOOK1, 'foreword')), '42501%part_versions_rpc_only%');
select pg_temp.expect('not under the Improve flag (kdp.part_suggestion_apply)', format($q$select set_config('kdp.part_suggestion_apply', 'on', false); insert into public.book_part_versions (part_id, version_no, content, source) values (%L, 50, 'x', 'ai_draft')$q$, pg_temp.part(:BOOK1, 'foreword')), '42501%part_versions_rpc_only%');
select pg_temp.expect('the draft flag does not open the Improve sources', format($q$select set_config('kdp.part_draft_apply', 'on', false); insert into public.book_part_versions (part_id, version_no, content, source) values (%L, 50, 'x', 'improve')$q$, pg_temp.part(:BOOK1, 'foreword')), '42501%part_versions_rpc_only%');
select pg_temp.expect('nor manual', format($q$select set_config('kdp.part_draft_apply', 'on', false); insert into public.book_part_versions (part_id, version_no, content, source) values (%L, 50, 'x', 'manual')$q$, pg_temp.part(:BOOK1, 'foreword')), '42501%part_versions_rpc_only%');
select set_config('kdp.part_write', '', false), set_config('kdp.part_suggestion_apply', '', false), set_config('kdp.part_draft_apply', '', false) \g /dev/null
select pg_temp.chk('the refused message names apply_part_draft()', pg_temp.err(format($q$insert into public.book_part_versions (part_id, version_no, content, source) values (%L, 50, 'x', 'ai_draft')$q$, pg_temp.part(:BOOK1, 'foreword'))) like '%apply_part_draft()%');

-- ── 4. apply_part_draft: happy paths ──
-- Preface: no version yet, no draft row, status Draft.
select pg_temp.chk('the preface is empty and Draft before Accept', (select current_version_id is null and status = 'draft' from public.book_parts where id = pg_temp.part(:BOOK1, 'preface')));
select public.apply_part_draft(:S_PRE) as r_pre \gset
select pg_temp.chk('preface: returns exactly id, version_no, word_count, source',
  (select array_agg(k order by k) = array['id', 'source', 'version_no', 'word_count'] from jsonb_object_keys(:'r_pre'::jsonb) k), :'r_pre');
select pg_temp.chk('preface: v1, source ai_draft, the server text, current, Draft, word count',
  (select v.id::text = :'r_pre'::jsonb ->> 'id' and v.version_no = 1 and (:'r_pre'::jsonb ->> 'version_no')::int = 1
          and v.source = 'ai_draft' and :'r_pre'::jsonb ->> 'source' = 'ai_draft'
          and v.content = E'This book is for you.\n\n[Add one sentence about your own experience with the topic.]'
          and v.word_count = public.md_word_count(v.content) and (:'r_pre'::jsonb ->> 'word_count')::int = v.word_count
          and p.status = 'draft' and v.user_id = :A
     from public.book_parts p join public.book_part_versions v on v.id = p.current_version_id where p.id = pg_temp.part(:BOOK1, 'preface')));
select pg_temp.chk('preface: the suggestion is used and linked to the version',
  (select s.used_at is not null and s.version_id::text = :'r_pre'::jsonb ->> 'id' from public.part_suggestions s where s.id = :S_PRE));
select pg_temp.expect('preface: only once', format($q$select public.apply_part_draft(%L)$q$, :S_PRE), '%suggestion_used%');

-- Acknowledgments: a blank current version, a blank draft row, status Final (R4).
-- (One save per statement: pg_temp.cur is STABLE and sees the statement's snapshot.)
select pg_temp.chk('acknowledgments: text', (pg_temp.save(:BOOK1, 'acknowledgments', 'Old thanks.') ->> 'created') = 'true');
select pg_temp.chk('acknowledgments: cleared to a blank version', (pg_temp.save(:BOOK1, 'acknowledgments', E'  \n ') ->> 'created') = 'true');
insert into public.book_part_drafts (part_id, content, base_version_id) values (pg_temp.part(:BOOK1, 'acknowledgments'), E' \t', pg_temp.cur(:BOOK1, 'acknowledgments'));
update public.book_parts set status = 'final' where id = pg_temp.part(:BOOK1, 'acknowledgments');
select public.apply_part_draft(:S_ACK) as r_ack \gset
select pg_temp.chk('acknowledgments: v3 ai_draft over a blank version, current, an empty Final goes back to Draft (R4)',
  (select v.version_no = 3 and v.source = 'ai_draft' and v.content = 'Thank you to [name] for [what they did].' and p.status = 'draft'
     from public.book_parts p join public.book_part_versions v on v.id = p.current_version_id where p.id = pg_temp.part(:BOOK1, 'acknowledgments')), :'r_ack');
select pg_temp.chk('acknowledgments: the blank draft row is gone', not exists (select 1 from public.book_part_drafts where part_id = pg_temp.part(:BOOK1, 'acknowledgments')));
select pg_temp.chk('acknowledgments: the old versions are kept (never overwrite)', pg_temp.nver(:BOOK1, 'acknowledgments') = 3);

-- Dedication: each pick takes that idea from the server row, never the output.
select pg_temp.expect('dedication pick 2', format($q$select public.apply_part_draft(%L, 2)$q$, :S_DED1), 'OK 1');
select pg_temp.expect('dedication pick 1', format($q$select public.apply_part_draft(%L, 1)$q$, :S_DED2), 'OK 1');
select pg_temp.expect('dedication pick 3', format($q$select public.apply_part_draft(%L, 3)$q$, :S_DED3), 'OK 1');
select pg_temp.chk('each dedication holds its picked idea, source ai_draft',
  (select string_agg(v.content, '|' order by b.title) = 'For the second.|Two one.|Three three.' and bool_and(v.source = 'ai_draft')
     from public.books b join public.book_parts p on p.book_id = b.id and p.kind = 'dedication'
     join public.book_part_versions v on v.id = p.current_version_id where b.id in (:BOOK1, :BOOK2, :BOOK3)),
  (select string_agg(v.content, '|' order by b.title) from public.books b join public.book_parts p on p.book_id = b.id and p.kind = 'dedication'
     join public.book_part_versions v on v.id = p.current_version_id where b.id in (:BOOK1, :BOOK2, :BOOK3)));

-- ── 5. apply_part_draft: refusals (nothing is written) ──
:ASA
select pg_temp.chk('book 2 preface has text', (pg_temp.save(:BOOK2, 'preface', 'Hello there.') ->> 'created') = 'true');
select pg_temp.chk('book 3 preface: text', (pg_temp.save(:BOOK3, 'preface', 'Gone.') ->> 'created') = 'true');
select pg_temp.chk('book 3 preface: cleared to an empty version ('''')', (pg_temp.save(:BOOK3, 'preface', '') ->> 'created') = 'true');
insert into public.book_part_drafts (part_id, content, base_version_id) values (pg_temp.part(:BOOK3, 'preface'), 'I am typing', pg_temp.cur(:BOOK3, 'preface'));
select pg_temp.chk('book 2 acknowledgments: nothing saved, only typed text', pg_temp.cur(:BOOK2, 'acknowledgments') is null);
insert into public.book_part_drafts (part_id, content) values (pg_temp.part(:BOOK2, 'acknowledgments'), 'Typed thanks');
:SERVICE
select pg_temp.draft(:S_TEXT, :BOOK2, 'preface', 'Draft.'), pg_temp.draft(:S_TYPED, :BOOK3, 'preface', 'Draft.'),
       pg_temp.draft('99000000-0000-4000-8000-00000000000c', :BOOK2, 'acknowledgments', 'Draft.'),
       pg_temp.draft(:S_OFF, :BOOK4, 'preface', 'Draft.'), pg_temp.draft(:S_OLD, :BOOK2, 'dedication', 'x', '{"ideas": ["a", "b", "c"]}') \g /dev/null
-- Book 4's dedication (turned on below): an empty one for the pick checks.
select pg_temp.draft('99000000-0000-4000-8000-00000000000d', :BOOK4, 'dedication', 'x', '{"ideas": ["a", "b", "c"]}') \g /dev/null
insert into public.part_suggestions (id, user_id, book_id, part_id, action, base_version_id, selection, output) values
  (:S_IMP, :A, :BOOK2, pg_temp.part(:BOOK2, 'preface'), 'improve', pg_temp.cur(:BOOK2, 'preface'), 'Hello there.', 'Hello.');
:OWNER
update public.part_suggestions set created_at = now() - interval '61 minutes' where id = :S_OLD;
update public.book_parts set enabled = true where book_id = :BOOK4 and kind = 'dedication';
:ASA
select pg_temp.expect('part_not_empty: the preface has text', format($q$select public.apply_part_draft(%L)$q$, :S_TEXT), 'P0001 part_not_empty%');
select pg_temp.expect('part_not_empty: a blank version but typed text in the draft', format($q$select public.apply_part_draft(%L)$q$, :S_TYPED), 'P0001 part_not_empty%');
select pg_temp.expect('part_not_empty: no version but typed text in the draft', $q$select public.apply_part_draft('99000000-0000-4000-8000-00000000000c')$q$, 'P0001 part_not_empty%');
select pg_temp.expect('part_off: the part is off', format($q$select public.apply_part_draft(%L)$q$, :S_OFF), 'P0001 part_off%');
select pg_temp.expect('suggestion_expired: older than 1 hour', format($q$select public.apply_part_draft(%L, 1)$q$, :S_OLD), 'P0001 suggestion_expired%');
select pg_temp.expect('bad_pick: dedication with ' || coalesce(n::text, 'no pick'), format($q$select public.apply_part_draft('99000000-0000-4000-8000-00000000000d', %s)$q$, coalesce(n::text, 'null')), '22023 bad_pick%')
  from unnest(array[null, 0, 4, -1]::int[]) n;
:SERVICE
select pg_temp.draft('99000000-0000-4000-8000-00000000000e', :BOOK3, 'acknowledgments', 'Draft.') \g /dev/null
:ASA
select pg_temp.expect('bad_pick: an acknowledgments draft takes no pick', $q$select public.apply_part_draft('99000000-0000-4000-8000-00000000000e', 1)$q$, '22023 bad_pick%');
select pg_temp.expect('wrong kind of suggestion: an Improve suggestion is not a draft', format($q$select public.apply_part_draft(%L)$q$, :S_IMP), 'P0001 suggestion_mismatch%');
select pg_temp.expect('a missing suggestion', $q$select public.apply_part_draft('99000000-0000-4000-8000-0000000000ff')$q$, 'P0002 suggestion_not_found%');
select pg_temp.expect('a null id', $q$select public.apply_part_draft(null)$q$, 'P0002 suggestion_not_found%');
select pg_temp.chk('after the refusals: no new version, no draft used',
  pg_temp.nver(:BOOK2, 'preface') = 1 and pg_temp.nver(:BOOK3, 'preface') = 2 and pg_temp.nver(:BOOK2, 'acknowledgments') = 0
  and pg_temp.nver(:BOOK4, 'preface') = 0 and pg_temp.nver(:BOOK4, 'dedication') = 0 and pg_temp.nver(:BOOK3, 'acknowledgments') = 0
  and not exists (select 1 from public.part_suggestions where id in (:S_TEXT, :S_TYPED, :S_OFF, :S_OLD, :S_IMP,
                  '99000000-0000-4000-8000-00000000000c', '99000000-0000-4000-8000-00000000000d', '99000000-0000-4000-8000-00000000000e') and used_at is not null));
select pg_temp.chk('after the refusals: typed text is kept', (select count(*) = 2 from public.book_part_drafts
  where part_id in (pg_temp.part(:BOOK3, 'preface'), pg_temp.part(:BOOK2, 'acknowledgments'))));
select pg_temp.expect('the empty acknowledgments draft still works with no pick', $q$select public.apply_part_draft('99000000-0000-4000-8000-00000000000e')$q$, 'OK 1');
select pg_temp.expect('the empty dedication draft still works with pick 1', $q$select public.apply_part_draft('99000000-0000-4000-8000-00000000000d', 1)$q$, 'OK 1');

-- ── 6. apply_part_suggestion refuses ai_draft ──
-- Book 3 preface: its current version is ''. With selection '', step 6 of 0035
-- passes for full_text = output, so only the E18 line stops this.
:ASA
delete from public.book_part_drafts where part_id = pg_temp.part(:BOOK3, 'preface');
:SERVICE
select pg_temp.draft(:S_BLANKBASE, :BOOK3, 'preface', 'Sneaky draft.') \g /dev/null
:ASA
select pg_temp.expect('apply_part_suggestion refuses a first draft (blank base, full text = output)',
  format($q$select public.apply_part_suggestion(%L, %L, 'Sneaky draft.')$q$, :S_BLANKBASE, pg_temp.cur(:BOOK3, 'preface')), 'P0001 suggestion_mismatch%apply_part_draft()%');
select pg_temp.expect('apply_part_suggestion refuses an used first draft the same way', format($q$select public.apply_part_suggestion(%L, %L, 'x')$q$, :S_PRE, pg_temp.cur(:BOOK1, 'preface')), 'P0001 suggestion_mismatch%');
select pg_temp.chk('nothing was written', pg_temp.nver(:BOOK3, 'preface') = 2
  and (select used_at is null from public.part_suggestions where id = :S_BLANKBASE));

-- ── 7. Every 0035 Improve action still applies as before ──
select pg_temp.chk('the foreword text', (pg_temp.save(:BOOK1, 'foreword', 'Alpha one. Bravo two. Charlie three. Delta four. Echo five. Foxtrot six.') ->> 'created') = 'true');
:OWNER
select current_version_id as fwv from public.book_parts where id = pg_temp.part(:BOOK1, 'foreword') \gset
:SERVICE
insert into public.part_suggestions (id, user_id, book_id, part_id, action, instruction, base_version_id, selection, output)
select ('98000000-0000-4000-8000-00000000000' || t.n)::uuid, :A, :BOOK1, pg_temp.part(:BOOK1, 'foreword'), t.action,
       case when t.action = 'custom' then 'Use digits.' end, :'fwv', t.sel, t.out
  from (values (1, 'edit_format', 'Alpha one.', 'Alpha 1.'), (2, 'improve', 'Bravo two.', 'Bravo 2.'),
               (3, 'expand', 'Charlie three.', 'Charlie three, and more.'), (4, 'shorten', 'Delta four.', 'D4.'),
               (5, 'humanize', 'Echo five.', 'Echo, five.'), (6, 'custom', 'Foxtrot six.', 'Foxtrot 6.')) t(n, action, sel, out);
:ASA
select pg_temp.chk('Improve action ' || t.action || ' still applies: source = the action, status kept',
  (select r ->> 'source' = t.action and r ?& array['id', 'version_no', 'word_count', 'created_at', 'source']
     from pg_temp.apply_sug(('98000000-0000-4000-8000-00000000000' || t.n)::uuid) r))
  from (values (1, 'edit_format'), (2, 'improve'), (3, 'expand'), (4, 'shorten'), (5, 'humanize'), (6, 'custom')) t(n, action);
select pg_temp.chk('the foreword after 6 applies: v7, every passage replaced, status Draft',
  (select v.version_no = 7 and v.content = 'Alpha 1. Bravo 2. Charlie three, and more. D4. Echo, five. Foxtrot 6.' and p.status = 'draft'
     from public.book_parts p join public.book_part_versions v on v.id = p.current_version_id where p.id = pg_temp.part(:BOOK1, 'foreword')));
select pg_temp.expect('an Improve suggestion still applies through apply_part_suggestion only once', $q$select pg_temp.apply_sug('98000000-0000-4000-8000-000000000001')$q$, '%suggestion_used%');

-- ── 8. Cross-user ──
:SERVICE
select pg_temp.draft(:S_B, :BOOKB, 'preface', 'B draft.') \g /dev/null
select pg_temp.draft('99000000-0000-4000-8000-0000000000a1', :BOOK4, 'acknowledgments', 'A draft.') \g /dev/null
:OWNER
update public.book_parts set enabled = true where book_id = :BOOK4 and kind = 'acknowledgments';
:ASA
select pg_temp.expect('A cannot apply B''s draft', format($q$select public.apply_part_draft(%L)$q$, :S_B), 'P0002 suggestion_not_found%');
select pg_temp.chk('A cannot see B''s draft', not exists (select 1 from public.part_suggestions where id = :S_B));
:ASB
select pg_temp.expect('B cannot apply A''s draft', $q$select public.apply_part_draft('99000000-0000-4000-8000-0000000000a1')$q$, 'P0002 suggestion_not_found%');
select pg_temp.chk('B sees only B''s suggestions', (select bool_and(user_id = :B) and count(*) = 1 from public.part_suggestions));
:OWNER
select pg_temp.chk('B''s attempt changed nothing on A''s part', pg_temp.nver(:BOOK4, 'acknowledgments') = 0
  and (select used_at is null from public.part_suggestions where id = '99000000-0000-4000-8000-0000000000a1'));
:ASB
select pg_temp.expect('B applies B''s own draft', format($q$select public.apply_part_draft(%L)$q$, :S_B), 'OK 1');
:ANON
select pg_temp.expect('anon cannot run apply_part_draft', format($q$select public.apply_part_draft(%L)$q$, :S_B), '42501%');
:OWNER

-- ── 9. Grants, definer, inputs ──
select pg_temp.chk('apply_part_draft: authenticated yes, anon and public no',
  has_function_privilege('authenticated', 'public.apply_part_draft(uuid,int)', 'execute')
  and not has_function_privilege('anon', 'public.apply_part_draft(uuid,int)', 'execute')
  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a where p.oid = 'public.apply_part_draft(uuid,int)'::regprocedure and a.grantee = 0));
select pg_temp.chk('apply_part_draft: SECURITY INVOKER, search_path pinned, returns jsonb',
  (select not prosecdef and proconfig = array['search_path=""'] and prorettype = 'jsonb'::regtype from pg_proc where oid = 'public.apply_part_draft(uuid,int)'::regprocedure));
select pg_temp.chk('apply_part_draft takes only the suggestion id and the pick (no limit or budget input)',
  (select proargnames = array['p_suggestion_id', 'p_pick'] and pronargdefaults = 1 from pg_proc where oid = 'public.apply_part_draft(uuid,int)'::regprocedure));
select pg_temp.chk('no new SECURITY DEFINER: still the 10 of 0035',
  (select count(*) = 10 from pg_proc where pronamespace = 'public'::regnamespace and prosecdef),
  (select string_agg(proname, ',' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef));
select pg_temp.chk('the replaced functions keep SECURITY INVOKER and search_path',
  (select bool_and(not prosecdef and proconfig = array['search_path=""']) from pg_proc
    where oid in ('public.part_suggestions_guard()'::regprocedure, 'public.book_part_versions_guard()'::regprocedure,
                  'public.apply_part_suggestion(uuid,uuid,text)'::regprocedure, 'public.qc_rule_ok(text)'::regprocedure)));
select pg_temp.chk('the replaced trigger functions stay closed to anon and authenticated',
  not has_function_privilege('anon', 'public.part_suggestions_guard()', 'execute') and not has_function_privilege('authenticated', 'public.part_suggestions_guard()', 'execute')
  and not has_function_privilege('anon', 'public.book_part_versions_guard()', 'execute') and not has_function_privilege('authenticated', 'public.book_part_versions_guard()', 'execute'));
select pg_temp.chk('apply_part_suggestion and qc_rule_ok keep their grants',
  has_function_privilege('authenticated', 'public.apply_part_suggestion(uuid,uuid,text)', 'execute') and not has_function_privilege('anon', 'public.apply_part_suggestion(uuid,uuid,text)', 'execute')
  and has_function_privilege('authenticated', 'public.qc_rule_ok(text)', 'execute') and not has_function_privilege('anon', 'public.qc_rule_ok(text)', 'execute'));
select pg_temp.chk('every replaced function says E18 in its comment',
  (select bool_and(obj_description(oid, 'pg_proc') like '%E18%') from pg_proc
    where oid in ('public.part_suggestions_guard()'::regprocedure, 'public.book_part_versions_guard()'::regprocedure,
                  'public.apply_part_suggestion(uuid,uuid,text)'::regprocedure, 'public.qc_rule_ok(text)'::regprocedure,
                  'public.apply_part_draft(uuid,int)'::regprocedure)));

-- ── 10. 07: part_blanks ──
select pg_temp.chk('part_blanks is a rule id; the old ids stay', public.qc_rule_ok('part_blanks') and public.qc_rule_ok('part_empty')
  and public.qc_rule_ok('part_not_final') and public.qc_rule_ok('emoji') and not public.qc_rule_ok('part_blank'));
:ASA
select pg_temp.expect('part_blanks has no Mark as OK', format($q$insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, 'part_blanks', 'k', 'l')$q$, :BOOK1), '23514%qc_dismissed_rule_check%');
select pg_temp.expect('nor part_empty, part_not_final (0035): ' || r, format($q$insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, %L, 'k', 'l')$q$, :BOOK1, r), '23514%')
  from unnest(array['part_empty', 'part_not_final']) r;
select pg_temp.expect('another rule can still be marked as OK', format($q$insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, 'emoji', 'k', 'l')$q$, :BOOK1), 'OK 1');
select pg_temp.expect('promise_drift can still be marked as OK', format($q$insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, 'promise_drift', 'k2', 'l')$q$, :BOOK1), 'OK 1');
:OWNER
insert into public.book_formats (book_id, user_id) values (:BOOK1, :A);
-- A run needs at least one section version (qc_runs_versions_check), as t0035.
insert into public.chapters (id, user_id, book_id, position, kind, title) values ('c0000000-0000-4000-8000-000000000001', :A, :BOOK1, 1, 'chapter', 'One');
insert into public.sections (id, user_id, chapter_id, position, title, status) values ('d0000000-0000-4000-8000-000000000001', :A, 'c0000000-0000-4000-8000-000000000001', 1, 'S', 'final');
insert into public.section_versions (id, user_id, section_id, version_no, content, source) values ('f0000000-0000-4000-8000-000000000001', :A, 'd0000000-0000-4000-8000-000000000001', 1, 'Text.', 'manual');
update public.sections set current_version_id = 'f0000000-0000-4000-8000-000000000001' where id = 'd0000000-0000-4000-8000-000000000001';
:ASA
select pg_temp.expect('07: a run with a part_blanks item (group 4) is saved', format($q$insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style) values (%L, public.qc_versions(%L), public.qc_inputs_key(%L), %L, 1, 1, 'classic')$q$,
  :BOOK1, :BOOK1, :BOOK1, jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('g', 4, 'rule', 'part_blanks', 'key', pg_temp.part(:BOOK1, 'preface')::text || '|' || pg_temp.cur(:BOOK1, 'preface')::text, 'section_id', null, 'version_id', null, 'start', null, 'end', null, 'message', 'Preface has 1 blank to fill.', 'quote', '')),
    'more', '{}'::jsonb, 'sources', '[]'::jsonb, 'notes', jsonb_build_object('unsaved', 0, 'running', 0))), 'OK 1');
select pg_temp.expect('07: an unknown part rule is still refused', format($q$insert into public.qc_runs (book_id, versions, inputs_key, results, sections, words, style) values (%L, public.qc_versions(%L), public.qc_inputs_key(%L), %L, 1, 1, 'classic')$q$,
  :BOOK1, :BOOK1, :BOOK1, jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('g', 4, 'rule', 'part_blank', 'key', pg_temp.part(:BOOK1, 'preface')::text || '|none', 'section_id', null, 'version_id', null, 'start', null, 'end', null, 'message', 'x', 'quote', '')),
    'more', '{}'::jsonb, 'sources', '[]'::jsonb, 'notes', jsonb_build_object('unsaved', 0, 'running', 0))), '23514%qc_runs_results_shape_check%');
:OWNER
