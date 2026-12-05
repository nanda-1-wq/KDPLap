-- 0040_references.sql
-- E19: References, a 9th book part at the back of the book (Option A). Plan:
-- docs/reviews/2026-12-05-e19-plan.md (section 2, Claude chat F1 to F5).
-- The list is built by code from the book's 02 sources (research_sources of
-- kind 'source'): no AI, no text, no version, no new field on research_sources.
-- The part is off for every book. A book with it off keeps every key and every
-- file byte-identical: format_key, epub_key, export_json, format_json,
-- book_parts_json's readers, qc_inputs_key, book_exports_guard and
-- export_badges are not replaced; they read the helpers replaced below.
--
-- 1. book_parts constraints: 9 kinds; references has no status and no version.
-- 2. part_kind_ord: references after acknowledgments (About and the rest move
--    one down; the order of the old kinds stays, it is used in order by only).
-- 3. books_create_parts (security definer since 0035, body only): 9 rows.
-- 4. Backfill: one references row per book, off. book_parts_touch_book fires
--    on update only, so no books.updated_at moves.
-- 5. The no-text guards, verbatim bodies with references added: part_lock,
--    book_part_drafts_guard (0035), book_part_versions_guard and
--    part_suggestions_guard (0036).
-- 6. reference_list(book): the cleaned, deduped, sorted list (F1, owner a, b).
-- 7. part_file_list, book_parts_files, part_key_extra, export_part_list.
-- 8. qc_rule_ok + part_no_sources; part_no_sources has no Mark as OK.
-- 9. Grants.
--
-- SECURITY INVOKER and search_path '' for every function here but
-- books_create_parts, which stays the one definer it was. No limit or budget
-- input. create or replace keeps owner and grants; section 9 writes them again
-- so this file states every grant it relies on (t0040 checks them).
-- No begin / commit: the live apply runs the file and its schema_migrations
-- row in one transaction (as 0038, 0039).
-- Built and tested on a local Postgres 18 with 0001 to 0039 (t0040, t0040_up).

-- ---------------------------------------------------------------------------
-- 1. Constraints (drop and add again)
-- ---------------------------------------------------------------------------
alter table public.book_parts drop constraint book_parts_kind_check;
alter table public.book_parts drop constraint book_parts_status_kind_check;
alter table public.book_parts drop constraint book_parts_version_kind_check;
alter table public.book_parts
  add constraint book_parts_kind_check check (kind in ('dedication', 'epigraph', 'foreword', 'preface',
                                                       'acknowledgments', 'references', 'about_author', 'review_request', 'also_by'));
-- Text parts have a status; the review request page, References and Also by have no text.
alter table public.book_parts
  add constraint book_parts_status_kind_check check ((status is null) = (kind in ('review_request', 'also_by', 'references')));
alter table public.book_parts
  add constraint book_parts_version_kind_check check (current_version_id is null or kind not in ('review_request', 'also_by', 'references'));

-- ---------------------------------------------------------------------------
-- 2. The fixed order of the parts, front to back
-- ---------------------------------------------------------------------------
create or replace function public.part_kind_ord(p_kind text)
returns int
language sql
immutable
set search_path = ''
as $$
  select array_position(array['dedication', 'epigraph', 'foreword', 'preface',
                              'acknowledgments', 'references', 'about_author', 'review_request', 'also_by'], p_kind)
$$;

comment on function public.part_kind_ord(text) is
  'E17: the fixed book order of a part kind (1 to 9); null for an unknown kind. E19: references is 6, after acknowledgments.';

-- ---------------------------------------------------------------------------
-- 3. Every new book gets its 9 parts
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER (0035, unchanged): book_parts has no insert policy (C2). It
-- writes only the 9 rows of the book that was just inserted (which passed the
-- books policy).
create or replace function public.books_create_parts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.book_parts (user_id, book_id, kind, status)
  select new.user_id, new.id, k.kind, case when k.kind in ('review_request', 'also_by', 'references') then null else 'draft' end
    from unnest(array['dedication', 'epigraph', 'foreword', 'preface',
                      'acknowledgments', 'references', 'about_author', 'review_request', 'also_by']) k(kind);
  return null;
end;
$$;

comment on function public.books_create_parts() is
  'Trigger (E17): every new book gets its book_parts rows, all off. E19: 9 rows (references).';

-- ---------------------------------------------------------------------------
-- 4. Backfill: one references row per book, off, no status
-- ---------------------------------------------------------------------------
insert into public.book_parts (user_id, book_id, kind, enabled, status)
select b.user_id, b.id, 'references', false, null
  from public.books b
 order by b.id;

-- ---------------------------------------------------------------------------
-- 5. No text: the guards (verbatim bodies, the E19 lines marked)
-- ---------------------------------------------------------------------------
-- part_lock (0035)
create or replace function public.part_lock(p_part_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current uuid;
  v_kind text;
begin
  select p.current_version_id, p.kind into v_current, v_kind
    from public.book_parts p
   where p.id = p_part_id
     for update;
  if not found then
    raise exception 'part_not_found'
      using errcode = 'P0002',
            detail = 'This part does not exist, or it belongs to another account.';
  end if;
  -- E19: references has no text.
  if v_kind in ('review_request', 'also_by', 'references') then
    raise exception 'part_no_text'
      using errcode = 'P0001',
            detail = 'This part has no text.';
  end if;
  return v_current;
end;
$$;

-- book_part_drafts_guard (0035)
create or replace function public.book_part_drafts_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.part_id is distinct from old.part_id or new.user_id is distinct from old.user_id) then
    raise exception 'draft_owner'
      using errcode = 'P0001',
            detail = 'A draft stays with its part.';
  end if;
  -- On insert only: a cascade that nulls base_version_id may run after the
  -- part is gone.
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.book_parts p where p.id = new.part_id and p.user_id = new.user_id) then
      raise exception 'draft_owner'
        using errcode = '42501',
              detail = 'A draft belongs to the owner of its part.';
    end if;
    -- E19: references has no text.
    if exists (select 1 from public.book_parts p where p.id = new.part_id and p.kind in ('review_request', 'also_by', 'references')) then
      raise exception 'part_no_text'
        using errcode = 'P0001',
              detail = 'This part has no text.';
    end if;
  end if;
  if char_length(new.content) > 1000
     and exists (select 1 from public.book_parts p where p.id = new.part_id and p.kind = 'epigraph') then
    raise exception 'part_too_long'
      using errcode = 'P0001',
            detail = 'An epigraph holds at most 1,000 characters.';
  end if;
  if new.base_version_id is not null
     and not exists (select 1 from public.book_part_versions v
                      where v.id = new.base_version_id and v.part_id = new.part_id) then
    raise exception 'version_other_part'
      using errcode = 'P0001',
            detail = 'A draft starts from a version of its own part.';
  end if;
  new.saved_at := now();
  return new;
end;
$$;

-- book_part_versions_guard (0036)
create or replace function public.book_part_versions_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind text;
begin
  if current_user in ('anon', 'authenticated') then
    if not ((coalesce(current_setting('kdp.part_write', true), '') = 'on'
             and new.source in ('manual', 'restore', 'bio_copy'))
            or (coalesce(current_setting('kdp.part_suggestion_apply', true), '') = 'on'
                and new.source in ('edit_format', 'improve', 'expand', 'shorten', 'humanize', 'custom'))
            -- E18: an AI first draft only through apply_part_draft().
            or (coalesce(current_setting('kdp.part_draft_apply', true), '') = 'on'
                and new.source = 'ai_draft')) then
      raise exception 'part_versions_rpc_only'
        using errcode = '42501',
              -- E18: apply_part_draft() added to the list.
              detail = 'Save a part with save_part_version(), restore_part_version(), apply_part_suggestion() or apply_part_draft().';
    end if;
  end if;
  select p.kind into v_kind from public.book_parts p where p.id = new.part_id and p.user_id = new.user_id;
  if not found then
    raise exception 'version_owner'
      using errcode = 'P0001',
            detail = 'A version belongs to the owner of its part.';
  end if;
  -- E19: references has no text.
  if v_kind in ('review_request', 'also_by', 'references') then
    raise exception 'part_no_text'
      using errcode = 'P0001',
            detail = 'This part has no text.';
  end if;
  if v_kind = 'epigraph' and char_length(new.content) > 1000 then
    raise exception 'part_too_long'
      using errcode = 'P0001',
            detail = 'An epigraph holds at most 1,000 characters.';
  end if;
  new.word_count := public.md_word_count(new.content);
  return new;
end;
$$;

-- part_suggestions_guard (0036, the no-improve list)
create or replace function public.part_suggestions_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    -- Only apply_part_suggestion, only used_at and version_id, only once.
    if tg_op <> 'UPDATE'
       or coalesce(current_setting('kdp.part_suggestion_use', true), '') <> 'on'
       or old.used_at is not null
       or old.version_id is not null
       or new.used_at is null
       or (to_jsonb(new) - 'used_at' - 'version_id') <> (to_jsonb(old) - 'used_at' - 'version_id') then
      raise exception 'suggestions_server_only'
        using errcode = '42501',
              detail = 'Suggestions are written by the server. Use apply_part_suggestion() to accept one.';
    end if;
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
  end if;
  if tg_op = 'INSERT' or (new.part_id, new.user_id, new.book_id) is distinct from (old.part_id, old.user_id, old.book_id) then
    if not exists (select 1 from public.book_parts p
                    where p.id = new.part_id and p.user_id = new.user_id and p.book_id = new.book_id) then
      raise exception 'suggestion_owner'
        using errcode = 'P0001',
              detail = 'A suggestion belongs to the owner and the book of its part.';
    end if;
    -- E19: references has no text and no AI.
    if exists (select 1 from public.book_parts p
                where p.id = new.part_id and p.kind in ('epigraph', 'review_request', 'also_by', 'references')) then
      raise exception 'part_no_improve'
        using errcode = 'P0001',
              detail = 'This part has no AI suggestions.';
    end if;
  end if;
  -- E18: a first draft only for the preface, the dedication and the acknowledgments.
  if new.action = 'ai_draft'
     and (tg_op = 'INSERT' or (new.part_id, new.action, new.notes) is distinct from (old.part_id, old.action, old.notes)) then
    if not exists (select 1 from public.book_parts p
                    where p.id = new.part_id and p.kind in ('preface', 'dedication', 'acknowledgments')) then
      raise exception 'part_no_draft'
        using errcode = 'P0001',
              detail = 'Only the preface, the dedication and the acknowledgments get a first draft.';
    end if;
    -- E18: a dedication draft keeps its 3 ideas (P-1): notes.ideas, 3 strings, none blank.
    if exists (select 1 from public.book_parts p where p.id = new.part_id and p.kind = 'dedication')
       and not (case when jsonb_typeof(new.notes -> 'ideas') = 'array'
                     then jsonb_array_length(new.notes -> 'ideas') = 3
                          and not exists (select 1 from jsonb_array_elements(new.notes -> 'ideas') i
                                           where jsonb_typeof(i) <> 'string' or public.text_is_blank(i #>> '{}'))
                     else false end) then
      raise exception 'draft_ideas'
        using errcode = 'P0001',
              detail = 'A dedication draft holds exactly 3 ideas, none blank.';
    end if;
  end if;
  if new.base_version_id is not null
     and (tg_op = 'INSERT' or new.base_version_id is distinct from old.base_version_id)
     and not exists (select 1 from public.book_part_versions v
                      where v.id = new.base_version_id and v.part_id = new.part_id) then
    raise exception 'version_other_part'
      using errcode = 'P0001',
            detail = 'A suggestion starts from a version of its own part.';
  end if;
  if new.version_id is not null
     and (tg_op = 'INSERT' or new.version_id is distinct from old.version_id)
     and not exists (select 1 from public.book_part_versions v
                      where v.id = new.version_id and v.part_id = new.part_id) then
    raise exception 'version_other_part'
      using errcode = 'P0001',
            detail = 'An applied suggestion links a version of its own part.';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. reference_list: the one References list (F1, owner a and b)
-- ---------------------------------------------------------------------------
-- The citation of each of the book's 02 sources (kind 'source', never a note),
-- cleaned once, here: every control character becomes a space (C0 and DEL
-- through [[:cntrl:]], and C1, U+2028 and U+2029 named, so the result does not
-- depend on the database collation), every run of white space becomes one
-- space, then the ends are trimmed. Empty results are dropped. Equal results
-- are listed once (owner a). Sorted by lower(citation collate "C"), then
-- citation collate "C" (owner b; F6: lower on the C collation folds A to Z only,
-- so live and local sort the same). This is the only list: the files, the
-- "N sources" count, the keys, the export md5 and 07 all read it. The file
-- builders only escape it. Under the caller's RLS: [] for a book that is not
-- the caller's.
create or replace function public.reference_list(p_book_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(r.citation order by lower(r.citation collate "C"), r.citation collate "C"), '[]'::jsonb)
    from (select distinct btrim(regexp_replace(regexp_replace(rs.citation, '[[:cntrl:]\u0080-\u009f\u2028\u2029]', ' ', 'g'),
                                               '\s+', ' ', 'g')) as citation
            from public.research_sources rs
           where rs.book_id = p_book_id
             and rs.kind = 'source') r
   where r.citation <> ''
$$;

comment on function public.reference_list(uuid) is
  'E19: the References list of a book: the citations of its 02 sources, control characters and runs of white space made one space, trimmed, empty ones dropped, equal ones once, sorted by lower(citation collate "C") then citation collate "C". Under the caller''s RLS.';

-- ---------------------------------------------------------------------------
-- 7. What goes in the files (0035 bodies, the E19 lines marked)
-- ---------------------------------------------------------------------------
-- The one rule for "in the file": on, and a Final text part with text, or the
-- review request page, or Also by with at least one valid entry, or References
-- with at least one source.
create or replace function public.part_file_list(p_book_id uuid)
returns table (ord bigint, kind text, version_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select row_number() over (order by public.part_kind_ord(p.kind)), p.kind, p.current_version_id
    from public.book_parts p
    left join public.book_part_versions v on v.id = p.current_version_id
   where p.book_id = p_book_id
     and p.enabled
     and ((p.status = 'final' and not public.text_is_blank(v.content))
          or p.kind = 'review_request'
          or (p.kind = 'also_by' and exists (select 1 from public.also_by_entries(p.book_id) e where e.valid))
          -- E19.
          or (p.kind = 'references' and public.reference_list(p.book_id) <> '[]'::jsonb))
   order by public.part_kind_ord(p.kind)
$$;

comment on function public.part_file_list(uuid) is
  'E17: the parts in the files, in book order (version_id null for the review request page, Also by and References). Under the caller''s RLS. E19: References while it has a source.';

-- The parts with their text, for the file builders.
create or replace function public.book_parts_files(p_book_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(
           jsonb_build_object('kind', x.kind, 'version_id', x.version_id, 'content', v.content)
           || case when x.kind = 'also_by' then jsonb_build_object('entries', (
                     select jsonb_agg(jsonb_build_object('title', e.title, 'subtitle', e.subtitle) order by e.list_position)
                       from public.also_by_entries(p_book_id) e where e.valid))
                   -- E19: the cleaned list, as strings.
                   when x.kind = 'references' then jsonb_build_object('entries', public.reference_list(p_book_id))
                   else '{}'::jsonb end
           order by x.ord), '[]'::jsonb)
    from public.part_file_list(p_book_id) x
    left join public.book_part_versions v on v.id = x.version_id
$$;

comment on function public.book_parts_files(uuid) is
  'E17: the parts in the files with their Final text (Also by with its valid entries), in book order. E19: References with its entries (reference_list).';

-- The key addition of format_key and epub_key. {} when no part is on, so the
-- keys of every other book stay as before. E19: References adds its list while
-- it is on (not a [kind, on, version] entry: it has no version).
create or replace function public.part_key_extra(p_book_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object('book_parts',
             jsonb_agg(jsonb_build_array(p.kind, p.enabled, x.version_id) order by public.part_kind_ord(p.kind)))
      from public.book_parts p
      left join public.part_file_list(p_book_id) x on x.kind = p.kind
     where p.book_id = p_book_id
       and p.enabled
       and p.kind not in ('about_author', 'also_by', 'references')
    having count(*) > 0), '{}'::jsonb)
  -- E19.
  || coalesce((
    select jsonb_build_object('references', public.reference_list(p_book_id))
      from public.book_parts p
     where p.book_id = p_book_id
       and p.kind = 'references'
       and p.enabled), '{}'::jsonb)
$$;

comment on function public.part_key_extra(uuid) is
  'E17: the book_parts entry of format_key and epub_key: [kind, on, version in the file] for each new part that is on; {} when none is. E19: plus references (reference_list) while References is on.';

-- The part list an export snapshot keeps: [[kind, version_id], ...].
-- p_about false: a DOCX made without About the author. E19 (owner c): for
-- References the second slot is the md5 of its list, so a citation edit marks
-- the DOCX on Books (export_badges) as it marks the PDF and the EPUB.
create or replace function public.export_part_list(p_book_id uuid, p_about boolean)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_array(x.kind,
                                              case when x.kind = 'references' then md5(public.reference_list(p_book_id)::text) -- E19
                                                   else x.version_id::text end)
                            order by x.ord), '[]'::jsonb)
    from public.part_file_list(p_book_id) x
   where x.kind <> 'about_author' or coalesce(p_about, false)
$$;

comment on function public.export_part_list(uuid, boolean) is
  'E17: [[kind, version_id]] of the parts in a file, for book_exports.snapshot and export_badges. E19: [references, md5 of reference_list].';

-- ---------------------------------------------------------------------------
-- 8. 07 rule ids (0036 body; E19 line marked)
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
    'part_no_sources']), false) -- E19
$$;

comment on function public.qc_rule_ok(text) is
  'E14: a rule id of the free 07 checks (plan section 5), groups 1 to 5 and 7. E17: part_empty, part_not_final. E18: part_blanks. E19: part_no_sources.';

-- qc_dismissed uses qc_rule_ok, and a part item has no Mark as OK (0035, 0036). E19: part_no_sources too.
alter table public.qc_dismissed drop constraint qc_dismissed_rule_check;
alter table public.qc_dismissed add constraint qc_dismissed_rule_check
  check ((public.qc_rule_ok(rule) and rule not in ('part_empty', 'part_not_final', 'part_blanks', 'part_no_sources')) or rule = 'promise_drift');

-- ---------------------------------------------------------------------------
-- 9. Grants. Supabase gives anon EXECUTE on new functions by default.
-- reference_list as the 0035 helpers; the replaced functions keep theirs
-- (written again here, as 0035 and 0028 wrote them).
-- ---------------------------------------------------------------------------
revoke execute on function public.reference_list(uuid) from public, anon;
grant execute on function public.reference_list(uuid) to authenticated;

revoke execute on function public.books_create_parts() from public, anon, authenticated;
revoke execute on function public.book_part_versions_guard() from public, anon, authenticated;
revoke execute on function public.book_part_drafts_guard() from public, anon, authenticated;
revoke execute on function public.part_suggestions_guard() from public, anon, authenticated;
revoke execute on function public.part_kind_ord(text) from public, anon;
revoke execute on function public.part_lock(uuid) from public, anon;
revoke execute on function public.part_file_list(uuid) from public, anon;
revoke execute on function public.part_key_extra(uuid) from public, anon;
revoke execute on function public.export_part_list(uuid, boolean) from public, anon;
revoke execute on function public.book_parts_files(uuid) from public, anon;
revoke execute on function public.qc_rule_ok(text) from public, anon;
grant execute on function public.part_kind_ord(text) to authenticated;
grant execute on function public.part_lock(uuid) to authenticated;
grant execute on function public.part_file_list(uuid) to authenticated;
grant execute on function public.part_key_extra(uuid) to authenticated;
grant execute on function public.export_part_list(uuid, boolean) to authenticated;
grant execute on function public.book_parts_files(uuid) to authenticated;
grant execute on function public.qc_rule_ok(text) to authenticated;
