-- 0045 (v4 Create image, Part 1): a figure line is not words, md_figure_count, write_join after a figure,
-- outline_json figures and draft_figures, metadata_json ai.figures_ai, the 6 figure rules of 07 and which of
-- them have Mark as OK.
-- Plan: docs/reviews/2026-12-23-v4-create-image-plan.md, "0045 word count", Part 1.
-- The word cases are tests/fixtures/figure-words.json, shared with tests/word-count.test.js.
-- The upgrade of old data, and old against new side by side, is t0045_up.sql.
-- Every read of something 0045 changes goes through pg_temp.val, so the file also runs on 0044 and lists its FAILs
-- (tests first). A name that starts with "same:" is a rule 0045 must NOT change: it passes on 0044 too.
-- Run from the repo root: supabase/tests/sql/run.sh t0045.sql
\ir helpers.sql
\set fx `cat "$(git rev-parse --show-toplevel)/tests/fixtures/figure-words.json"`
select set_config('kdp.fx', :'fx', false) is not null as fx_loaded \gset

\set A '''00000000-0000-4000-8000-00000000000a'''
\set B '''00000000-0000-4000-8000-00000000000b'''
\set ASA 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000a'';'
\set ASB 'set role authenticated; set request.jwt.claim.sub = ''00000000-0000-4000-8000-00000000000b'';'
\set ANON 'reset request.jwt.claim.sub; set role anon;'
\set SERVICE 'reset request.jwt.claim.sub; set role service_role;'
\set OWNER 'reset role; reset request.jwt.claim.sub;'
\set K1 '''b0000000-0000-4000-8000-000000000001'''
\set K2 '''b0000000-0000-4000-8000-000000000002'''
\set KB '''b0000000-0000-4000-8000-00000000000b'''
\set S1 '''d0000000-0000-4000-8000-000000000001'''
\set S2 '''d0000000-0000-4000-8000-000000000002'''
\set S3 '''d0000000-0000-4000-8000-000000000003'''
\set S4 '''d0000000-0000-4000-8000-000000000004'''
\set S5 '''d0000000-0000-4000-8000-000000000005'''
\set S6 '''d0000000-0000-4000-8000-000000000006'''
\set R1 '''f0000000-0000-4000-8000-000000000001'''

-- A scalar read as text, or 'ERR <sqlstate> <message>' (a function 0045 adds may be missing).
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
create function pg_temp.words(t text) returns text language sql as $$ select pg_temp.val(format('select public.md_word_count(%L)::text', t)) $$;
create function pg_temp.figs(t text) returns text language sql as $$ select pg_temp.val(format('select public.md_figure_count(%L)::text', t)) $$;
create function pg_temp.figs(t text, o text) returns text language sql as $$ select pg_temp.val(format('select public.md_figure_count(%L, %L)::text', t, o)) $$;
create function pg_temp.fx(k text) returns table (n bigint, c jsonb) language sql as $$
  select o, e from jsonb_array_elements(current_setting('kdp.fx')::jsonb -> k) with ordinality x(e, o) $$;
create function pg_temp.fnrow(f text) returns text language sql stable as $$
  select concat_ws(' | ', case when p.prosecdef then 'definer' else 'invoker' end, p.proconfig::text, p.provolatile::text, p.prorettype::regtype::text,
                   'anon ' || has_function_privilege('anon', p.oid, 'execute'), 'user ' || has_function_privilege('authenticated', p.oid, 'execute'),
                   'server ' || has_function_privilege('service_role', p.oid, 'execute'),
                   'everyone ' || (p.proacl is null or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)))
    from pg_proc p where p.oid = to_regprocedure('public.' || f) $$;
-- One section of outline_json.
create function pg_temp.osec(b uuid, s uuid) returns jsonb language sql stable as $$
  select e from jsonb_array_elements(public.outline_json(b)) c, jsonb_array_elements(c -> 'sections') e where e ->> 'id' = s::text $$;
create function pg_temp.pair(b uuid, s uuid) returns text language sql stable as $$
  select coalesce((x -> 'figures')::text, '-') || ',' || coalesce((x -> 'draft_figures')::text, '-') || ' words ' || (x ->> 'words') || ',' || coalesce(x ->> 'draft_words', 'null')
    from pg_temp.osec(b, s) x $$;
create function pg_temp.current_text(s uuid) returns text language sql security definer as $$
  select v.content from public.sections x join public.section_versions v on v.id = x.current_version_id where x.id = s $$;
create function pg_temp.cur(s uuid) returns uuid language sql security definer as $$ select current_version_id from public.sections where id = s $$;
grant execute on all functions in schema pg_temp to public;

-- ── 1. The schema ──
select pg_temp.is('md_figure_count: invoker, search_path empty, immutable, not for anon or everyone', pg_temp.fnrow('md_figure_count(text,text)'),
  'invoker | {"search_path=\"\""} | i | integer | anon false | user true | server true | everyone false');
select pg_temp.is('md_figure_count: one version', (select count(*)::text from pg_proc where pronamespace = 'public'::regnamespace and proname = 'md_figure_count'), '1');
select pg_temp.is('md_figure_count: it has a comment', (obj_description(to_regprocedure('public.md_figure_count(text,text)'), 'pg_proc') like 'v4 0045:%')::text, 'true');
select pg_temp.is('same: ' || f || ': its rights, search_path and volatility', pg_temp.fnrow(f), want)
  from (values
    ('md_word_count(text)', 'invoker | {"search_path=\"\""} | i | integer | anon true | user true | server true | everyone true'),
    ('write_join(text,text)', 'invoker | {"search_path=\"\""} | i | text | anon false | user false | server true | everyone false'),
    ('outline_json(uuid)', 'invoker | {"search_path=\"\""} | s | jsonb | anon false | user true | server true | everyone false'),
    ('metadata_json(uuid)', 'invoker | {"search_path=\"\""} | s | jsonb | anon false | user true | server true | everyone false'),
    ('qc_rule_ok(text)', 'invoker | {"search_path=\"\""} | i | boolean | anon false | user true | server true | everyone false')) v(f, want);
select pg_temp.is('same: one version of each replaced function', (select count(*)::text from pg_proc where pronamespace = 'public'::regnamespace
  and proname in ('md_word_count', 'write_join', 'outline_json', 'metadata_json', 'qc_rule_ok')), '5');
select pg_temp.is('43 tables, 175 functions (one new), 10 definers, 124 policies, 89 triggers', (select concat_ws(' ',
  (select count(*) from pg_tables where schemaname = 'public'),
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'),
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef),
  (select count(*) from pg_policies where schemaname = 'public'),
  (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal))), '43 175 10 124 89');

-- ── 2. Words and figures, case by case ──
select pg_temp.is('same: words, no figure: ' || (c ->> 'name'), pg_temp.words(c ->> 'text'), c ->> 'words') from pg_temp.fx('plain') order by n;
select pg_temp.is('same: words, null', pg_temp.words(null), '0');
select pg_temp.is('same: words, not a figure line: ' || (c ->> 'name'), pg_temp.words(c ->> 'text'), c ->> 'words') from pg_temp.fx('not_figures') order by n;
select pg_temp.is('words, figure: ' || (c ->> 'name'), pg_temp.words(c ->> 'text'), c ->> 'words') from pg_temp.fx('figures') order by n;
select pg_temp.is('figures: ' || (c ->> 'name'), pg_temp.figs(c ->> 'text') || ' ' || pg_temp.figs(c ->> 'text', 'a'), (c ->> 'figures') || ' ' || (c ->> 'ai')) from pg_temp.fx('figures') order by n;
select pg_temp.is('no figures: every text without a figure line counts 0', (select string_agg(distinct pg_temp.figs(c ->> 'text') || pg_temp.figs(c ->> 'text', 'a'), ',')
  from (select c from pg_temp.fx('plain') union all select c from pg_temp.fx('not_figures')) x), '00');
select pg_temp.is('figures: null text', pg_temp.figs(null) || pg_temp.figs(null, 'a'), '00');
select pg_temp.is('figures: a null origin counts all', pg_temp.figs(E'{{figure:a.x}}\n{{figure:m.x}}', null), '2');
select pg_temp.is('figures: origin m', pg_temp.figs(E'{{figure:a.x}}\n{{figure:m.x}}', 'm'), '1');
select pg_temp.is('figures: the origin is a value, never a pattern (' || o || ')', pg_temp.figs(E'{{figure:a.x}}\n{{figure:m.x}}', o), '0')
  from unnest(array['.', '[a-z]', 'a|m', 'am', 'A', '', '%', '\w', 'a)(']) o;

-- ── 3. Long and hostile text ──
select pg_temp.is('100,000 characters: 16,662 words and one figure in the middle', pg_temp.words(t) || ' ' || pg_temp.figs(t) || ' ' || char_length(t), '16662 1 99997')
  from (select repeat('abcde ', 8331) || E'\n{{figure:a.eyJ2IjoxfQ}}\n' || repeat('fghij ', 8331) as t) x;
select pg_temp.is('100,000 characters: one figure line fills the text', pg_temp.words(t) || ' ' || pg_temp.figs(t) || ' ' || char_length(t), '0 1 100000')
  from (select '{{figure:a.' || repeat('A', 99987) || '}}' as t) x;
select pg_temp.is('100,000 characters: 6,666 figure lines', pg_temp.words(t) || ' ' || pg_temp.figs(t, 'a') || ' ' || char_length(t), '0 6666 99990')
  from (select repeat(E'{{figure:a.x}}\n', 6666) as t) x;
create function pg_temp.hostile() returns table (name text, t text) language sql as $$
  select * from (values
    ('spaces only', repeat(' ', 100000)),
    ('spaces, then a word', repeat(' ', 99999) || 'x'),
    ('lines of spaces', repeat(repeat(' ', 99) || E'\n', 1000)),
    ('opening braces', repeat('{', 100000)),
    ('the start of a token, again and again', repeat('{{figure:a.', 9090)),
    ('the start of a token on every line', repeat(E'{{figure:a.\n', 8333)),
    ('a token that never ends', '{{figure:a.' || repeat('A', 99989)),
    ('a token with one closing brace', '{{figure:a.' || repeat('A', 99988) || '}'),
    ('a long token with a word after it', '{{figure:a.' || repeat('A', 99900) || '}} x'),
    ('a token, many spaces, then a word', '{{figure:a.x}}' || repeat(' ', 99985) || 'x'),
    ('many spaces, a token, many spaces, a word', repeat(' ', 49000) || '{{figure:a.x}}' || repeat(' ', 36000) || 'x'),
    ('tokens on one line', repeat('{{figure:a.x}} ', 6666)),
    ('one letter on every line', repeat(E'a\n', 50000))) v(name, t) $$;
create function pg_temp.fast(q text) returns text language plpgsql as $$
declare t0 timestamptz := clock_timestamp(); r text; ms numeric;
begin
  execute q into r;
  ms := extract(epoch from clock_timestamp() - t0) * 1000;
  return case when ms < 1000 then 'fast' else round(ms) || ' ms' end;
exception when others then
  return 'ERR ' || sqlstate || ' ' || sqlerrm;
end $$;
select pg_temp.is('hostile, md_figure_count under a second: ' || name, pg_temp.fast(format('select public.md_figure_count(%L, ''a'')', t)), 'fast') from pg_temp.hostile();
select pg_temp.is('same: hostile, md_word_count under a second: ' || name, pg_temp.fast(format('select public.md_word_count(%L)', t)), 'fast') from pg_temp.hostile();
select pg_temp.is('same: hostile, write_join under a second: ' || name, pg_temp.fast(format('select public.write_join(%L, ''New text.'')', t)), 'fast') from pg_temp.hostile();
select pg_temp.is('hostile: none of them is a figure line, and one is no exception', (select string_agg(distinct pg_temp.figs(t), ',') from pg_temp.hostile()), '0');

-- ── 4. write_join ──
create function pg_temp.join(b text, a text) returns text language sql as $$ select pg_temp.val(format('select public.write_join(%L, %L)', b, a)) $$;
select pg_temp.is('join: after a figure, a new paragraph', pg_temp.join(E'Sit tall.\n\n{{figure:a.eyJ2IjoxfQ}}', 'Now breathe.'), E'Sit tall.\n\n{{figure:a.eyJ2IjoxfQ}}\n\nNow breathe.');
select pg_temp.is('join: after a figure made by hand', pg_temp.join('{{figure:m.eyJ2IjoxfQ}}', 'Now breathe.'), E'{{figure:m.eyJ2IjoxfQ}}\n\nNow breathe.');
select pg_temp.is('join: line ends and spaces after the figure go', pg_temp.join(E'{{figure:a.eyJ2IjoxfQ}} \t\n\n', E'\nNow breathe.\n'), E'{{figure:a.eyJ2IjoxfQ}}\n\nNow breathe.');
select pg_temp.is('join: spaces before the figure', pg_temp.join(E'Sit.\n  {{figure:a.eyJ2IjoxfQ}}', 'Now breathe.'), E'Sit.\n  {{figure:a.eyJ2IjoxfQ}}\n\nNow breathe.');
select pg_temp.is('join: two figures at the end', pg_temp.join(E'{{figure:a.x}}\n\n{{figure:m.x}}', 'Now.'), E'{{figure:a.x}}\n\n{{figure:m.x}}\n\nNow.');
select pg_temp.is('join: the figure is still a figure line after it, and the words are right', pg_temp.figs(j) || ' ' || pg_temp.words(j), '1 4')
  from (select pg_temp.join(E'Sit tall.\n\n{{figure:a.eyJ2IjoxfQ}}', 'Now breathe.') as j) x;
select pg_temp.is('same: join: a token at the end of a sentence is mid-sentence', pg_temp.join('See {{figure:a.x}}', 'here.'), 'See {{figure:a.x}} here.');
select pg_temp.is('same: join: a broken token is mid-sentence', pg_temp.join('{{figure:a.x', 'y'), '{{figure:a.x y');
select pg_temp.is('same: join: text under a figure decides, not the figure', pg_temp.join(E'{{figure:a.x}}\n\nLift your shoulders toward', 'your ears.'), E'{{figure:a.x}}\n\nLift your shoulders toward your ears.');
select pg_temp.is('same: join: nothing to add keeps the text as it is', pg_temp.join(E'{{figure:a.x}}\n', '  '), E'{{figure:a.x}}\n');
select pg_temp.is('same: join: nothing before it', pg_temp.join(' ', 'Now.'), 'Now.');

-- ── 5. A book of A: Introduction, a chapter with 4 sections, Conclusion ──
insert into auth.users values (:A), (:B);
insert into public.books (id, user_id, title) values (:K1, :A, 'Chair Yoga'), (:K2, :A, 'Empty Book'), (:KB, :B, 'B Book');
insert into public.chapters (id, user_id, book_id, position, kind, title) values
  ('c0000000-0000-4000-8000-000000000001', :A, :K1, 1, 'intro', 'Introduction'), ('c0000000-0000-4000-8000-000000000002', :A, :K1, 2, 'chapter', 'One'),
  ('c0000000-0000-4000-8000-000000000003', :A, :K1, 3, 'conclusion', 'Conclusion');
insert into public.sections (id, user_id, chapter_id, position, title) values
  (:S1, :A, 'c0000000-0000-4000-8000-000000000001', 1, 'Welcome'), (:S2, :A, 'c0000000-0000-4000-8000-000000000002', 1, 'Two versions and a draft'),
  (:S3, :A, 'c0000000-0000-4000-8000-000000000002', 2, 'A draft only'), (:S4, :A, 'c0000000-0000-4000-8000-000000000002', 3, 'Nothing'),
  (:S5, :A, 'c0000000-0000-4000-8000-000000000002', 4, 'Text only'), (:S6, :A, 'c0000000-0000-4000-8000-000000000003', 1, 'Goodbye');
create function pg_temp.save(s uuid, t text) returns text language sql as $$
  select pg_temp.val(format('select (public.save_version(%L, %L, %L) ->> ''word_count'')', s, t, pg_temp.cur(s))) $$;
grant execute on all functions in schema pg_temp to public;
:ASA
select pg_temp.is('save: Introduction, 1 AI and 1 made by hand: 2 words', pg_temp.save(:S1, E'Sit tall.\n\n{{figure:a.x}}\n\n{{figure:m.x}}'), '2');
select pg_temp.is('save: the first version of section 2, 1 AI figure', pg_temp.save(:S2, E'One.\n\n{{figure:a.x}}'), '1');
select pg_temp.is('save: its second version, 2 AI and 1 made by hand', pg_temp.save(:S2, E'{{figure:a.x}}\n\nOne two three.\n\n{{figure:m.x}}\n\n{{figure:a.x}}'), '3');
select pg_temp.is('same: save: text only', pg_temp.save(:S5, 'Sit tall. Breathe.'), '3');
select pg_temp.is('save: Conclusion, an AI figure alone is writing with 0 words', pg_temp.save(:S6, '{{figure:a.x}}'), '0');
select pg_temp.is('same: the text is kept byte for byte', pg_temp.current_text(:S2), E'{{figure:a.x}}\n\nOne two three.\n\n{{figure:m.x}}\n\n{{figure:a.x}}');
insert into public.section_drafts (section_id, content, base_version_id) values
  (:S2, E'{{figure:m.x}}\n\nOne two.', pg_temp.cur(:S2)), (:S3, E'{{figure:a.x}}\n{{figure:a.x}}\nDraft words here.', null);

select pg_temp.is('outline_json: figures, draft_figures: ' || name, pg_temp.pair(:K1, s::uuid), want) from (values
  ('Introduction', :S1, '2,null words 2,null'), ('the current version, and its draft', :S2, '3,1 words 3,2'), ('a draft only', :S3, '0,2 words 0,3'),
  ('an empty section', :S4, '0,null words 0,null'), ('text only', :S5, '0,null words 3,null'), ('Conclusion', :S6, '1,null words 0,null')) v(name, s, want);
select pg_temp.is('outline_json: each section has the 13 old keys and the 2 new ones', (select string_agg(distinct (select string_agg(k, ',' order by k) from jsonb_object_keys(e) k), ' / ')
  from jsonb_array_elements(public.outline_json(:K1)) c, jsonb_array_elements(c -> 'sections') e),
  'current_version_id,draft_at,draft_figures,draft_words,figures,has_draft,has_writing,id,needs_review,position,status,title,version_at,word_target,words');
select pg_temp.is('outline_json: the new keys are numbers', (select string_agg(distinct jsonb_typeof(e -> 'figures'), ',') from jsonb_array_elements(public.outline_json(:K1)) c, jsonb_array_elements(c -> 'sections') e), 'number');
select pg_temp.is('same: outline_json: a figure alone is writing', pg_temp.osec(:K1, :S6) ->> 'has_writing', 'true');
select pg_temp.is('same: outline_json: a book without chapters', public.outline_json(:K2)::text, '[]');

select pg_temp.is('metadata_json: figures_ai counts AI figures of the current versions only (1 + 2 + 1)', public.metadata_json(:K1) #>> '{ai,figures_ai}', '4');
select pg_temp.is('metadata_json: an empty book has 0', public.metadata_json(:K2) #>> '{ai,figures_ai}', '0');
select pg_temp.is('metadata_json: the ai keys', (select string_agg(k, ',' order by k) from jsonb_object_keys(public.metadata_json(:K1) -> 'ai') k), 'back_cover_ai,figures_ai,parts_ai,sections,sections_ai');
select pg_temp.is('same: metadata_json: the other ai answers', ((public.metadata_json(:K1) -> 'ai') - 'figures_ai')::text, '{"sections": 6, "sections_ai": 0, "parts_ai": 0, "back_cover_ai": false}'::jsonb::text);

-- ── 6. Another user, and nobody ──
select pg_temp.is('same: A reads the counts', (jsonb_array_length(public.outline_json(:K1)) || ' ' || (public.metadata_json(:K1) is not null)), '3 true');
:ASB
select pg_temp.is('same: B: outline_json of A''s book is empty', public.outline_json(:K1)::text, '[]');
select pg_temp.is('same: B: metadata_json of A''s book is null', public.metadata_json(:K1)::text, null);
select pg_temp.is('B: counting the figures of A''s versions and drafts finds no row', pg_temp.val('select coalesce(sum(public.md_figure_count(content)), 0) || '' '' || count(*) from public.section_versions') || ' / '
  || pg_temp.val('select coalesce(sum(public.md_figure_count(content)), 0) || '' '' || count(*) from public.section_drafts'), '0 0 / 0 0');
select pg_temp.is('B: own book: 0 figures', public.metadata_json(:KB) #>> '{ai,figures_ai}', '0');
:ANON
select pg_temp.expect('anon cannot run md_figure_count', 'select public.md_figure_count(''x'')', '42501%');
select pg_temp.expect('same: anon cannot run ' || f, format('select public.%s(%L)', f, :K1), '42501%') from unnest(array['outline_json', 'metadata_json']) f;
:OWNER

-- ── 7. Generate after a figure, through the real run ──
:SERVICE
select public.section_run_begin(:A, :K1, :S6, :R1, pg_temp.cur(:S6), 5000, 'm') is not null as begun \gset
select public.section_run_finish(:R1, E'\nNow breathe out.\n', false, 'complete', 'ok', true, 10, 10, false) as fin \gset
:OWNER
select pg_temp.is('Generate: the figure is kept and the new text is its own paragraph', pg_temp.current_text(:S6), E'{{figure:a.x}}\n\nNow breathe out.');
select pg_temp.is('Generate: the reply counts the words only', :'fin'::jsonb ->> 'word_count', '3');
:ASA
select pg_temp.is('Generate: outline_json has the figure and the words', pg_temp.pair(:K1, :S6), '1,null words 3,null');
:OWNER
select pg_temp.is('same: the 100,000 cut keeps or drops a figure whole', pg_temp.val(format('select right(public.write_cut(%L || E''\n\n{{figure:a.'' || repeat(''A'', 100) || ''}}'', 100000), 12)', repeat('word ', 19990))), 'rd word word');

-- ── 8. 07: the 6 rules, and Mark as OK for 3 of them ──
\set RULES 'array[''figure_no_source'', ''figure_empty_label'', ''figure_alt'', ''figure_label_long'', ''figure_many'', ''figure_unreadable'']'
select pg_temp.is(r || ' is a rule id', public.qc_rule_ok(r)::text, 'true') from unnest(:RULES) r;
select pg_temp.is(r || ' may be in a saved 07 run', public.qc_item_ok(jsonb_build_object('g', 5, 'rule', r, 'key', 'k', 'message', 'M', 'quote', '', 'section_id', null, 'version_id', null, 'start', null, 'end', null))::text, 'true') from unnest(:RULES) r;
select pg_temp.is('same: the 29 old ids stay', (select count(*) || ' ' || bool_and(public.qc_rule_ok(r)) from unnest(array[
  'not_final', 'no_text', 'needs_review', 'chapter_review', 'under_target', 'stopped_run', 'cut_off', 'verify_mark', 'number_no_source', 'source_not_named',
  'same_sentence', 'same_sentence_here', 'same_paragraph', 'overused_word', 'chapter_missing', 'section_number', 'preview', 'leftover', 'two_spellings', 'us_uk',
  'web_link', 'emoji', 'missing_char', 'length', 'disclaimer', 'part_empty', 'part_not_final', 'part_blanks', 'part_no_sources']) r), '29 true');
select pg_temp.is('same: not a rule id: ' || coalesce(r, 'null'), public.qc_rule_ok(r)::text, 'false') from unnest(array['figure', 'figure_', 'figure_many ', 'FIGURE_ALT', 'figure_picture', 'promise_drift', '', null]) r;
create function pg_temp.mark(b uuid, r text, k text) returns text language sql as $$
  select pg_temp.err(format('insert into public.qc_dismissed (book_id, rule, issue_key, label) values (%L, %L, %L, ''L'')', b, r, k)) $$;
grant execute on all functions in schema pg_temp to public;
:ASA
select pg_temp.is('A marks as OK: ' || r, pg_temp.mark(:K1, r, 'k'), 'OK 1') from unnest(array['figure_no_source', 'figure_label_long', 'figure_many']) r;
select pg_temp.chk('same: a direct call cannot mark as OK: ' || r, got like '23514%qc_dismissed_rule_check%', got)
  from unnest(array['figure_empty_label', 'figure_alt', 'figure_unreadable', 'part_empty', 'part_not_final', 'part_blanks', 'part_no_sources', 'nope']) r, lateral (select pg_temp.mark(:K1, r, 'k') as got) x;
select pg_temp.is('same: A marks as OK an old rule and promise_drift', pg_temp.mark(:K1, 'emoji', 'k') || pg_temp.mark(:K1, 'promise_drift', 'k'), 'OK 1OK 1');
select pg_temp.expect('same: a marked row cannot be changed into another rule', format('update public.qc_dismissed set rule = ''figure_alt'' where book_id = %L', :K1), '42501%');
:ASB
select pg_temp.chk('same: B cannot mark a figure of A''s book', got like '42501%', got) from pg_temp.mark(:K1, 'emoji', 'k2') got;
select pg_temp.is('same: B sees no mark of A', (select count(*)::text from public.qc_dismissed), '0');
:OWNER
select pg_temp.is('A''s marks: 3 figure rules and 2 old ones', (select string_agg(rule, ',' order by rule) from public.qc_dismissed), 'emoji,figure_label_long,figure_many,figure_no_source,promise_drift');
