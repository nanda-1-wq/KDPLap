-- 0045_figures.sql (v4 Create image, Part 1: figures inside a section's text).
-- Plan: docs/reviews/2026-12-23-v4-create-image-plan.md, decision 1, "0045 word count", Part 1.
--
-- A figure is one line of the text, a paragraph of its own, with no spaces in it:
--   {{figure:<origin>.<base64url of JSON>}}
-- The origin is one letter: a = AI suggested the words, m = made by hand. SQL reads
-- the line and the letter only, never the JSON. A token inside a sentence, a list
-- item or a heading is not a figure line, and stays a word as today.
--
-- 1. md_word_count (0020): a figure line is not words. With no figure line in a
--    text the new step changes nothing, so the count is the count of 0020.
-- 2. md_figure_count (new): the figure lines of a text, all or of one origin.
-- 3. write_join (0020): a figure line at the end of a text ends a paragraph, so
--    Generate never glues its text onto a figure.
-- 4. outline_json (0018): + figures (current version) and draft_figures (null
--    without a draft), for the figure numbers of 06.
-- 5. metadata_json (0042): + ai.figures_ai, the figures with origin a in the
--    current versions. 10 says it next to the other AI facts.
-- 6. qc_rule_ok (0040) and the qc_dismissed check: + the 6 figure rules of 07.
--    Mark as OK is for figure_no_source, figure_label_long and figure_many only
--    (owner Q4). The check refuses the other three, also for a direct call.
--
-- Every other line of the five bodies is as it was. "create or replace" keeps
-- their SECURITY INVOKER, EXECUTE rights and comments. No table, policy, trigger
-- or saved row changes. Saved word counts are not made again: no saved text has
-- a figure before this. The check is validated on the saved marks, and every old
-- rule passes it as before.
-- No begin or commit here: the apply wraps the file.
--
-- Not checked against the live database. Built and tested on a local
-- Postgres 18 with 0001 to 0044 (43 public tables, 174 functions).

-- ---------------------------------------------------------------------------
-- 1. md_word_count: a figure line is not words (0020 body otherwise)
-- ---------------------------------------------------------------------------
create or replace function public.md_word_count(t text)
returns int
language sql
immutable
set search_path = ''
as $$
  select count(*)::int
    from regexp_split_to_table(
           replace(regexp_replace(replace(regexp_replace(coalesce(t, ''), '^[ \t]*\{\{figure:[a-z]\.[A-Za-z0-9_-]+\}\}[ \t]*$', '', 'gn'), -- v4 0045
                                          '[Verify: no source]', ' '),
                                  '^[ \t]*(#{1,6}|[-+]|[0-9]{1,9}[.)])[ \t]+', '', 'gn'), '*', ''),
           '[ \t\n\r\f\v]+') w
   where w <> '';
$$;

-- ---------------------------------------------------------------------------
-- 2. md_figure_count: the figure lines (the pattern of md_word_count)
-- ---------------------------------------------------------------------------
-- p_origin is compared with the letter that was read. It is never part of a pattern.
create function public.md_figure_count(t text, p_origin text default null)
returns int
language sql
immutable
set search_path = ''
as $$
  select count(*)::int
    from regexp_matches(coalesce(t, ''), '^[ \t]*\{\{figure:([a-z])\.[A-Za-z0-9_-]+\}\}[ \t]*$', 'gn') m
   where p_origin is null or m[1] = p_origin;
$$;

comment on function public.md_figure_count(text, text) is
  'v4 0045: figure lines in a section''s Markdown text ({{figure:<origin>.<base64url>}} alone on its line); with p_origin only that letter (a = AI suggested the words, m = made by hand). The JSON is not read. Same pattern as md_word_count.';

-- outline_json and metadata_json run it as the signed-in user. Supabase gives anon EXECUTE on new functions by default.
revoke execute on function public.md_figure_count(text, text) from public, anon;
grant execute on function public.md_figure_count(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. write_join: a figure line ends a paragraph (0020 body otherwise)
-- ---------------------------------------------------------------------------
create or replace function public.write_join(p_base text, p_add text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_base text := rtrim(coalesce(p_base, ''), E' \t\n\r');
  v_add  text := btrim(coalesce(p_add, ''), E' \t\n\r');
  v_last text;
begin
  if public.text_is_blank(v_base) then return v_add; end if;
  if public.text_is_blank(v_add) then return coalesce(p_base, ''); end if;
  v_last := substring(v_base from E'[^\\n]*$');
  -- A finished sentence, a heading or a list item: a new paragraph. v4 0045: a figure line too.
  if v_last ~ E'[.!?:"”’)\\]]$' or v_last ~ E'^(#{1,6} |- |[0-9]{1,9}[.)] )'
     or v_last ~ '^[ \t]*\{\{figure:[a-z]\.[A-Za-z0-9_-]+\}\}$' then
    return v_base || E'\n\n' || v_add;
  end if;
  -- Mid-sentence (a kept partial): the new text goes on the same line.
  return v_base || ' ' || v_add;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. outline_json: figures per section (0018 body, two keys more)
-- ---------------------------------------------------------------------------
create or replace function public.outline_json(p_book_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'position', c.position, 'kind', c.kind, 'title', c.title,
           'objective', c.objective, 'include_examples', c.include_examples,
           'include_exercise', c.include_exercise, 'needs_review', c.needs_review,
           'unsourced', to_jsonb(c.unsourced),
           'sections', (select coalesce(jsonb_agg(jsonb_build_object(
                                'id', s.id, 'position', s.position, 'title', s.title,
                                'word_target', s.word_target, 'status', s.status,
                                'needs_review', s.needs_review,
                                'current_version_id', s.current_version_id,
                                'has_writing', public.section_has_writing(s.id),
                                'words', coalesce(v.word_count, 0),
                                'version_at', v.created_at,
                                'has_draft', d.section_id is not null,
                                'draft_words', case when d.section_id is not null then public.md_word_count(d.content) end,
                                'draft_at', d.saved_at,
                                'figures', public.md_figure_count(v.content), -- v4 0045
                                'draft_figures', case when d.section_id is not null then public.md_figure_count(d.content) end) order by s.position), '[]'::jsonb) -- v4 0045
                          from public.sections s
                          left join public.section_versions v on v.id = s.current_version_id
                          left join public.section_drafts d on d.section_id = s.id
                         where s.chapter_id = c.id))
           order by c.position), '[]'::jsonb)
    from public.chapters c
   where c.book_id = p_book_id;
$$;

-- ---------------------------------------------------------------------------
-- 5. metadata_json: ai.figures_ai (0042 body, one key more)
-- ---------------------------------------------------------------------------
create or replace function public.metadata_json(p_book_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'book', jsonb_build_object(
      'id', b.id,
      'title', b.title,
      'subtitle', b.subtitle,
      'series_name', b.series_name,
      'series_number', b.series_number,
      'pen_name_id', b.pen_name_id,
      'pen_name', p.name),
    'metadata', (select to_jsonb(m) - 'user_id' from public.book_metadata m where m.book_id = b.id),
    'print', jsonb_build_object(
      'trim', br.trim_size,
      'paper', public.cover_paper(f.paper),
      'isbn', f.isbn,
      'pdf', (select jsonb_build_object('pages', c.page_count, 'created_at', c.created_at, 'current', c.current)
                from public.cover_pdf(b.id) c)),
    -- What AI drafted in the book. A fact from the history, not the answer to KDP.
    'ai', jsonb_build_object(
      'sections', (select count(*) from public.sections s join public.chapters c on c.id = s.chapter_id where c.book_id = b.id),
      -- The "draft" rule of export_json (0035): an AI draft in the section's history. Improve and the others do not count.
      'sections_ai', (select count(*) from public.sections s join public.chapters c on c.id = s.chapter_id
                       where c.book_id = b.id
                         and exists (select 1 from public.section_versions h where h.section_id = s.id and h.source = 'generate')),
      -- The same for the parts that are on (a part that is off is not in the book).
      'parts_ai', (select count(*) from public.book_parts bp
                    where bp.book_id = b.id and bp.enabled
                      and exists (select 1 from public.book_part_versions h where h.part_id = bp.id and h.source = 'ai_draft')),
      -- The history rule again: one AI blurb in 09 counts, though a newer one is the writer's. 0029 keeps the newest 20.
      'back_cover_ai', exists (select 1 from public.cover_blurbs x where x.book_id = b.id and x.source = 'ai'),
      -- v4 0045: figures whose words AI suggested, in the current versions. Not the history: a removed figure is not in the book.
      'figures_ai', (select coalesce(sum(public.md_figure_count(v.content, 'a')), 0)
                       from public.sections s
                       join public.chapters c on c.id = s.chapter_id
                       join public.section_versions v on v.id = s.current_version_id
                      where c.book_id = b.id)),
    'missing', to_jsonb(public.metadata_missing(b.id)),
    'now', now())
  from public.books b
  left join public.pen_names p on p.id = b.pen_name_id
  left join public.book_briefs br on br.book_id = b.id
  left join public.book_formats f on f.book_id = b.id
  where b.id = p_book_id
$$;

-- ---------------------------------------------------------------------------
-- 6. 07 rule ids (0040 body; the v4 lines marked) and Mark as OK
-- ---------------------------------------------------------------------------
create or replace function public.qc_rule_ok(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p = any (array[
    'not_final', 'no_text', 'needs_review', 'chapter_review', 'under_target', 'stopped_run', 'cut_off',
    'verify_mark', 'number_no_source', 'source_not_named',
    'same_sentence', 'same_sentence_here', 'same_paragraph', 'overused_word',
    'chapter_missing', 'section_number', 'preview', 'leftover',
    'two_spellings', 'us_uk',
    'web_link', 'emoji', 'missing_char', 'length', 'disclaimer',
    'part_empty', 'part_not_final',
    'part_blanks', -- E18
    'part_no_sources', -- E19
    'figure_no_source', 'figure_empty_label', 'figure_alt', 'figure_label_long', 'figure_many', 'figure_unreadable']), false) -- v4 0045
$$;

-- The refused list of 0040, and the three figure rows the writer must fix: an empty label, no alt text, a figure we cannot read (Q4).
alter table public.qc_dismissed drop constraint qc_dismissed_rule_check;
alter table public.qc_dismissed add constraint qc_dismissed_rule_check
  check ((public.qc_rule_ok(rule) and rule not in ('part_empty', 'part_not_final', 'part_blanks', 'part_no_sources', 'figure_empty_label', 'figure_alt', 'figure_unreadable')) or rule = 'promise_drift');
